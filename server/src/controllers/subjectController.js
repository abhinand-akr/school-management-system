const mongoose = require("mongoose");
const Subject = require("../models/subject");
const Class = require("../models/class");
const User = require("../models/user");

const createSubject = async (req, res) => {
  try {
    const {
      name,
      code,
      description,
      classId,
      sectionId,
      teacherId,
    } = req.body;

    if (!name?.trim() || !code?.trim() || !classId ||
        !sectionId || !teacherId) {
      return res.status(400).json({
        success: false,
        message:
          "Name, code, classId, sectionId and teacherId are required",
      });
    }

    if (
      !mongoose.Types.ObjectId.isValid(classId) ||
      !mongoose.Types.ObjectId.isValid(sectionId) ||
      !mongoose.Types.ObjectId.isValid(teacherId)
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more supplied IDs are invalid",
      });
    }

    const classRecord = await Class.findById(classId);

    if (!classRecord) {
      return res.status(404).json({
        success: false,
        message: "Class not found",
      });
    }

    if (classRecord.status !== "active") {
      return res.status(400).json({
        success: false,
        message: "Cannot assign a subject to an inactive class",
      });
    }

    const section = classRecord.sections.id(sectionId);

    if (!section) {
      return res.status(400).json({
        success: false,
        message: "Section does not belong to this class",
      });
    }

    const teacher = await User.findById(teacherId);

    if (!teacher || teacher.role !== "teacher" || !teacher.isActive) {
      return res.status(400).json({
        success: false,
        message: "An active teacher account is required",
      });
    }

    const normalizedCode = code.trim().toUpperCase();

    const existingSubject = await Subject.findOne({
      classId,
      sectionId,
      code: normalizedCode,
      academicYear: classRecord.academicYear,
    });

    if (existingSubject) {
      return res.status(409).json({
        success: false,
        message: "This subject already exists in this section",
      });
    }

    const subject = await Subject.create({
      name: name.trim(),
      code: normalizedCode,
      description,
      classId: classRecord._id,
      sectionId: section._id,
      teacherId: teacher._id,
      academicYear: classRecord.academicYear,
    });

    const populatedSubject = await Subject.findById(subject._id)
      .populate("classId", "name academicYear")
      .populate("teacherId", "name email");

    return res.status(201).json({
      success: true,
      message: "Subject created successfully",
      subject: {
        ...populatedSubject.toObject(),
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create subject error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This subject already exists in this section",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create subject",
    });
  }
};

const getSubjects = async (req, res) => {
  try {
    const filter = {};

    // Teachers can view the complete subject catalogue to filter the school timetable.

    const subjects = await Subject.find(filter)
      .populate("classId", "name academicYear")
      .populate("teacherId", "name email")
      .sort({ name: 1 });

    res.status(200).json({
      success: true,
      count: subjects.length,
      subjects,
    });
  } catch (error) {
    console.error("Get subjects error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch subjects",
    });
  }
};

const getSubjectById = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subject ID",
      });
    }

    const subject = await Subject.findById(req.params.id)
      .populate("classId", "name academicYear")
      .populate("teacherId", "name email");

    if (!subject) {
      return res.status(404).json({
        success: false,
        message: "Subject not found",
      });
    }

    if (
      req.user.role === "teacher" &&
      subject.teacherId._id.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this subject",
      });
    }

    const section = subject.classId.sections?.id(subject.sectionId);

    res.status(200).json({
      success: true,
      subject: {
        ...subject.toObject(),
        sectionName: section?.name || null,
      },
    });
  } catch (error) {
    console.error("Get subject error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch subject",
    });
  }
};

const updateSubject = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid subject ID" });
    }

    const subject = await Subject.findById(req.params.id);
    if (!subject || subject.status === "inactive") {
      return res.status(404).json({ success: false, message: "Active subject not found" });
    }

    const { name, code, description, classId, sectionId, teacherId, status } = req.body || {};
    const nextClassId = classId || subject.classId;
    const nextSectionId = sectionId || subject.sectionId;
    const nextTeacherId = teacherId || subject.teacherId;

    if (!mongoose.Types.ObjectId.isValid(nextClassId) ||
        !mongoose.Types.ObjectId.isValid(nextSectionId) ||
        !mongoose.Types.ObjectId.isValid(nextTeacherId)) {
      return res.status(400).json({ success: false, message: "Class, section and teacher IDs must be valid" });
    }

    const classRecord = await Class.findById(nextClassId);
    if (!classRecord || classRecord.status !== "active") {
      return res.status(400).json({ success: false, message: "An active class is required" });
    }
    const section = classRecord.sections.id(nextSectionId);
    if (!section) {
      return res.status(400).json({ success: false, message: "Section does not belong to the selected class" });
    }

    const teacher = await User.findById(nextTeacherId);
    if (!teacher || teacher.role !== "teacher" || !teacher.isActive) {
      return res.status(400).json({ success: false, message: "An active teacher account is required" });
    }

    const normalizedCode = code === undefined ? subject.code : String(code).trim().toUpperCase();
    const normalizedName = name === undefined ? subject.name : String(name).trim();
    if (!normalizedName || !normalizedCode) {
      return res.status(400).json({ success: false, message: "Subject name and code are required" });
    }

    const duplicate = await Subject.findOne({
      _id: { $ne: subject._id },
      classId: classRecord._id,
      sectionId: section._id,
      code: normalizedCode,
      academicYear: classRecord.academicYear,
      status: "active",
    });
    if (duplicate) {
      return res.status(409).json({ success: false, message: "This subject already exists in this section" });
    }

    subject.name = normalizedName;
    subject.code = normalizedCode;
    if (description !== undefined) subject.description = description;
    subject.classId = classRecord._id;
    subject.sectionId = section._id;
    subject.teacherId = teacher._id;
    subject.academicYear = classRecord.academicYear;
    if (status !== undefined) {
      if (!["active", "inactive"].includes(status)) {
        return res.status(400).json({ success: false, message: "Invalid subject status" });
      }
      subject.status = status;
    }

    await subject.save();
    const updatedSubject = await Subject.findById(subject._id)
      .populate("classId", "name academicYear")
      .populate("teacherId", "name email");

    return res.json({
      success: true,
      message: "Subject updated successfully",
      subject: { ...updatedSubject.toObject(), sectionName: section.name },
    });
  } catch (error) {
    console.error("Update subject error:", error);
    return res.status(error.code === 11000 ? 409 : 400).json({
      success: false,
      message: error.code === 11000 ? "This subject already exists in this section" : (error.message || "Failed to update subject"),
    });
  }
};

// Archive instead of permanently deleting so historical academic records remain intact.
const deleteSubject = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid subject ID" });
    }
    const subject = await Subject.findById(req.params.id);
    if (!subject) {
      return res.status(404).json({ success: false, message: "Subject not found" });
    }
    if (subject.status === "inactive") {
      return res.status(200).json({ success: true, message: "Subject is already archived" });
    }
    subject.status = "inactive";
    await subject.save();
    return res.json({ success: true, message: "Subject archived successfully" });
  } catch (error) {
    console.error("Delete subject error:", error);
    return res.status(500).json({ success: false, message: "Failed to archive subject" });
  }
};

module.exports = {
  createSubject,
  updateSubject,
  deleteSubject,
  getSubjects,
  getSubjectById,
};