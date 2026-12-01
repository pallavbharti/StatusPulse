const express = require("express");
const monitorRouter = express.Router();
const { pool } = require("../config/database");
const { adminAuth } = require("../middlewares/auth");
const { validateMonitorData } = require("../utils/validation");
const { scheduleMonitor, unscheduleMonitor } = require("../config/queue");
// Naya monitor add karo
monitorRouter.post("/monitors", adminAuth, async (req, res) => {
  try {
    await validateMonitorData(req);

    const { name, url } = req.body;
    const intervalSeconds = req.body.intervalSeconds || 60;

    const result = await pool.query(
      "INSERT INTO monitors (name, url, interval_seconds) VALUES ($1, $2, $3) RETURNING *",
      [name.trim(), url, intervalSeconds]
    );
    await scheduleMonitor(result.rows[0]);
    res.status(201).json({ message: "Monitor added successfully", data: result.rows[0] });
  } catch (err) {
    res.status(400).json({ message: "ERROR: " + err.message });
  }
});

// Saare monitors ki list
monitorRouter.get("/monitors", adminAuth, async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM monitors ORDER BY id");
    res.json({ data: result.rows });
  } catch (err) {
    res.status(500).json({ message: "ERROR: " + err.message });
  }
});

// Monitor delete karo (CASCADE se uske checks + incidents bhi ud jayenge)
monitorRouter.delete("/monitors/:id", adminAuth, async (req, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({ message: "Invalid monitor id" });
    }

    const result = await pool.query("DELETE FROM monitors WHERE id = $1 RETURNING id", [id]);

    if (result.rowCount === 0) {
      await unscheduleMonitor(id);
      return res.status(404).json({ message: "Monitor not found" });
    }

    res.json({ message: "Monitor deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "ERROR: " + err.message });
  }
});

module.exports = monitorRouter;