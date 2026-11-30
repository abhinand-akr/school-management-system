const express = require("express");

const {
  createAdmission,
  getAdmissions,
  getAdmissionById,
  updateAdmissionStatus,
  enrollAdmission,
} = require("../controllers/admissionController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

// Public application submission
router.post("/", createAdmission);

// All remaining routes require authentication
router.use(protect);

// Staff can view admission applications
router.get(
  "/",
  authorize("admin", "principal", "clerk"),
  getAdmissions
);

router.get(
  "/:id",
  authorize("admin", "principal", "clerk"),
  getAdmissionById
);

// Only admin and principal can review applications
router.patch(
  "/:id/status",
  authorize("admin", "principal"),
  updateAdmissionStatus
);

router.post(
  "/:id/enroll",
  authorize("admin", "principal"),
  enrollAdmission
);

module.exports = router;