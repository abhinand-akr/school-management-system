const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { listAcademicYears, createAcademicYear, setCurrentAcademicYear } = require("../controllers/academicYearController");
const router = express.Router();
router.use(protect);
router.get("/", authorize("admin", "principal", "clerk", "teacher", "student", "parent"), listAcademicYears);
router.post("/", authorize("admin", "principal"), createAcademicYear);
router.patch("/:id/current", authorize("admin", "principal"), setCurrentAcademicYear);
module.exports = router;
