const express = require("express");

const {
  createExam,
  getExams,
  getExamById,
  recordExamResults,
  getExamResults,
  publishExamResults,
  getMyExamResults,
} = require("../controllers/examController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// Require authentication for all examination routes
router.use(protect);
router.use(auditMutations);

// Student views their own published results
// Keep this route before "/:id"
router.get(
  "/my-results",
  authorize("student"),
  getMyExamResults
);

// Create an examination
router.post(
  "/",
  authorize("admin", "principal", "teacher"),
  createExam
);

// List examinations
router.get(
  "/",
  authorize("admin", "principal", "teacher"),
  getExams
);

// Record or update examination marks
router.post(
  "/:id/results",
  authorize("admin", "principal", "teacher"),
  recordExamResults
);

// View examination results
router.get(
  "/:id/results",
  authorize("admin", "principal", "teacher"),
  getExamResults
);

// Publish examination results
router.patch(
  "/:id/publish-results",
  authorize("admin", "principal"),
  publishExamResults
);

// Get one examination
router.get(
  "/:id",
  authorize("admin", "principal", "teacher"),
  getExamById
);

module.exports = router;