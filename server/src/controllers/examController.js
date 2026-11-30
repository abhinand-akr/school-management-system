const mongoose = require("mongoose");

const Exam = require("../models/exam");
const ExamResult = require("../models/examResult");
const Class = require("../models/class");
const Subject = require("../models/subject");
const Student = require("../models/student");
const { sendEmail } = require("../services/emailService");


const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const canManageSubject = (exam, user) => {
  if (user.role === "admin" || user.role === "principal") {
    return true;
  }

  if (user.role !== "teacher") {
    return false;
  }

  const teacherId =
    exam.subjectId?.teacherId?._id ||
    exam.subjectId?.teacherId;

  return (
    teacherId &&
    teacherId.toString() === user.userId
  );
};

// Create an examination
const createExam = async (req, res) => {
  try {
    const {
      title,
      examType,
      classId,
      sectionId,
      subjectId,
      examDate,
      totalMarks,
      passingMarks,
    } = req.body;

    if (
      !title?.trim() ||
      !examType ||
      !classId ||
      !sectionId ||
      !subjectId ||
      !examDate ||
      totalMarks === undefined ||
      passingMarks === undefined
    ) {
      return res.status(400).json({
        success: false,
        message: "All examination fields are required",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid class, section, or subject ID",
      });
    }

    const validTypes = [
      "unit_test",
      "midterm",
      "final",
      "practical",
      "other",
    ];

    if (!validTypes.includes(examType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination type",
      });
    }

    if (
      typeof totalMarks !== "number" ||
      !Number.isFinite(totalMarks) ||
      totalMarks <= 0 ||
      typeof passingMarks !== "number" ||
      !Number.isFinite(passingMarks) ||
      passingMarks < 0 ||
      passingMarks > totalMarks
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid total marks or passing marks",
      });
    }

    const parsedDate = new Date(examDate);

    if (Number.isNaN(parsedDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination date",
      });
    }

    const classRecord = await Class.findById(classId);

    if (!classRecord || classRecord.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active class not found",
      });
    }

    const section = classRecord.sections.id(sectionId);

    if (!section) {
      return res.status(400).json({
        success: false,
        message: "Section does not belong to this class",
      });
    }

    const subject = await Subject.findById(subjectId);

    if (
      !subject ||
      subject.status !== "active" ||
      subject.classId.toString() !== classId ||
      subject.sectionId.toString() !== sectionId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Subject does not belong to the selected class and section",
      });
    }

    if (
      req.user.role === "teacher" &&
      subject.teacherId.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this subject",
      });
    }

    const exam = await Exam.create({
      title: title.trim(),
      examType,
      classId,
      sectionId,
      subjectId,
      academicYear: classRecord.academicYear,
      examDate: parsedDate,
      totalMarks,
      passingMarks,
      createdBy: req.user.userId,
    });

    const populatedExam = await Exam.findById(exam._id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("createdBy", "name");

    return res.status(201).json({
      success: true,
      message: "Examination created successfully",
      exam: {
        ...populatedExam.toObject(),
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create exam error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create examination",
    });
  }
};

// List examinations
const getExams = async (req, res) => {
  try {
    const filter = {};

    if (req.user.role === "teacher") {
      const subjects = await Subject.find({
        teacherId: req.user.userId,
        status: "active",
      }).select("_id");

      filter.subjectId = {
        $in: subjects.map((subject) => subject._id),
      };
    }

    const exams = await Exam.find(filter)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .sort({ examDate: 1 });

    return res.status(200).json({
      success: true,
      count: exams.length,
      exams,
    });
  } catch (error) {
    console.error("Get exams error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch examinations",
    });
  }
};

// Get one examination
const getExamById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination ID",
      });
    }

    const exam = await Exam.findById(req.params.id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code teacherId")
      .populate("createdBy", "name");

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found",
      });
    }

    if (!canManageSubject(exam, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this examination",
      });
    }

    return res.status(200).json({
      success: true,
      exam,
    });
  } catch (error) {
    console.error("Get exam error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch examination",
    });
  }
};

// Record or update examination marks
const recordExamResults = async (req, res) => {
  try {
    const { id: examId } = req.params;
    const { records } = req.body;

    if (!isValidId(examId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination ID",
      });
    }

    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message: "A non-empty records array is required",
      });
    }

    if (records.some(
      (record) =>
        !record.studentId ||
        !isValidId(record.studentId)
    )) {
      return res.status(400).json({
        success: false,
        message: "Invalid student ID",
      });
    }

    const studentIds = records.map(
      (record) => record.studentId
    );

    if (new Set(studentIds).size !== studentIds.length) {
      return res.status(400).json({
        success: false,
        message: "A student can appear only once per request",
      });
    }

    const exam = await Exam.findById(examId).populate(
      "subjectId",
      "teacherId classId sectionId"
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found",
      });
    }

    if (
      exam.status === "cancelled" ||
      exam.resultsPublished
    ) {
      return res.status(400).json({
        success: false,
        message: "Results cannot be changed for this examination",
      });
    }

    if (!canManageSubject(exam, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this subject",
      });
    }

    for (const record of records) {
      if (
        typeof record.marksObtained !== "number" ||
        !Number.isFinite(record.marksObtained) ||
        record.marksObtained < 0 ||
        record.marksObtained > exam.totalMarks
      ) {
        return res.status(400).json({
          success: false,
          message: `Marks must be between 0 and ${exam.totalMarks}`,
        });
      }

      if (
        record.remarks !== undefined &&
        (
          typeof record.remarks !== "string" ||
          record.remarks.length > 2000
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Remarks must be text under 2000 characters",
        });
      }
    }

    const students = await Student.find({
      _id: { $in: studentIds },
      classId: exam.classId._id,
      sectionId: exam.sectionId,
      status: "active",
    }).select("_id");

    if (students.length !== studentIds.length) {
      return res.status(400).json({
        success: false,
        message:
          "Every student must be active in this exam's class and section",
      });
    }

    const operations = records.map((record) => ({
      updateOne: {
        filter: {
          examId: exam._id,
          studentId: record.studentId,
        },
        update: {
          $set: {
            examId: exam._id,
            studentId: record.studentId,
            marksObtained: record.marksObtained,
            remarks: record.remarks?.trim() || "",
            gradedBy: req.user.userId,
            gradedAt: new Date(),
          },
        },
        upsert: true,
      },
    }));

    await ExamResult.bulkWrite(operations);

    return res.status(200).json({
      success: true,
      message: "Examination results saved successfully",
      count: records.length,
    });
  } catch (error) {
    console.error("Record exam results error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to record examination results",
    });
  }
};

// View an examination's recorded results
const getExamResults = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination ID",
      });
    }

    const exam = await Exam.findById(req.params.id).populate(
      "subjectId",
      "teacherId name code"
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found",
      });
    }

    if (!canManageSubject(exam, req.user)) {
      return res.status(403).json({
        success: false,
        message: "You cannot access these results",
      });
    }

    const results = await ExamResult.find({
      examId: exam._id,
    })
      .populate({
        path: "studentId",
        select: "admissionNumber className section",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      exam: {
        id: exam._id,
        title: exam.title,
        totalMarks: exam.totalMarks,
        passingMarks: exam.passingMarks,
        resultsPublished: exam.resultsPublished,
      },
      count: results.length,
      results,
    });
  } catch (error) {
    console.error("Get exam results error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch examination results",
    });
  }
};

function escapeHtml(value = "") {
  const replacements = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };

  return String(value).replace(
    /[&<>"']/g,
    (character) => replacements[character]
  );
}

// Publish results
// Publish results and email each student their result
const publishExamResults = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid examination ID",
      });
    }

    const exam = await Exam.findById(id).populate(
      "subjectId",
      "name code"
    );

    if (!exam) {
      return res.status(404).json({
        success: false,
        message: "Examination not found",
      });
    }

    if (exam.status === "cancelled") {
      return res.status(400).json({
        success: false,
        message:
          "Cannot publish results for a cancelled examination",
      });
    }

    if (exam.resultsPublished) {
      return res.status(409).json({
        success: false,
        message: "Results have already been published",
      });
    }

    // Retrieve all recorded results and student email addresses.
    const resultRecords = await ExamResult.find({
      examId: exam._id,
    }).populate({
      path: "studentId",
      select: "admissionNumber",
      populate: {
        path: "user",
        select: "name email",
      },
    });

    if (resultRecords.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Record at least one result before publishing",
      });
    }

    // Publish first. Email delivery must not undo publication.
    exam.resultsPublished = true;
    exam.status = "completed";

    await exam.save();

    let emailsSent = 0;
    let emailsFailed = 0;
    let emailsSkipped = 0;

    // Send a separate email containing each student's own marks.
    const deliveryResults = await Promise.allSettled(
      resultRecords.map(async (result) => {
        const student = result.studentId;
        const user = student?.user;
        const recipient = user?.email?.trim();

        // A missing email address must not block publication.
        if (!recipient) {
          return "skipped";
        }

        const studentName = user?.name || "Student";
        const marks = Number(result.marksObtained);
        const passed = marks >= exam.passingMarks;
        const subjectName = exam.subjectId?.name || "Examination";
        const examTitle = exam.title;
        const totalMarks = exam.totalMarks;
        const passingMarks = exam.passingMarks;

        const safeName = escapeHtml(studentName);
        const safeTitle = escapeHtml(examTitle);
        const safeSubject = escapeHtml(subjectName);
        const safeMarks = escapeHtml(marks);
        const safeTotal = escapeHtml(totalMarks);
        const safePassing = escapeHtml(passingMarks);
        const safeOutcome = passed ? "Pass" : "Fail";

        const text = [
          `Hello ${studentName},`,
          "",
          "Your examination results have been published.",
          "",
          `Examination: ${examTitle}`,
          `Subject: ${subjectName}`,
          `Marks obtained: ${marks} / ${totalMarks}`,
          `Passing marks: ${passingMarks}`,
          `Result: ${safeOutcome}`,
          "",
          "Please sign in to your Student Portal and open Exams & Results to review your published results.",
          "",
          "Regards,",
          "School Administration",
        ].join("\n");

        const html = `
          <!DOCTYPE html>
          <html lang="en">
            <head>
              <meta charset="UTF-8" />
              <meta name="viewport" content="width=device-width, initial-scale=1.0" />
              <title>Examination Results</title>
            </head>
            <body style="margin:0;padding:24px;background:#f4f6fb;font-family:Arial,sans-serif;color:#172033;">
              <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
                <div style="padding:24px;background:#172554;color:#ffffff;">
                  <h1 style="margin:0;font-size:22px;">Examination Results Published</h1>
                  <p style="margin:8px 0 0;color:#dbeafe;font-size:14px;">
                    School Management System
                  </p>
                </div>

                <div style="padding:24px;">
                  <p>Hello ${safeName},</p>

                  <p>
                    Your examination results are now available in the Student Portal.
                  </p>

                  <div style="margin:22px 0;padding:18px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;">
                    <p style="margin:0 0 8px;color:#64748b;font-size:12px;">
                      EXAMINATION
                    </p>

                    <h2 style="margin:0 0 8px;font-size:18px;">
                      ${safeTitle}
                    </h2>

                    <p style="margin:0;color:#64748b;font-size:14px;">
                      Subject: ${safeSubject}
                    </p>

                    <div style="margin-top:20px;padding-top:16px;border-top:1px solid #e2e8f0;">
                      <p style="margin:0 0 6px;color:#64748b;font-size:12px;">
                        MARKS OBTAINED
                      </p>

                      <p style="margin:0;font-size:28px;font-weight:bold;">
                        ${safeMarks} / ${safeTotal}
                      </p>

                      <p style="margin:10px 0 0;font-size:14px;">
                        Passing marks: ${safePassing}
                      </p>

                      <p style="margin:10px 0 0;font-size:14px;font-weight:bold;">
                        Result: ${safeOutcome}
                      </p>
                    </div>
                  </div>

                  <p>
                    Sign in to your Student Portal and open
                    <strong>Exams &amp; Results</strong> to review your results.
                  </p>

                  <p style="margin-top:28px;font-size:13px;color:#64748b;">
                    Regards,<br />
                    School Administration
                  </p>
                </div>
              </div>
            </body>
          </html>
        `;

        await sendEmail({
          to: recipient,
          subject: `Results published: ${examTitle}`,
          text,
          html,
        });

        return "sent";
      })
    );

    // Count email outcomes separately so a failed email does not
    // change the already-published examination status.
    for (const outcome of deliveryResults) {
      if (outcome.status === "rejected") {
        emailsFailed += 1;

        console.error(
          "Exam result email delivery failed:",
          outcome.reason?.message || outcome.reason
        );
      } else if (outcome.value === "sent") {
        emailsSent += 1;
      } else {
        emailsSkipped += 1;
      }
    }

    let message = "Examination results published successfully.";

    if (emailsFailed > 0) {
      message +=
        ` Emails sent: ${emailsSent}; failed: ${emailsFailed}.` +
        " Check the SMTP configuration and server logs for failed deliveries.";
    } else if (emailsSkipped > 0) {
      message +=
        ` Emails sent: ${emailsSent}; skipped: ${emailsSkipped} because a student email address was unavailable.`;
    } else {
      message += ` Notification emails sent to ${emailsSent} student(s).`;
    }

    return res.status(200).json({
      success: true,
      message,
      exam: {
        id: exam._id,
        title: exam.title,
        status: exam.status,
        resultsPublished: exam.resultsPublished,
      },
      emailNotifications: {
        sent: emailsSent,
        failed: emailsFailed,
        skipped: emailsSkipped,
      },
    });
  } catch (error) {
    console.error("Publish exam results error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to publish examination results",
    });
  }
};

// Students can view only their own published results
const getMyExamResults = async (req, res) => {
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

    const results = await ExamResult.find({
      studentId: student._id,
    })
      .populate({
        path: "examId",
        match: { resultsPublished: true },
        select:
          "title examType examDate totalMarks passingMarks academicYear subjectId",
        populate: {
          path: "subjectId",
          select: "name code",
        },
      })
      .sort({ createdAt: -1 });

    const publishedResults = results.filter(
      (result) => result.examId
    );

    return res.status(200).json({
      success: true,
      count: publishedResults.length,
      results: publishedResults,
    });
  } catch (error) {
    console.error("Get student results error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your examination results",
    });
  }
};

module.exports = {
  createExam,
  getExams,
  getExamById,
  recordExamResults,
  getExamResults,
  publishExamResults,
  getMyExamResults,
};