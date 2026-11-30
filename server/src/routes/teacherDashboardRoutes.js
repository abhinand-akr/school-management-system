const express = require("express");

const {
  getTeacherDashboard,
} = require("../controllers/teacherDashboardController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Only authenticated teacher accounts can access this dashboard.
router.get(
  "/",
  protect,
  authorize("teacher"),
  getTeacherDashboard
);

module.exports = router;