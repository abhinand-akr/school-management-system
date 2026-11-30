const mongoose = require("mongoose");

const Question = require("../models/question");
const Class = require("../models/class");
const Subject = require("../models/subject");
const Student = require("../models/student");

const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

const canManageQuestion = async (question, user) => {
  if (["admin", "principal"].includes(user.role)) {
    return true;
  }

  if (user.role !== "teacher") {
    return false;
  }

  const subject = await Subject.findById(question.subjectId);

  return (
    subject &&
    subject.teacherId.toString() === user.userId
  );
};

// Remove answer keys from student-facing responses.
const hideAnswerKey = (question) => {
  const result = question.toObject();

  delete result.correctAnswer;
  delete result.explanation;

  return result;
};

// Create a question in the question bank.
const createQuestion = async (req, res) => {
  try {
    const {
      questionText,
      questionType,
      options = [],
      correctAnswer,
      explanation = "",
      classId,
      sectionId,
      subjectId,
      topic,
      difficulty = "medium",
      marks,
      tags = [],
    } = req.body;

    if (
      !questionText?.trim() ||
      !questionType ||
      !correctAnswer?.trim() ||
      !classId ||
      !sectionId ||
      !subjectId ||
      !topic?.trim() ||
      marks === undefined
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Question, type, correct answer, class, section, subject, topic and marks are required",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid class, section or subject ID",
      });
    }

    const validTypes = [
      "multiple_choice",
      "true_false",
      "short_answer",
      "long_answer",
    ];

    if (!validTypes.includes(questionType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question type",
      });
    }

    const validDifficulties = ["easy", "medium", "hard"];

    if (!validDifficulties.includes(difficulty)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question difficulty",
      });
    }

    if (
      typeof marks !== "number" ||
      !Number.isFinite(marks) ||
      marks < 0.5 ||
      marks > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Marks must be between 0.5 and 100",
      });
    }

    if (
      typeof explanation !== "string" ||
      explanation.length > 5000
    ) {
      return res.status(400).json({
        success: false,
        message: "Explanation must be text under 5000 characters",
      });
    }

    if (
      !Array.isArray(options) ||
      options.some(
        (option) =>
          !option ||
          typeof option.text !== "string" ||
          !option.text.trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Options must contain valid text values",
      });
    }

    if (
      questionType === "multiple_choice" &&
      options.length < 2
    ) {
      return res.status(400).json({
        success: false,
        message: "Multiple-choice questions need at least two options",
      });
    }

    const normalizedAnswer = correctAnswer.trim();

    if (questionType === "multiple_choice") {
      const answerMatchesOption = options.some(
        (option) =>
          option.text.trim().toLowerCase() ===
          normalizedAnswer.toLowerCase()
      );

      if (!answerMatchesOption) {
        return res.status(400).json({
          success: false,
          message: "The correct answer must match one of the options",
        });
      }
    }

    if (
      questionType === "true_false" &&
      !["true", "false"].includes(normalizedAnswer.toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: 'True/false answers must be "true" or "false"',
      });
    }

    if (
      !Array.isArray(tags) ||
      tags.some(
        (tag) =>
          typeof tag !== "string" ||
          tag.length > 50
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Tags must be an array of text values",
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
        message: "Section does not belong to the selected class",
      });
    }

    const subject = await Subject.findById(subjectId);

    if (
      !subject ||
      subject.status !== "active" ||
      subject.classId.toString() !== classId ||
      subject.sectionId.toString() !== sectionId ||
      subject.academicYear !== classRecord.academicYear
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Subject does not match the selected class, section and academic year",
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

    const question = await Question.create({
      questionText: questionText.trim(),
      questionType,
      options:
        questionType === "multiple_choice"
          ? options.map((option) => ({
              text: option.text.trim(),
            }))
          : [],
      correctAnswer:
        questionType === "true_false"
          ? normalizedAnswer.toLowerCase()
          : normalizedAnswer,
      explanation: explanation.trim(),
      classId: classRecord._id,
      sectionId: section._id,
      subjectId: subject._id,
      topic: topic.trim(),
      difficulty,
      marks,
      tags: tags.map((tag) => tag.trim()).filter(Boolean),
      academicYear: classRecord.academicYear,
      status: "draft",
      createdBy: req.user.userId,
    });

    const populatedQuestion = await Question.findById(question._id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("createdBy", "name email");

    return res.status(201).json({
      success: true,
      message: "Question created as a draft",
      question: {
        ...populatedQuestion.toObject(),
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create question error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create question",
    });
  }
};

// List questions according to the authenticated user's role.
const getQuestions = async (req, res) => {
  try {
    const filter = {
      status: { $ne: "archived" },
    };

    if (req.user.role === "student") {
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

      if (!student.classId || !student.sectionId) {
        return res.status(400).json({
          success: false,
          message: "Student has not been assigned to a class and section",
        });
      }

      filter.classId = student.classId;
      filter.sectionId = student.sectionId;
      filter.status = "published";
    } else if (req.user.role === "teacher") {
      const subjects = await Subject.find({
        teacherId: req.user.userId,
        status: "active",
      }).select("_id");

      filter.subjectId = {
        $in: subjects.map((subject) => subject._id),
      };
    }

    // Apply optional filters without overriding a student's access scope.
    if (req.query.subjectId) {
      if (!isValidId(req.query.subjectId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid subject ID",
        });
      }

      if (
        req.user.role === "teacher" &&
        !filter.subjectId.$in.some(
          (id) => id.toString() === req.query.subjectId
        )
      ) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this subject",
        });
      }

      if (req.user.role !== "student") {
        filter.subjectId = req.query.subjectId;
      } else {
        filter.subjectId = req.query.subjectId;
      }
    }

    if (req.query.topic) {
      filter.topic = req.query.topic;
    }

    if (req.query.difficulty) {
      if (!["easy", "medium", "hard"].includes(req.query.difficulty)) {
        return res.status(400).json({
          success: false,
          message: "Invalid difficulty",
        });
      }

      filter.difficulty = req.query.difficulty;
    }

    const questions = await Question.find(filter)
      .select(
        req.user.role === "student"
          ? "-correctAnswer -explanation"
          : ""
      )
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: questions.length,
      questions,
    });
  } catch (error) {
    console.error("Get questions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch questions",
    });
  }
};

// Retrieve one question.
const getQuestionById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID",
      });
    }

    const question = await Question.findById(req.params.id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code");

    if (!question || question.status === "archived") {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    if (req.user.role === "student") {
      const student = await Student.findOne({
        user: req.user.userId,
        status: "active",
      });

      const allowed =
        student &&
        student.classId &&
        student.sectionId &&
        question.status === "published" &&
        question.classId._id.toString() ===
          student.classId.toString() &&
        question.sectionId.toString() ===
          student.sectionId.toString();

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this question",
        });
      }

      return res.status(200).json({
        success: true,
        question: hideAnswerKey(question),
      });
    }

    if (req.user.role === "teacher") {
      const allowed = await canManageQuestion(question, req.user);

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: "You are not assigned to this subject",
        });
      }
    }

    return res.status(200).json({
      success: true,
      question,
    });
  } catch (error) {
    console.error("Get question error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch question",
    });
  }
};

// Publish, return to draft, or archive a question.
const updateQuestionStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["draft", "published", "archived"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question status",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid question ID",
      });
    }

    const question = await Question.findById(req.params.id);

    if (!question) {
      return res.status(404).json({
        success: false,
        message: "Question not found",
      });
    }

    const allowed = await canManageQuestion(question, req.user);

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You cannot update this question",
      });
    }

    question.status = status;
    await question.save();

    return res.status(200).json({
      success: true,
      message: `Question status changed to ${status}`,
      question: {
        id: question._id,
        questionText: question.questionText,
        status: question.status,
      },
    });
  } catch (error) {
    console.error("Update question status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update question status",
    });
  }
};

module.exports = {
  createQuestion,
  getQuestions,
  getQuestionById,
  updateQuestionStatus,
};