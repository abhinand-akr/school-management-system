const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { getLoginActivity } = require("../controllers/loginActivityController");
const router = express.Router();
router.use(protect, authorize("admin"));
router.get("/", getLoginActivity);
module.exports = router;
