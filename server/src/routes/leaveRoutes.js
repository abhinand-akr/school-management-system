
const express = require("express");

const {
    createLeaveRequest,
    getMyLeaveRequests,
    getAllLeaveRequests,
    reviewLeaveRequest,
} = require("../controllers/leaveController");

const {
    protect,
    authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

// All leave endpoints require authentication.
router.use(protect);
router.use(auditMutations);

// Teachers, HR and clerks can submit leave requests.
router.post(
    "/",
    authorize("teacher", "hr", "clerk"),
    createLeaveRequest
);

// Applicants can view their own leave history.
router.get(
    "/my",
    authorize("teacher", "hr", "clerk"),
    getMyLeaveRequests
);

// Admin, principal and HR can review school leave requests.
router.get(
    "/",
    authorize("admin", "principal", "hr"),
    getAllLeaveRequests
);

// Approve or reject a pending leave request.
router.patch(
    "/:id/review",
    authorize("admin", "principal", "hr"),
    reviewLeaveRequest
);

module.exports = router;
