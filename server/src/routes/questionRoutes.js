const express = require("express");

const {
  createQuestion,
  getQuestions,
  getQuestionById,
  updateQuestionStatus,
} = require("../controllers/questionController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

// All question bank routes require authentication.
router.use(protect);

// Create a question.
router.post(
  "/",
  authorize("admin", "principal", "teacher"),
  createQuestion
);

// List questions accessible to the user.
router.get(
  "/",
  authorize("admin", "principal", "teacher", "student"),
  getQuestions
);

// Publish, return to draft, or archive a question.
router.patch(
  "/:id/status",
  authorize("admin", "principal", "teacher"),
  updateQuestionStatus
);

// Retrieve one question.
// Student responses must not include the answer key.
router.get(
  "/:id",
  authorize("admin", "principal", "teacher", "student"),
  getQuestionById
);

module.exports = router;
