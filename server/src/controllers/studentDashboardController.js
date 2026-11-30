const mongoose = require("mongoose");

const Student = require("../models/student");
const Assignment = require("../models/assignment");
const AssignmentSubmission = require("../models/assignmentSubmission");
const Exam = require("../models/exam");
const ExamResult = require("../models/examResult");
const Timetable = require("../models/timetable");
const StudyMaterial = require("../models/studyMaterial");
const Attendance = require("../models/attendance");

exports.getStudentDashboard = async (req, res) => {
    try {
        const userId =
            req.user?.id ||
            req.user?.userId ||
            req.user?._id;

        if (!mongoose.isValidObjectId(userId)) {
            return res.status(401).json({
                success: false,
                message: "Valid authentication is required.",
            });
        }

        // Find the student profile linked to the logged-in account.
        const student = await Student.findOne({
            user: userId,
        }).populate("user", "name email loginId");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student profile not found.",
            });
        }

        if (student.status !== "active") {
            return res.status(403).json({
                success: false,
                message: "Your student profile is not active.",
            });
        }

        if (!student.classId || !student.sectionId) {
            return res.status(400).json({
                success: false,
                message: "Your class and section have not been assigned.",
            });
        }

        const now = new Date();

        const classFilter = {
            classId: student.classId,
            sectionId: student.sectionId,
        };

        // Retrieve dashboard data in parallel.
        const [
            assignments,
            submissions,
            exams,
            timetable,
            studyMaterials,
            attendanceSummary,
            publishedExams,
        ] = await Promise.all([
            // Upcoming published assignments.
            Assignment.find({
                ...classFilter,
                status: "published",
                dueDate: { $gte: now },
            })
                .populate("subjectId", "name code")
                .sort({ dueDate: 1 })
                .limit(10)
                .lean(),

            // Submission records belonging to this student profile.
            AssignmentSubmission.find({
                studentId: student._id,
            })
                .select("assignmentId status marksAwarded submittedAt feedback").lean(),

            // Upcoming exams for this class and section.
            Exam.find({
                ...classFilter,
                examDate: { $gte: now },
                status: "scheduled",
            })
                .populate("subjectId", "name code")
                .sort({ examDate: 1 })
                .limit(10)
                .lean(),

            // The student's class timetable.
            Timetable.find({
                ...classFilter,
                status: "scheduled",
            })
                .populate("subjectId", "name code")
                                .sort({ startTime: 1 })
                .lean(),

            // Latest published study materials.
            StudyMaterial.find({
                ...classFilter,
                status: "published",
            })
                .populate("subjectId", "name code")
                .sort({ createdAt: -1 })
                .limit(10)
                .lean(),

            // Attendance statistics.
            Attendance.aggregate([
                {
                    $match: {
                        studentId: student._id,
                    },
                },
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        present: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", "present"] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        absent: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", "absent"] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        late: {
                            $sum: {
                                $cond: [
                                    { $eq: ["$status", "late"] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        excused: { $sum: { $cond: [{ $eq: ["$status", "excused"] }, 1, 0] } },
                        half_day: { $sum: { $cond: [{ $eq: ["$status", "half_day"] }, 1, 0] } },
                    },
                },
            ]),

            // Find exams whose results have been published.
            Exam.find({
                ...classFilter,
                resultsPublished: true,
            }).select("_id"),
        ]);

        // Find this student's results only for published exams.
        const examIds = publishedExams.map((exam) => exam._id);

        const examResults = await ExamResult.find({
            studentId: student._id,
            examId: { $in: examIds },
        })
            .populate({
                path: "examId",
                select: "title examDate totalMarks subjectId",
                populate: {
                    path: "subjectId",
                    select: "name code",
                },
            })
            .sort({ updatedAt: -1 })
            .limit(10)
            .lean();

        // Map submissions to the relevant assignments.
        const submissionMap = new Map(
            submissions.map((submission) => [
                String(submission.assignmentId),
                submission,
            ])
        );

        const assignmentItems = assignments.map((assignment) => {
            const submission = submissionMap.get(
                String(assignment._id)
            );

            return {
                ...assignment,
                submissionStatus: submission
                    ? submission.status
                    : "pending",
                submittedAt: submission?.submittedAt || null,
                marksAwarded: submission?.marksAwarded ?? null,
                feedback: submission?.feedback || "",
            };
        });

        const attendance = attendanceSummary[0] || {
            total: 0,
            present: 0,
            absent: 0,
            late: 0,
            excused: 0,
            half_day: 0,
        };

        const attendancePercentage =
            attendance.total > 0
                ? Math.round(
                    ((attendance.present + (attendance.half_day || 0) * 0.5) / attendance.total) * 1000
                ) / 10
                : 0;

        return res.status(200).json({
            success: true,
            message: "Student dashboard retrieved successfully.",
            data: {
                profile: {
                    studentId: student._id,
                    name: student.user?.name || "",
                    email: student.user?.email || "",
                    admissionNumber: student.admissionNumber,
                    className: student.className,
                    section: student.section,
                    academicYear: student.academicYear,
                    status: student.status,
                },

                summary: {
                    upcomingAssignments: assignmentItems.length,
                    pendingAssignments: assignmentItems.filter(
                        (item) => item.submissionStatus === "pending"
                    ).length,
                    upcomingExams: exams.length,
                    publishedResults: examResults.length,
                    attendancePercentage,
                },

                attendance: {
                    totalClasses: attendance.total,
                    present: attendance.present,
                    absent: attendance.absent,
                    late: attendance.late,
                    excused: attendance.excused,
                    half_day: attendance.half_day,
                    percentage: attendancePercentage,
                },

                upcomingAssignments: assignmentItems,
                upcomingExams: exams,
                timetable,
                recentStudyMaterials: studyMaterials,
                recentExamResults: examResults,
            },
        });
    } catch (error) {
        console.error("Student dashboard error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to load student dashboard.",
        });
    }
};