const express = require("express");

const {
  createAssignment,
  getAssignments,
  getAssignmentById,
} = require("../controllers/assignmentController");

const {
  submitAssignment,
  getAssignmentSubmissions,
  gradeSubmission,
  getMySubmissions,
  downloadSubmissionFile,
} = require("../controllers/submissionController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// Require authentication for every assignment route
router.use(protect);
router.use(auditMutations);

// Create an assignment
router.post(
  "/",
  authorize("admin", "principal", "teacher"),
  createAssignment
);

// List assignments
router.get(
  "/",
  authorize("admin", "principal", "teacher", "student"),
  getAssignments
);

// Student submits an assignment
router.post(
  "/:id/submissions",
  authorize("student"),
  submitAssignment
);

// Authorized staff view submissions
router.get(
  "/:id/submissions",
  authorize("admin", "principal", "teacher"),
  getAssignmentSubmissions
);

// Download a submission attachment after checking ownership/assignment access.
router.get(
  "/submissions/:submissionId/file",
  authorize("admin", "principal", "teacher", "student"),
  downloadSubmissionFile
);

// Grade a submission
router.patch(
  "/submissions/:submissionId/grade",
  authorize("admin", "principal", "teacher"),
  gradeSubmission
);

// Student views their own submissions
router.get(
  "/my-submissions",
  authorize("student"),
  getMySubmissions
);

// Get one assignment
router.get(
  "/:id",
  authorize("admin", "principal", "teacher", "student"),
  getAssignmentById
);

module.exports = router;