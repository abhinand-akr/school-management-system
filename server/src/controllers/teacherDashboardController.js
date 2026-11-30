const mongoose = require("mongoose");

const User = require("../models/user");
const Subject = require("../models/subject");
const Student = require("../models/student");
const Assignment = require("../models/assignment");
const AssignmentSubmission = require("../models/assignmentSubmission");
const Timetable = require("../models/timetable");
const Exam = require("../models/exam");
const Class = require("../models/class");

// GET /api/teacher/dashboard
exports.getTeacherDashboard = async (req, res) => {
  try {
    const teacherId =
      req.user?.id ||
      req.user?.userId ||
      req.user?._id;

    if (!mongoose.isValidObjectId(teacherId)) {
      return res.status(401).json({
        success: false,
        message: "Valid authentication is required.",
      });
    }

    // Find the teacher account.
    const teacher = await User.findById(teacherId).select(
      "name email role isActive"
    );

    if (!teacher || teacher.role !== "teacher") {
      return res.status(403).json({
        success: false,
        message: "Teacher access is required.",
      });
    }

    if (!teacher.isActive) {
      return res.status(403).json({
        success: false,
        message: "This teacher account is inactive.",
      });
    }

    // Find subjects assigned to this teacher.
    const assignedSubjects = await Subject.find({
      teacherId: teacher._id,
      status: "active",
    })
      .populate("classId", "name academicYear sections")
      .sort({ name: 1 })
      .lean();

    const classTeacherClasses = await Class.find({ "sections.classTeacher": teacher._id, status: "active" }).select("name academicYear sections").lean();
    const classTeacherPairs = classTeacherClasses.flatMap((record) => (record.sections || []).filter((section) => String(section.classTeacher || "") === String(teacher._id)).map((section) => ({ classId: record._id, sectionId: section._id })));
    const classTeacherSubjects = classTeacherPairs.length ? await Subject.find({ status: "active", $or: classTeacherPairs }).populate("classId", "name academicYear sections").sort({ name: 1 }).lean() : [];
    const attendanceSubjects = [...new Map([...assignedSubjects, ...classTeacherSubjects].map((subject) => [String(subject._id), subject])).values()];
    const subjectIds = assignedSubjects.map((subject) => subject._id);

    // Limit student access to the teacher's assigned class sections.
    const classSectionPairs = [
      ...[...assignedSubjects, ...classTeacherSubjects]
        .filter((subject) => subject.classId && subject.sectionId)
        .map((subject) => ({ classId: subject.classId._id || subject.classId, sectionId: subject.sectionId })),
      ...classTeacherPairs,
    ];

    const uniquePairs = [
      ...new Map(
        classSectionPairs.map((pair) => [
          `${pair.classId}:${pair.sectionId}`,
          pair,
        ])
      ).values(),
    ];
    const formattedClassTeacherSections = classTeacherPairs.map((pair) => {
      const classInfo = classTeacherClasses.find((item) => String(item._id) === String(pair.classId));
      const sectionInfo = classInfo?.sections?.find((item) => String(item._id) === String(pair.sectionId));
      return { key: `${pair.classId}:${pair.sectionId}`, classId: String(pair.classId), className: classInfo?.name || "Class", sectionId: String(pair.sectionId), sectionName: sectionInfo?.name || "Section", academicYear: classInfo?.academicYear || "" };
    });

    const studentFilter = {
      status: "active",
      $or: uniquePairs.length ? uniquePairs : [
        { _id: new mongoose.Types.ObjectId() },
      ],
    };

    // Load dashboard data.
    const [
      assignments,
      timetable,
      students,
      scheduledExams,
    ] = await Promise.all([
      Assignment.find({
        subjectId: { $in: subjectIds },
        status: { $ne: "archived" },
      })
        .populate("subjectId", "name code")
        .populate("classId", "name academicYear")
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),

      Timetable.find({ status: "scheduled" })
        .populate("subjectId", "name code")
        .populate("classId", "name academicYear")
        .sort({ startTime: 1 })
        .lean(),

      Student.find(studentFilter)
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .limit(100)
        .lean(),

      Exam.find({
        subjectId: { $in: subjectIds },
        status: "scheduled",
        examDate: { $gte: new Date() },
      })
        .populate("subjectId", "name code")
        .populate("classId", "name academicYear")
        .sort({ examDate: 1 })
        .limit(10)
        .lean(),
    ]);

    // Get submissions for assignments belonging to these subjects.
    const assignmentIds = assignments.map(
      (assignment) => assignment._id
    );

    const pendingSubmissions = assignmentIds.length
      ? await AssignmentSubmission.find({
          assignmentId: { $in: assignmentIds },
          status: "submitted",
        })
          .populate({
            path: "assignmentId",
            select: "title totalMarks dueDate subjectId",
            populate: {
              path: "subjectId",
              select: "name code",
            },
          })
          .populate({
            path: "studentId",
            select: "admissionNumber className section user",
            populate: {
              path: "user",
              select: "name email",
            },
          })
          .sort({ submittedAt: -1 })
          .limit(10)
          .lean()
      : [];

    // Format subjects with readable class and section names.
    const formattedSubjects = assignedSubjects.map(
      (subject) => {
        const classInfo = subject.classId;

        const sectionInfo = classInfo?.sections?.find(
          (section) =>
            String(section._id) === String(subject.sectionId)
        );

        return {
          _id: subject._id,
          name: subject.name,
          code: subject.code,
          status: subject.status,
          classId: classInfo?._id || null,
          className: classInfo?.name || "Unknown class",
          sectionId: subject.sectionId,
          sectionName: sectionInfo?.name || "Unknown section",
          academicYear:
            subject.academicYear ||
            classInfo?.academicYear ||
            "",
        };
      }
    );

    return res.status(200).json({
      success: true,
      message: "Teacher dashboard retrieved successfully.",
      data: {
        profile: {
          userId: teacher._id,
          name: teacher.name,
          email: teacher.email,
          role: teacher.role,
        },

        summary: {
          assignedSubjects: formattedSubjects.length,
          assignedStudents: students.length,
          assignments: assignments.length,
          pendingSubmissions: pendingSubmissions.length,
          upcomingExams: scheduledExams.length,
        },

        assignedSubjects: formattedSubjects,
        classTeacherSections: formattedClassTeacherSections,
        classTeacherSubjects: attendanceSubjects.map((subject) => {
          const classInfo = subject.classId;
          const sectionInfo = classInfo?.sections?.find((section) => String(section._id) === String(subject.sectionId));
          return { _id: subject._id, name: subject.name, code: subject.code, classId: classInfo?._id || null, className: classInfo?.name || "Unknown class", sectionId: subject.sectionId, sectionName: sectionInfo?.name || "Unknown section", academicYear: subject.academicYear || classInfo?.academicYear || "" };
        }),
        students,
        assignments,
        pendingSubmissions,
        timetable,
        upcomingExams: scheduledExams,
      },
    });
  } catch (error) {
    console.error("Teacher dashboard error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to load teacher dashboard.",
    });
  }
};