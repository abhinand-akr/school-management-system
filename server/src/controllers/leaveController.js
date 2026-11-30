
const mongoose = require("mongoose");
const Leave = require("../models/leave");
const User = require("../models/user");
const { sendEmail } = require("../services/emailService");

const APPLICANT_ROLES = ["teacher", "hr", "clerk"];
const REVIEWER_ROLES = ["admin", "principal", "hr"];
const VIEWER_ROLES = ["admin", "principal", "hr"];

const LEAVE_TYPES = [
    "casual",
    "sick",
    "annual",
    "unpaid",
    "emergency",
    "other",
];

function getUserId(req) {
    return req.user?.userId || req.user?.id || req.user?._id;
}

function escapeHtml(value = "") {
    return String(value).replace(/[&<>"']/g, (character) => {
        const replacements = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;",
        };

        return replacements[character];
    });
}

function formatLeaveDate(value) {
    return new Date(value).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
    });
}

// Notify active reviewers when someone submits a leave request.
async function notifyReviewersOfLeave(leave) {
    try {
        const applicantsId = String(
            leave.user?._id || leave.user
        );

        const reviewers = await User.find({
            role: { $in: REVIEWER_ROLES },
            isActive: true,
            email: { $exists: true, $ne: "" },
        }).select("name email role");

        // A reviewer submitting their own leave should not receive
        // their own request as a review notification.
        const recipients = reviewers.filter(
            (reviewer) => String(reviewer._id) !== applicantsId
        );

        if (recipients.length === 0) {
            return { sent: 0, failed: 0, skipped: 1 };
        }

        const applicantName = leave.user?.name || "An employee";
        const startDate = formatLeaveDate(leave.startDate);
        const endDate = formatLeaveDate(leave.endDate);

        const subject = `New leave request: ${applicantName}`;

        const text = [
            "A new leave request requires review.",
            "",
            `Employee: ${applicantName}`,
            `Email: ${leave.user?.email || "Not available"}`,
            `Leave type: ${leave.leaveType}`,
            `Start date: ${startDate}`,
            `End date: ${endDate}`,
            `Reason: ${leave.reason}`,
            "Status: Pending",
        ].join("\n");

        const html = `
            <h2>New Leave Request</h2>
            <p>A leave request requires your review.</p>
            <p><strong>Employee:</strong> ${escapeHtml(applicantName)}</p>
            <p><strong>Email:</strong> ${escapeHtml(leave.user?.email || "Not available")}</p>
            <p><strong>Leave type:</strong> ${escapeHtml(leave.leaveType)}</p>
            <p><strong>Start date:</strong> ${escapeHtml(startDate)}</p>
            <p><strong>End date:</strong> ${escapeHtml(endDate)}</p>
            <p><strong>Reason:</strong> ${escapeHtml(leave.reason)}</p>
            <p><strong>Status:</strong> Pending</p>
        `;

        const outcomes = await Promise.allSettled(
            recipients.map((reviewer) =>
                sendEmail({
                    to: reviewer.email,
                    subject,
                    text,
                    html,
                })
            )
        );

        const sent = outcomes.filter(
            (outcome) => outcome.status === "fulfilled"
        ).length;

        const failed = outcomes.length - sent;

        outcomes.forEach((outcome, index) => {
            if (outcome.status === "rejected") {
                console.error(
                    `Leave submission email failed for ${recipients[index].email}:`,
                    outcome.reason?.message || outcome.reason
                );
            }
        });

        return { sent, failed, skipped: 0 };
    } catch (error) {
        console.error(
            "Leave submission notification error:",
            error.message
        );

        // A notification failure must not undo the saved leave request.
        return { sent: 0, failed: 1, skipped: 0 };
    }
}

// Notify the applicant after their leave request is reviewed.
async function notifyApplicantOfReview(leave) {
    const applicant = leave.user;

    if (!applicant?.email) {
        return { status: "skipped" };
    }

    try {
        const approved = leave.status === "approved";
        const decision = approved ? "Approved" : "Rejected";
        const startDate = formatLeaveDate(leave.startDate);
        const endDate = formatLeaveDate(leave.endDate);

        const subject = `Leave request ${decision.toLowerCase()}`;

        const text = [
            `Hello ${applicant.name || "there"},`,
            "",
            `Your leave request has been ${decision.toLowerCase()}.`,
            "",
            `Leave type: ${leave.leaveType}`,
            `Start date: ${startDate}`,
            `End date: ${endDate}`,
            `Decision: ${decision}`,
            `Reviewed by: ${leave.reviewedBy?.name || "School administration"}`,
            `Review note: ${leave.reviewNote || "No review note provided."}`,
            "",
            "This is an automated notification from the School Management System.",
        ].join("\n");

        const html = `
            <h2>Leave Request ${decision}</h2>
            <p>Hello ${escapeHtml(applicant.name || "there")},</p>
            <p>Your leave request has been <strong>${decision.toLowerCase()}</strong>.</p>
            <p><strong>Leave type:</strong> ${escapeHtml(leave.leaveType)}</p>
            <p><strong>Start date:</strong> ${escapeHtml(startDate)}</p>
            <p><strong>End date:</strong> ${escapeHtml(endDate)}</p>
            <p><strong>Reviewed by:</strong> ${escapeHtml(leave.reviewedBy?.name || "School administration")}</p>
            <p><strong>Review note:</strong> ${escapeHtml(leave.reviewNote || "No review note provided.")}</p>
            <hr />
            <p>This is an automated notification from the School Management System.</p>
        `;

        await sendEmail({
            to: applicant.email,
            subject,
            text,
            html,
        });

        return { status: "sent" };
    } catch (error) {
        console.error(
            `Leave decision email failed for ${leave.user?.email}:`,
            error.message
        );

        // The leave decision remains saved even if email fails.
        return { status: "failed" };
    }
}

// Submit a leave request for the logged-in teacher or staff member.
const createLeaveRequest = async (req, res) => {
    try {
        const userId = getUserId(req);
        const role = req.user?.role;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated user could not be identified",
            });
        }

        if (!APPLICANT_ROLES.includes(role)) {
            return res.status(403).json({
                success: false,
                message: "Only teachers and staff can submit leave requests",
            });
        }

        const {
            leaveType,
            startDate,
            endDate,
            reason,
        } = req.body;

        if (!leaveType || !startDate || !endDate || !reason?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Leave type, start date, end date and reason are required",
            });
        }

        if (!LEAVE_TYPES.includes(leaveType)) {
            return res.status(400).json({
                success: false,
                message: `Invalid leave type. Allowed types: ${LEAVE_TYPES.join(", ")}`,
            });
        }

        const validDateOnly = (value) =>
            typeof value === "string" &&
            /^\d{4}-\d{2}-\d{2}$/.test(value) &&
            !Number.isNaN(Date.parse(`${value}T00:00:00.000Z`)) &&
            new Date(`${value}T00:00:00.000Z`)
                .toISOString()
                .startsWith(value);

        if (!validDateOnly(startDate) || !validDateOnly(endDate)) {
            return res.status(400).json({
                success: false,
                message: "Start date and end date must be valid dates in YYYY-MM-DD format",
            });
        }

        const start = new Date(`${startDate}T00:00:00.000Z`);
        const end = new Date(`${endDate}T00:00:00.000Z`);

        if (end < start) {
            return res.status(400).json({
                success: false,
                message: "End date must be on or after the start date",
            });
        }

        if (reason.trim().length > 1000) {
            return res.status(400).json({
                success: false,
                message: "Reason cannot exceed 1000 characters",
            });
        }

        const user = await User.findById(userId).select(
            "name email role isActive"
        );

        if (!user || !user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is not active",
            });
        }

        const overlappingLeave = await Leave.findOne({
            user: userId,
            status: { $in: ["pending", "approved"] },
            startDate: { $lte: end },
            endDate: { $gte: start },
        });

        if (overlappingLeave) {
            return res.status(409).json({
                success: false,
                message: "You already have a pending or approved leave request overlapping these dates",
            });
        }

        const leave = await Leave.create({
            user: userId,
            leaveType,
            startDate: start,
            endDate: end,
            reason: reason.trim(),
        });

        const populatedLeave = await Leave.findById(leave._id)
            .populate("user", "name email role")
            .populate("reviewedBy", "name email role");

        // Save first, then send email notifications.
        const emailNotifications =
            await notifyReviewersOfLeave(populatedLeave);

        return res.status(201).json({
            success: true,
            message: "Leave request submitted successfully",
            leave: populatedLeave,
            emailNotifications,
        });
    } catch (error) {
        console.error("Create leave request error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while submitting leave request",
        });
    }
};

// Get the logged-in user's own leave history.
const getMyLeaveRequests = async (req, res) => {
    try {
        const userId = getUserId(req);

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated user could not be identified",
            });
        }

        const leaves = await Leave.find({ user: userId })
            .populate("user", "name email role")
            .populate("reviewedBy", "name email role")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: leaves.length,
            leaves,
        });
    } catch (error) {
        console.error("Get my leave requests error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch your leave history",
        });
    }
};

// Get all leave requests for authorized reviewers.
const getAllLeaveRequests = async (req, res) => {
    try {
        if (!VIEWER_ROLES.includes(req.user?.role)) {
            return res.status(403).json({
                success: false,
                message: "You are not authorized to view all leave requests",
            });
        }

        const filter = {};

        if (req.query.status !== undefined) {
            const allowedStatuses = [
                "pending",
                "approved",
                "rejected",
            ];

            if (!allowedStatuses.includes(req.query.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Status must be pending, approved, or rejected",
                });
            }

            filter.status = req.query.status;
        }

        const leaves = await Leave.find(filter)
            .populate("user", "name email role")
            .populate("reviewedBy", "name email role")
            .sort({ status: 1, createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: leaves.length,
            leaves,
        });
    } catch (error) {
        console.error("Get all leave requests error:", error);

        return res.status(500).json({
            success: false,
            message: "Unable to fetch leave requests",
        });
    }
};

// Approve or reject a pending leave request.
const reviewLeaveRequest = async (req, res) => {
    try {
        const reviewerId = getUserId(req);
        const reviewerRole = req.user?.role;
        const { status, reviewNote = "" } = req.body;

        if (!reviewerId) {
            return res.status(401).json({
                success: false,
                message: "Authenticated reviewer could not be identified",
            });
        }

        if (!REVIEWER_ROLES.includes(reviewerRole)) {
            return res.status(403).json({ success: false, message: "You are not authorized to review leave requests" });
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid leave request ID",
            });
        }

        if (!["approved", "rejected"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Status must be approved or rejected",
            });
        }

        if (
            typeof reviewNote !== "string" ||
            reviewNote.trim().length > 1000
        ) {
            return res.status(400).json({
                success: false,
                message: "Review note must be text with a maximum of 1000 characters",
            });
        }

        const leave = await Leave.findById(req.params.id);

        if (!leave) {
            return res.status(404).json({
                success: false,
                message: "Leave request not found",
            });
        }

        const applicant = await User.findById(leave.user).select("role");
        const applicantRole = applicant?.role;
        const canReview = reviewerRole === "admin" ||
          (applicantRole === "teacher" && reviewerRole === "principal") ||
          (["hr", "clerk"].includes(applicantRole) && ["hr", "principal"].includes(reviewerRole));
        if (!canReview) return res.status(403).json({ success: false, message: applicantRole === "teacher" ? "Only the Principal can approve teacher leave." : "Only HR or the Principal can approve staff leave." });

        if (leave.status !== "pending") {
            return res.status(409).json({
                success: false,
                message: "This leave request has already been reviewed",
            });
        }

        if (String(leave.user) === String(reviewerId)) {
            return res.status(403).json({
                success: false,
                message: "You cannot review your own leave request",
            });
        }

        leave.status = status;
        leave.reviewedBy = reviewerId;
        leave.reviewNote = reviewNote.trim();
        leave.reviewedAt = new Date();

        // Save the decision before sending email.
        await leave.save();

        const populatedLeave = await Leave.findById(leave._id)
            .populate("user", "name email role")
            .populate("reviewedBy", "name email role");

        const emailNotification =
            await notifyApplicantOfReview(populatedLeave);

        return res.status(200).json({
            success: true,
            message: `Leave request ${status} successfully`,
            leave: populatedLeave,
            emailNotification,
        });
    } catch (error) {
        console.error("Review leave request error:", error);

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Unable to review leave request",
        });
    }
};

module.exports = {
    createLeaveRequest,
    getMyLeaveRequests,
    getAllLeaveRequests,
    reviewLeaveRequest,
};
