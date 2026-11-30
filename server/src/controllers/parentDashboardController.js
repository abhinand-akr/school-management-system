const mongoose = require("mongoose");
const Student = require("../models/student");
const Attendance = require("../models/attendance");
const ExamResult = require("../models/examResult");
const Exam = require("../models/exam");
const Fee = require("../models/fee");
const Payment = require("../models/payment");
const Timetable = require("../models/timetable");
const Assignment = require("../models/assignment");
const AssignmentSubmission = require("../models/assignmentSubmission");
const StudyMaterial = require("../models/studyMaterial");
const Notice = require("../models/notice");

exports.getParentDashboard = async (req, res) => {
  try {
    const parentId = req.user?.userId || req.user?.id || req.user?._id;
    if (!mongoose.isValidObjectId(parentId)) return res.status(401).json({ success: false, message: "A valid login is required." });
    if (req.user?.role !== "parent") return res.status(403).json({ success: false, message: "Parent access is required." });

    const children = await Student.find({ $or: [{ parent: parentId }, { "guardians.user": parentId }], status: "active" })
      .populate("user", "name email")
      .populate("parent", "name email")
      .populate("guardians.user", "name email")
      .sort({ className: 1, section: 1 })
      .lean();

    const data = await Promise.all(children.map(async (child) => {
      const [attendanceAgg, results, fees, timetable, assignments, submissions, studyMaterials] = await Promise.all([
        Attendance.aggregate([{ $match: { studentId: child._id } }, { $group: { _id: null, total: { $sum: 1 }, present: { $sum: { $cond: [{ $eq: ["$status", "present"] }, 1, 0] } }, absent: { $sum: { $cond: [{ $eq: ["$status", "absent"] }, 1, 0] } } } }]),
        ExamResult.find({ studentId: child._id }).populate({ path: "examId", select: "title examDate totalMarks resultsPublished subjectId", populate: { path: "subjectId", select: "name" } }).sort({ updatedAt: -1 }).limit(20).lean(),
        Fee.find({ student: child._id }).sort({ dueDate: 1 }).lean(),
        Timetable.find({ classId: child.classId, sectionId: child.sectionId, status: "scheduled" }).populate("subjectId", "name").sort({ startTime: 1 }).lean(),
        Assignment.find({ classId: child.classId, sectionId: child.sectionId, status: "published" }).populate("subjectId", "name").sort({ dueDate: 1 }).limit(20).lean(),
        AssignmentSubmission.find({ studentId: child._id }).select("assignmentId status submittedAt marksAwarded").lean(),
        child.classId && child.sectionId
          ? StudyMaterial.find({ classId: child.classId, sectionId: child.sectionId, status: "published" })
              .populate("subjectId", "name code")
              .populate("uploadedBy", "name")
              .sort({ createdAt: -1 })
              .limit(100)
              .lean()
          : Promise.resolve([]),
      ]);
      const visibleResults = results.filter((result) => result.examId?.resultsPublished);
      const attendance = attendanceAgg[0] || { total: 0, present: 0, absent: 0 };
      const totalFees = fees.reduce((sum, fee) => sum + Number(fee.amount || 0), 0);
      const totalPaid = fees.reduce((sum, fee) => sum + Number(fee.paidAmount || 0), 0);
      const submissionMap = new Map(submissions.map((entry) => [String(entry.assignmentId), entry]));
      return {
        _id: child._id,
        name: child.user?.name || "Student",
        email: child.user?.email || "",
        admissionNumber: child.admissionNumber,
        className: child.className,
        section: child.section,
        academicYear: child.academicYear,
        attendance: { ...attendance, percentage: attendance.total ? Math.round(attendance.present / attendance.total * 1000) / 10 : 0 },
        results: visibleResults,
        fees: fees.map((fee) => ({ ...fee, balanceAmount: Math.max(0, Number(fee.amount || 0) - Number(fee.paidAmount || 0)) })),
        feeSummary: { totalFees, totalPaid, balance: Math.max(0, totalFees - totalPaid) },
        timetable,
        studyMaterials,
        assignments: assignments.map((assignment) => ({ ...assignment, submissionStatus: submissionMap.get(String(assignment._id))?.status || "pending" })),
      };
    }));

    const notices = await Notice.find({ status: "published", audience: { $in: ["all", "parent"] } }).sort({ publishedAt: -1 }).limit(20).populate("createdBy", "name role").lean();
    return res.status(200).json({ success: true, children: data, notices, linkedChildren: data.length });
  } catch (error) {
    console.error("Parent dashboard error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to load the parent dashboard." });
  }
};
