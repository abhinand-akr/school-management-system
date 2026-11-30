const express = require("express");

const {
  createClass,
  getClasses,
  getClassById,
  updateClass,
  deleteClass,
} = require("../controllers/classController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

router.use(protect);
router.use(auditMutations);

router.post("/", authorize("admin", "principal", "clerk"), createClass);
router.get("/", authorize("admin", "principal", "clerk", "teacher"), getClasses);
router.get("/:id", authorize("admin", "principal", "clerk", "teacher"), getClassById);
router.patch("/:id", authorize("admin", "principal", "clerk"), updateClass);
router.delete("/:id", authorize("admin", "principal"), deleteClass);

module.exports = router;