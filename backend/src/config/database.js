const { Pool } = require("pg");

// Pool = connections ka group, har query pe naya connection nahi banana padta
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

// Check karne ke liye ki DB se baat ho rahi hai ya nahi
const connectDB = async () => {
  await pool.query("SELECT 1");
};

module.exports = { pool, connectDB };