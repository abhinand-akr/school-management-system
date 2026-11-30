const express = require("express");

const {
  markAttendance,
  getAttendance,
} = require("../controllers/attendanceController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

router.use(protect);
router.use(auditMutations);
router.use(authorize("admin", "principal", "teacher"));

router.post("/", markAttendance);
router.get("/", getAttendance);

module.exports = router;