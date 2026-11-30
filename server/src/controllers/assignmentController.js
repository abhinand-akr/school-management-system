const mongoose = require("mongoose");
const Assignment = require("../models/assignment");
const Student = require("../models/student");
const Class = require("../models/class");
const Subject = require("../models/subject");

const createAssignment = async (req, res) => {
  try {
    const {
      title,
      description,
      classId,
      sectionId,
      subjectId,
      dueDate,
      totalMarks = 100,
      status = "published",
    } = req.body;

    if (
      !title?.trim() ||
      !description?.trim() ||
      !classId ||
      !sectionId ||
      !subjectId ||
      !dueDate
    ) {
      return res.status(400).json({
        success: false,
        message: "Title, description, class, section, subject and due date are required",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(classId) ||
      !mongoose.Types.ObjectId.isValid(sectionId) ||
      !mongoose.Types.ObjectId.isValid(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more IDs are invalid",
      });
    }

    if (!["draft", "published"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment status",
      });
    }

    const parsedDueDate = new Date(dueDate);

    if (Number.isNaN(parsedDueDate.getTime())) {
      return res.status(400).json({
        success: false,
        message: "A valid due date is required",
      });
    }

    if (
      typeof totalMarks !== "number" ||
      !Number.isFinite(totalMarks) ||
      totalMarks < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Total marks must be a non-negative number",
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
        message: "Subject does not belong to the selected class and section",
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

    const assignment = await Assignment.create({
      title: title.trim(),
      description: description.trim(),
      classId,
      sectionId,
      subjectId,
      createdBy: req.user.userId,
      dueDate: parsedDueDate,
      totalMarks,
      status,
    });

    const populatedAssignment = await Assignment.findById(assignment._id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("createdBy", "name email");

    return res.status(201).json({
      success: true,
      message: "Assignment created successfully",
      assignment: {
        ...populatedAssignment.toObject(),
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create assignment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create assignment",
    });
  }
};

const getAssignments = async (req, res) => {
  try {
    let filter = {};

    if (req.user.role === "student") {
      const student = await Student.findOne({
        user: req.user.userId,
        status: "active",
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: "Student profile not found",
        });
      }

      if (!student.classId || !student.sectionId) {
        return res.status(400).json({
          success: false,
          message: "Student has not been assigned to a class and section",
        });
      }

      filter = {
        classId: student.classId,
        sectionId: student.sectionId,
        status: "published",
      };
    } else if (req.user.role === "teacher") {
      const subjects = await Subject.find({
        teacherId: req.user.userId,
        status: "active",
      }).select("_id");

      filter = {
        subjectId: { $in: subjects.map((subject) => subject._id) },
        status: { $ne: "archived" },
      };
    }

    const assignments = await Assignment.find(filter)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("createdBy", "name")
      .sort({ dueDate: 1 });

    return res.status(200).json({
      success: true,
      count: assignments.length,
      assignments,
    });
  } catch (error) {
    console.error("Get assignments error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch assignments",
    });
  }
};

const getAssignmentById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid assignment ID",
      });
    }

    const assignment = await Assignment.findById(req.params.id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code teacherId")
      .populate("createdBy", "name email");

    if (!assignment) {
      return res.status(404).json({
        success: false,
        message: "Assignment not found",
      });
    }

    if (req.user.role === "student") {
      const student = await Student.findOne({
        user: req.user.userId,
        status: "active",
      });

      const hasAccess =
        student &&
        student.classId &&
        student.sectionId &&
        assignment.status === "published" &&
        assignment.classId._id.toString() === student.classId.toString() &&
        assignment.sectionId.toString() === student.sectionId.toString();

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: "You cannot access this assignment",
        });
      }
    }

    if (
      req.user.role === "teacher" &&
      assignment.subjectId.teacherId.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this assignment's subject",
      });
    }

    const section = await Class.findById(assignment.classId._id);
    const sectionName = section?.sections.id(assignment.sectionId)?.name;

    return res.status(200).json({
      success: true,
      assignment: {
        ...assignment.toObject(),
        sectionName: sectionName || null,
      },
    });
  } catch (error) {
    console.error("Get assignment error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch assignment",
    });
  }
};

module.exports = {
  createAssignment,
  getAssignments,
  getAssignmentById,
};