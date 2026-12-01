// Part 3 mein code aayega: URL hit karna + result save karna
require("dotenv").config();

const { Worker } = require("bullmq");
const { pool } = require("../src/config/database");
const { connection, scheduleMonitor } = require("../src/config/queue");
const { checkSafeUrl } = require("../src/utils/validation");

const TIMEOUT_MS = 10000; // 10 sec mein jawab nahi aaya toh down maano

// URL hit karo aur result batao
const checkUrl = async (url) => {
  const start = Date.now();
  try {
    // DNS kabhi bhi badal sakta hai, isliye har check pe dobara SSRF check
    await checkSafeUrl(url);

    const response = await fetch(url, {
      method: "GET",
      redirect: "manual", // redirect follow nahi karenge, warna redirect se internal IP pe ja sakte hain
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

    const responseTime = Date.now() - start;
    await response.body?.cancel(); // body ki zaroorat nahi, connection free karo

    // 2xx aur 3xx = up, 4xx/5xx = down
    const isUp = response.status >= 200 && response.status < 400;
    return { isUp, statusCode: response.status, responseTime, error: null };
  } catch (err) {
    // timeout, DNS fail, connection refused: sab down
    return { isUp: false, statusCode: null, responseTime: Date.now() - start, error: err.message };
  }
};

const worker = new Worker(
  "checks",
  async (job) => {
    const { monitorId } = job.data;

    const monitorResult = await pool.query(
      "SELECT * FROM monitors WHERE id = $1 AND is_active = true",
      [monitorId]
    );
    const monitor = monitorResult.rows[0];
    if (!monitor) return; // monitor delete/band ho gaya, kuch mat karo

    const result = await checkUrl(monitor.url);

    await pool.query(
      `INSERT INTO checks (monitor_id, is_up, status_code, response_time_ms, error)
       VALUES ($1, $2, $3, $4, $5)`,
      [monitor.id, result.isUp, result.statusCode, result.responseTime, result.error]
    );

    console.log(
      `${monitor.name}: ${result.isUp ? "UP" : "DOWN"} (${result.statusCode || result.error}) ${result.responseTime}ms`
    );

    // Part 4: yahan incident + alert logic aayega
  },
  { connection, concurrency: 5 } // ek worker ek saath 5 checks kar sakta hai
);

worker.on("failed", (job, err) => {
  console.error(`Job ${job?.id} failed:`, err.message);
});

// Worker start hote hi DB ke saare active monitors ko schedule karo
// (Redis restart/wipe ho gaya ho toh bhi schedule wapas aa jayega)
const syncMonitors = async () => {
  const result = await pool.query("SELECT * FROM monitors WHERE is_active = true");
  for (const monitor of result.rows) {
    await scheduleMonitor(monitor);
  }
  console.log(`Worker started, ${result.rows.length} monitors scheduled`);
};

syncMonitors().catch((err) => {
  console.error("Failed to sync monitors", err);
});

// Docker container band karta hai toh SIGTERM bhejta hai: chalte jobs khatam karke band ho
process.on("SIGTERM", async () => {
  console.log("Shutting down worker...");
  await worker.close();
  await pool.end();
  process.exit(0);
});
