const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { chat } = require("../controllers/aiController");
const router = express.Router();
router.post("/chat", protect, authorize("student", "teacher", "admin", "principal", "parent"), chat);
module.exports = router;
