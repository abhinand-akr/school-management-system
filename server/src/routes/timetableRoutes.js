const express = require("express");

const {
  createTimetableEntry,
  saveWeeklyTimetable,
  getTimetable,
  cancelTimetableEntry,
} = require("../controllers/timetableController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// All timetable routes require authentication.
router.use(protect);
router.use(auditMutations);

// Admin, principal, and clerk can create timetable entries.
router.post("/bulk", authorize("admin", "principal", "clerk", "hr"), saveWeeklyTimetable);
router.post(
  "/",
  authorize("admin", "principal", "clerk", "hr"),
  createTimetableEntry
);

// Admin, principal, teacher, and student can view permitted schedules.
router.get(
  "/",
  authorize("admin", "principal", "clerk", "hr", "teacher", "student"),
  getTimetable
);

// Admin, principal, and clerk can cancel a timetable entry.
router.patch(
  "/:id/cancel",
  authorize("admin", "principal", "clerk", "hr"),
  cancelTimetableEntry
);

module.exports = router;