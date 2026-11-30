const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { getSystemStatus } = require("../controllers/adminSystemController");

const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/status", getSystemStatus);

module.exports = router;
