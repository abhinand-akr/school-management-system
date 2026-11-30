const express = require("express");

const {
  createStudyMaterial,
  getStudyMaterials,
  getStudyMaterialById,
  updateStudyMaterialStatus,
  downloadStudyMaterial,
} = require("../controllers/studyMaterialController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// All study material endpoints require authentication.
router.use(protect);
router.use(auditMutations);

// Create a material.
router.post(
  "/",
  authorize("admin", "principal", "teacher"),
  createStudyMaterial
);

// List materials accessible to the authenticated user.
router.get(
  "/",
  authorize("admin", "principal", "teacher", "student", "parent"),
  getStudyMaterials
);

// Publish, unpublish, or archive a material.
router.patch(
  "/:id/status",
  authorize("admin", "principal", "teacher"),
  updateStudyMaterialStatus
);

router.get(
  "/:id/download",
  authorize("admin", "principal", "teacher", "student", "parent"),
  downloadStudyMaterial
);

// Retrieve one material.
router.get(
  "/:id",
  authorize("admin", "principal", "teacher", "student", "parent"),
  getStudyMaterialById
);

module.exports = router;