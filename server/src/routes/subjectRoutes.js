const express = require("express");

const {
  createSubject,
  updateSubject,
  deleteSubject,
  getSubjects,
  getSubjectById,
} = require("../controllers/subjectController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// Clerks can add subject assignments; only admins and principals can edit or archive them.
router.post(
  "/",
  protect,
  auditMutations,
  authorize("admin", "principal", "clerk"),
  createSubject
);

// Teachers can view their own subjects.
router.patch("/:id", protect, auditMutations, authorize("admin", "principal"), updateSubject);
router.delete("/:id", protect, auditMutations, authorize("admin", "principal"), deleteSubject);

router.get(
  "/",
  protect,
  authorize("admin", "principal", "clerk", "teacher"),
  getSubjects
);

router.get(
  "/:id",
  protect,
  authorize("admin", "principal", "teacher"),
  getSubjectById
);

module.exports = router;