const mongoose = require("mongoose");

const Assignment = require("../models/assignment");
const AssignmentSubmission = require("../models/assignmentSubmission");
const Student = require("../models/student");
const Subject = require("../models/subject");

const submitAssignment = async (req, res) => {
  try {
    const { answerText = "", fileName = "", fileMimeType = "", fileData = "" } = req.body || {};
    const { id: assignmentId } = req.params;
    const allowedMimeTypes = ["application/pdf", "image/jpeg", "image/png", "text/plain", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
    let normalizedFileData = "";
    if (fileData) {
      const encoded = String(fileData);
      const fileMatch = encoded.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!fileMatch || fileMatch[1] !== fileMimeType || !allowedMimeTypes.includes(fileMimeType)) {
        return res.status(400).json({ success: false, message: "Upload a supported PDF, DOCX, PNG, JPEG, or TXT file." });
      }
      if (Buffer.from(fileMatch[2], "base64").length > 3 * 1024 * 1024) {
        return res.status(413).json({ success: false, message: "Assignment attachments must be 3 MB or smaller." });
      }
      if (!String(fileName).trim() || String(fileName).length > 255) {
        return res.status(400).json({ success: false, message: "Provide a valid attachment file name." });
      }
      normalizedFileData = encoded;
    }

    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    if (
      typeof answerText !== "string" ||
      answerText.trim().length > 10000 ||
      (!answerText.trim() && !normalizedFileData)
    ) {
      return res.status(400).json({
        success: false,
        message: "Enter an answer or attach a file; text answers must not exceed 10000 characters.",
      });
    }

    const assignment = await Assignment.findById(assignmentId);

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    if (assignment.status !== "published") {
      return res.status(400).json({
        success: false,
        message: "This assignment is not open for submission",
      });
    }

    const student = await Student.findOne({
      user: req.user.userId,
      status: "active",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found",
      });
    }

    if (
      !student.classId ||
      !student.sectionId ||
      student.classId.toString() !== assignment.classId.toString() ||
      student.sectionId.toString() !== assignment.sectionId.toString()
    ) {
      return res.status(403).json({
        success: false,
        message: "This assignment is not assigned to your class and section",
      });
    }

    const submittedAt = new Date();
    const isLate = submittedAt > assignment.dueDate;

    let submission = await AssignmentSubmission.findOne({
      assignmentId,
      studentId: student._id,
    });

    if (submission && submission.status === "graded") {
      return res.status(409).json({
        success: false,
        message: "This submission has already been graded",
      });
    }

    if (submission) {
      submission.answerText = answerText.trim();
      submission.fileName = normalizedFileData ? String(fileName).trim() : "";
      submission.fileMimeType = normalizedFileData ? fileMimeType : "";
      submission.fileData = normalizedFileData || undefined;
      submission.submittedAt = submittedAt;
      submission.isLate = isLate;

      await submission.save();
    } else {
      submission = await AssignmentSubmission.create({
        assignmentId,
        studentId: student._id,
        answerText: answerText.trim(),
        fileName: normalizedFileData ? String(fileName).trim() : "",
        fileMimeType: normalizedFileData ? fileMimeType : "",
        fileData: normalizedFileData || undefined,
        submittedAt,
        isLate,
      });
    }

    return res.status(200).json({
      success: true,
      message: isLate
        ? "Assignment submitted successfully, after the deadline"
        : "Assignment submitted successfully",
      submission: {
        id: submission._id,
        assignmentId: submission.assignmentId,
        submittedAt: submission.submittedAt,
        isLate: submission.isLate,
        status: submission.status,
      },
    });
  } catch (error) {
    console.error("Submit assignment error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A submission already exists. Refresh and try again.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to submit assignment",
    });
  }
};

const getAssignmentSubmissions = async (req, res) => {
  try {
    const { id: assignmentId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(assignmentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await Assignment.findById(assignmentId)
      .populate("subjectId", "name code teacherId");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    if (
      req.user.role === "teacher" &&
      assignment.subjectId.teacherId.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this assignment",
      });
    }

    const submissions = await AssignmentSubmission.find({
      assignmentId,
    })
      .populate({
        path: "studentId",
        select: "admissionNumber className section",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .sort({ submittedAt: -1 });

    return res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
    });
  } catch (error) {
    console.error("Get submissions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch submissions",
    });
  }
};

const gradeSubmission = async (req, res) => {
  try {
    const { submissionId } = req.params;
    const { marksAwarded, feedback = "" } = req.body;

    if (!mongoose.Types.ObjectId.isValid(submissionId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid submission ID",
      });
    }

    if (
      typeof marksAwarded !== "number" ||
      !Number.isFinite(marksAwarded)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid numeric mark is required",
      });
    }

    if (
      typeof feedback !== "string" ||
      feedback.length > 3000
    ) {
      return res.status(400).json({
        success: false,
        message: "Feedback must be text with at most 3000 characters",
      });
    }

    const submission = await AssignmentSubmission.findById(submissionId)
      .populate({
        path: "assignmentId",
        populate: {
          path: "subjectId",
          select: "name code teacherId",
        },
      });

    if (!submission) {
      return res.status(404).json({
        success: false,
        message: "Submission not found",
      });
    }

    const assignment = submission.assignmentId;

    if (
      req.user.role === "teacher" &&
      assignment.subjectId.teacherId.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot grade this assignment",
      });
    }

    if (
      marksAwarded < 0 ||
      marksAwarded > assignment.totalMarks
    ) {
      return res.status(400).json({
        success: false,
        message: `Marks must be between 0 and ${assignment.totalMarks}`,
      });
    }

    if (submission.status === "graded") {
      return res.status(409).json({
        success: false,
        message: "This submission has already been graded",
      });
    }

    submission.marksAwarded = marksAwarded;
    submission.feedback = feedback.trim();
    submission.status = "graded";
    submission.gradedBy = req.user.userId;
    submission.gradedAt = new Date();

    await submission.save();

    return res.status(200).json({
      success: true,
      message: "Submission graded successfully",
      submission: {
        id: submission._id,
        marksAwarded: submission.marksAwarded,
        totalMarks: assignment.totalMarks,
        feedback: submission.feedback,
        status: submission.status,
        gradedAt: submission.gradedAt,
      },
    });
  } catch (error) {
    console.error("Grade submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to grade submission",
    });
  }
};

const getMySubmissions = async (req, res) => {
  try {
    const student = await Student.findOne({
      user: req.user.userId,
      status: "active",
    });

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Active student profile not found",
      });
    }

    const submissions = await AssignmentSubmission.find({
      studentId: student._id,
    })
      .populate({
        path: "assignmentId",
        select: "title description dueDate totalMarks subjectId status",
        populate: {
          path: "subjectId",
          select: "name code",
        },
      })
      .sort({ submittedAt: -1 });

    return res.status(200).json({
      success: true,
      count: submissions.length,
      submissions,
    });
  } catch (error) {
    console.error("Get student submissions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your submissions",
    });
  }
};
const downloadSubmissionFile = async (req, res) => {
  try {
    const { submissionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(submissionId)) return res.status(400).json({ success: false, message: "Invalid submission ID." });
    const submission = await AssignmentSubmission.findById(submissionId).select("+fileData").populate("assignmentId", "title subjectId");
    if (!submission || !submission.fileData) return res.status(404).json({ success: false, message: "Attachment not found." });
    const requesterId = String(req.user?.userId || req.user?.id || req.user?._id || "");
    if (req.user?.role === "student") {
      const student = await Student.findOne({ user: requesterId });
      if (!student || String(student._id) !== String(submission.studentId)) return res.status(403).json({ success: false, message: "You cannot access another student's attachment." });
    } else if (req.user?.role === "teacher") {
      const subject = await Subject.findOne({ _id: submission.assignmentId?.subjectId, teacherId: requesterId });
      if (!subject) return res.status(403).json({ success: false, message: "You are not assigned to this submission." });
    } else if (!["admin", "principal"].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: "You cannot access this attachment." });
    }
    const match = submission.fileData.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(500).json({ success: false, message: "Stored attachment is invalid." });
    const safeName = String(submission.fileName || "submission-file").replace(/[\r\n"\\]/g, "_");
    res.setHeader("Content-Type", match[1]);
    res.setHeader("Content-Disposition", `attachment; filename="${safeName}"`);
    return res.status(200).send(Buffer.from(match[2], "base64"));
  } catch (error) {
    console.error("Download submission file error:", error.message);
    return res.status(500).json({ success: false, message: "Unable to download the submission attachment." });
  }
};

module.exports = {
  submitAssignment,
  getAssignmentSubmissions,
  gradeSubmission,
  getMySubmissions,
  downloadSubmissionFile,
};