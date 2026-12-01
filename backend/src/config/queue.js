// Part 3 mein code aayega: Redis connection + BullMQ queue
const { Queue } = require("bullmq");
const IORedis = require("ioredis");

// BullMQ ko ye setting chahiye (maxRetriesPerRequest: null), warna worker error deta hai
const connection = new IORedis(process.env.REDIS_URL, {
  maxRetriesPerRequest: null,
});

const checkQueue = new Queue("checks", { connection });

// Monitor ke liye repeat schedule banao (already hai toh update ho jayega)
const scheduleMonitor = async (monitor) => {
  await checkQueue.upsertJobScheduler(
    `monitor-${monitor.id}`,
    { every: monitor.interval_seconds * 1000 },
    {
      name: "check",
      data: { monitorId: monitor.id },
      opts: {
        attempts: 3, // worker ke andar kuch toota (jaise DB) toh 3 baar try
        backoff: { type: "exponential", delay: 2000 }, // 2s, 4s, 8s ruk ke
        removeOnComplete: 100, // Redis mein sirf last 100 jobs rakho, memory na bhare
        removeOnFail: 100,
      },
    }
  );
};

// Monitor delete hua toh uska schedule bhi hatao
const unscheduleMonitor = async (monitorId) => {
  await checkQueue.removeJobScheduler(`monitor-${monitorId}`);
};

module.exports = { connection, checkQueue, scheduleMonitor, unscheduleMonitor };