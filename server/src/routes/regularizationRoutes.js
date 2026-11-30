const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { createRequest, getRequests, reviewRequest } = require("../controllers/regularizationController");
const router = express.Router();
router.use(protect);
router.post("/", authorize("teacher", "hr", "clerk"), createRequest);
router.get("/", authorize("admin", "hr", "principal", "teacher", "clerk"), getRequests);
router.patch("/:id/review", authorize("admin", "hr", "principal"), reviewRequest);
module.exports = router;
