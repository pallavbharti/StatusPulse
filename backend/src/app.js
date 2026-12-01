require("dotenv").config();

const express = require("express");
const cors = require("cors");
const { pool, connectDB } = require("./config/database");
const monitorRouter = require("./routes/monitor");

const app = express();

app.disable("x-powered-by");

app.use(cors());
app.use(express.json());


app.use("/", monitorRouter);

// Health check: deploy ke baad yahi hit karke dekhenge ki server + DB zinda hai
app.get("/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok" });
  } catch (err) {
    res.status(500).json({ status: "db down", error: err.message });
  }
});

connectDB()
  .then(() => {
    console.log("Database connected successfully");
    const PORT = process.env.PORT || 7777;
    app.listen(PORT, () => {
      console.log(`Server is running on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Database connection failed", err);
  });

module.exports = app;