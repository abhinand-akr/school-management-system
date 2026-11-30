const Class = require("../models/class");

// CREATE CLASS - Allows duplicate class names
const createClass = async (req, res) => {
  try {
    const { name, academicYear, sections } = req.body;

    if (!name || !academicYear) {
      return res.status(400).json({
        success: false,
        message: "Class name and academic year are required",
      });
    }

    const newClass = await Class.create({
      name: name.trim(),
      academicYear: academicYear.trim(),
      sections: sections || [],
    });

    return res.status(201).json({
      success: true,
      message: "Class created successfully",
      class: newClass,
    });

  } catch (error) {
    console.error("Create class error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while creating class",
    });
  }
};

// GET ALL CLASSES
const getClasses = async (req, res) => {
  try {
    const classes = await Class.find()
      .populate("sections.classTeacher", "name email")
      .sort({ name: 1 });

    return res.status(200).json({
      success: true,
      count: classes.length,
      classes,
    });

  } catch (error) {
    console.error("Get classes error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching classes",
    });
  }
};

// GET CLASS BY ID
const getClassById = async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate("sections.classTeacher", "name email");

    if (!classData) {
      return res.status(404).json({
        success: false,
        message: "Class not found",
      });
    }

    return res.status(200).json({
      success: true,
      class: classData,
    });

  } catch (error) {
    console.error("Get class error:", error);

    return res.status(500).json({
      success: false,
      message: "Server error while fetching class",
    });
  }
};

// UPDATE CLASS
const updateClass = async (req, res) => {
  try {
    const { name, academicYear, sections, status } = req.body || {};

    if (status !== undefined && req.user?.role === "clerk") {
      return res.status(403).json({
        success: false,
        message: "Only Admin or Principal can change class status.",
      });
    }

    const record = await Class.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Class not found.",
      });
    }

    if (name !== undefined) record.name = String(name).trim();
    if (academicYear !== undefined) {
      record.academicYear = String(academicYear).trim();
    }
    if (sections !== undefined) record.sections = sections;
    if (status !== undefined) record.status = status;

    await record.save();

    return res.json({
      success: true,
      message: "Class updated successfully.",
      class: record,
    });

  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message || "Unable to update class.",
    });
  }
};

// ARCHIVE CLASS
const deleteClass = async (req, res) => {
  try {
    const record = await Class.findById(req.params.id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Class not found.",
      });
    }

    record.status = "inactive";
    await record.save();

    return res.json({
      success: true,
      message: "Class archived successfully.",
    });

  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Unable to archive class.",
    });
  }
};

module.exports = {
  createClass,
  updateClass,
  deleteClass,
  getClasses,
  getClassById,
};