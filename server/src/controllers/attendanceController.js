const mongoose = require("mongoose");
const Attendance = require("../models/attendance");
const Student = require("../models/student");
const Class = require("../models/class");
const Subject = require("../models/subject");

const normalizeDate = (value) => {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return null;
  }

  return new Date(
    Date.UTC(
      parsed.getUTCFullYear(),
      parsed.getUTCMonth(),
      parsed.getUTCDate()
    )
  );
};

const markAttendance = async (req, res) => {
  try {
    const { classId, sectionId, subjectId, date, records } = req.body;

    if (!classId || !sectionId || !date ||
        !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({
        success: false,
        message:
          "classId, sectionId, date and a non-empty records array are required",
      });
    }

    const ids = [classId, sectionId, ...(subjectId ? [subjectId] : [])];

    if (
      !ids.every((id) => mongoose.Types.ObjectId.isValid(id)) ||
      records.some(
        (record) =>
          !record.studentId ||
          !mongoose.Types.ObjectId.isValid(record.studentId)
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more IDs are invalid",
      });
    }

    const validStatuses = ["present", "absent", "late", "excused", "half_day"];

    if (records.some((record) => !validStatuses.includes(record.status))) {
      return res.status(400).json({
        success: false,
        message: "Each record must have a valid attendance status",
      });
    }

    const studentIds = records.map((record) => record.studentId);

    if (new Set(studentIds).size !== studentIds.length) {
      return res.status(400).json({
        success: false,
        message: "A student cannot appear more than once in the same request",
      });
    }

    const attendanceDate = normalizeDate(date);

    if (!attendanceDate) {
      return res.status(400).json({
        success: false,
        message: "A valid attendance date is required",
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

    if (subjectId) {
      const subject = await Subject.findById(subjectId);
      if (!subject || subject.status !== "active" || subject.classId.toString() !== classId || subject.sectionId.toString() !== sectionId) return res.status(400).json({ success: false, message: "Subject does not belong to this class and section" });
    }

    if (req.user.role === "teacher" && String(section.classTeacher || "") !== String(req.user.userId)) {
      return res.status(403).json({ success: false, message: "Only the assigned class teacher can mark attendance for this class and section." });
    }

    const students = await Student.find({
      _id: { $in: studentIds },
      classId,
      sectionId,
      status: "active",
    }).select("_id");

    if (students.length !== studentIds.length) {
      return res.status(400).json({
        success: false,
        message:
          "Every student must have an active profile in the selected class and section",
      });
    }

    const operations = records.map((record) => ({
      updateOne: {
        filter: { studentId: record.studentId, ...(subjectId ? { subjectId } : { subjectId: { $exists: false } }), date: attendanceDate },
        update: {
          $set: { studentId: record.studentId, classId, sectionId, ...(subjectId ? { subjectId } : {}), date: attendanceDate, status: record.status, remarks: record.remarks?.trim() || "", markedBy: req.user.userId },
          ...(!subjectId ? { $unset: { subjectId: "" } } : {}),
        },
        upsert: true,
      },
    }));

    await Attendance.bulkWrite(operations);

    const savedRecords = await Attendance.find({
      studentId: { $in: studentIds },
      ...(subjectId ? { subjectId } : { subjectId: { $exists: false } }),
      date: attendanceDate,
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
      message: "Attendance saved successfully",
      count: savedRecords.length,
      records: savedRecords,
    });
  } catch (error) {
    console.error("Mark attendance error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "A concurrent attendance update occurred. Retrieve the records and retry if needed.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to save attendance",
    });
  }
};

const getAttendance = async (req, res) => {
  try {
    const { classId, sectionId, subjectId, date } = req.query;

    if (!classId || !sectionId || !date) {
      return res.status(400).json({ success: false, message: "classId, sectionId and date are required" });
    }

    if (!mongoose.Types.ObjectId.isValid(classId) || !mongoose.Types.ObjectId.isValid(sectionId) || (subjectId && !mongoose.Types.ObjectId.isValid(subjectId))) {
      return res.status(400).json({
        success: false,
        message: "One or more IDs are invalid",
      });
    }

    const attendanceDate = normalizeDate(date);

    if (!attendanceDate) {
      return res.status(400).json({
        success: false,
        message: "A valid attendance date is required",
      });
    }

    const classRecord = await Class.findById(classId);
    const section = classRecord?.sections.id(sectionId);
    if (!classRecord || !section) return res.status(404).json({ success: false, message: "Class section not found." });
    if (subjectId) {
      const subject = await Subject.findById(subjectId);
      if (!subject || subject.classId.toString() !== classId || subject.sectionId.toString() !== sectionId) return res.status(404).json({ success: false, message: "Subject not found for this class and section" });
    }
    if (req.user.role === "teacher" && String(section.classTeacher || "") !== String(req.user.userId)) return res.status(403).json({ success: false, message: "Only the assigned class teacher can view and mark attendance for this class and section." });

    const records = await Attendance.find({ classId, sectionId, ...(subjectId ? { subjectId } : { subjectId: { $exists: false } }), date: attendanceDate })
      .populate({
        path: "studentId",
        select: "admissionNumber className section",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .populate("markedBy", "name email")
      .sort({ createdAt: 1 });

    const summary = {
      present: records.filter((r) => r.status === "present").length,
      absent: records.filter((r) => r.status === "absent").length,
      late: records.filter((r) => r.status === "late").length,
      excused: records.filter((r) => r.status === "excused").length,
      half_day: records.filter((r) => r.status === "half_day").length,
    };

    return res.status(200).json({
      success: true,
      count: records.length,
      summary,
      records,
    });
  } catch (error) {
    console.error("Get attendance error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch attendance",
    });
  }
};

module.exports = {
  markAttendance,
  getAttendance,
};