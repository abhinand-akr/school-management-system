const express = require("express");

const {
  getStudentDashboard,
} = require("../controllers/studentDashboardController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get(
  "/",
  protect,
  authorize("student"),
  getStudentDashboard
);

module.exports = router;