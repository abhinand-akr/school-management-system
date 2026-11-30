const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { getParentDashboard } = require("../controllers/parentDashboardController");
const router = express.Router();
router.get("/", protect, authorize("parent"), getParentDashboard);
module.exports = router;
