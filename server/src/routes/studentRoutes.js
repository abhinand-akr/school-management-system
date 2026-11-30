const express = require("express");

const {
  createStudent,
  registerStudent,
  getStudents,
  getStudentById,
  getStudentProgressCard,
  assignStudentClass,
  linkStudentParent,
  promoteStudent,
  updateStudent,
} = require("../controllers/studentController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// Protect all student routes
router.use(protect);
router.use(auditMutations);
router.use(authorize("admin", "principal", "clerk"));

// Create a student profile or full admission record.
router.post("/register", authorize("principal", "clerk"), registerStudent);
router.post("/", authorize("principal", "clerk"), createStudent);

// Get all students
router.get("/", getStudents);

// Progress card is available to school leadership only.
router.get("/:id/progress-card", authorize("admin", "principal"), getStudentProgressCard);

// Assign a student to a class and section
router.patch("/:id/class", authorize("admin", "principal", "clerk"), assignStudentClass);
router.patch("/:id/promote", authorize("admin", "principal"), promoteStudent);
router.patch("/:id", authorize("admin", "principal", "clerk"), updateStudent);

// Link an existing parent login to the student record
router.patch("/:id/parent", authorize("admin", "principal", "clerk"), linkStudentParent);

// Get a student by ID
router.get("/:id", getStudentById);

module.exports = router;