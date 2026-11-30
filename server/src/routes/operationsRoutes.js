const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const operations = require("../controllers/operationsController");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// Public recruitment endpoints.
router.get("/jobs/public", operations.getPublicJobs);
router.post("/jobs/:id/applications", operations.applyForJob);

router.use(protect);
router.use(auditMutations);

router.get("/people", authorize("admin", "principal", "hr", "clerk"), operations.getPeople);
router.post("/teachers", authorize("admin", "principal"), operations.createTeacher);
router.patch("/teachers/:id/status", authorize("admin", "principal"), operations.updateTeacherStatus);

router.get("/jobs", authorize("admin", "hr"), operations.getJobs);
router.post("/jobs", authorize("admin", "hr"), operations.createJob);
router.get("/job-applications", authorize("admin", "hr"), operations.getJobApplications);
router.patch("/job-applications/:id", authorize("admin", "hr"), operations.updateJobApplication);

router.get("/payroll", authorize("admin", "hr", "teacher"), operations.getPayroll);
router.post("/payroll", authorize("admin", "hr"), operations.createPayroll);
router.patch("/payroll/:id/status", authorize("admin", "hr"), operations.updatePayrollStatus);

router.get("/staff-attendance", authorize("admin", "principal", "hr"), operations.getStaffAttendance);
router.get("/staff-attendance/mine", authorize("teacher", "principal", "hr", "clerk"), operations.getMyStaffAttendance);
router.post("/staff-attendance/mine", authorize("teacher", "principal", "hr", "clerk"), operations.markMyStaffAttendance);
router.post("/staff-attendance", authorize("admin", "principal", "hr"), operations.markStaffAttendance);

router.get("/documents", operations.getDocuments);
router.post("/documents", operations.createDocument);
router.get("/documents/:id/download", operations.downloadDocument);
router.patch("/documents/:id/verify", authorize("admin", "hr", "clerk"), operations.verifyDocument);

router.get("/expenses", authorize("admin", "hr", "teacher", "clerk", "principal"), operations.getExpenses);
router.post("/expenses", authorize("teacher", "clerk", "principal"), operations.createExpense);
router.patch("/expenses/:id/review", authorize("hr"), operations.reviewExpense);

router.get("/notices", operations.getNotices);
router.post("/notices", authorize("admin", "principal", "hr", "clerk", "teacher"), operations.createNotice);

module.exports = router;
