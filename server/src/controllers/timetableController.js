const mongoose = require("mongoose");

const Timetable = require("../models/timetable");
const Class = require("../models/class");
const Subject = require("../models/subject");
const Student = require("../models/student");
const User = require("../models/user");

const validDays = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const MAX_PERIODS_PER_DAY = 5;

const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

// Create a timetable entry
const createTimetableEntry = async (req, res) => {
  try {
    const {
      classId,
      sectionId,
      subjectId,
      dayOfWeek,
      startTime,
      endTime,
      room,
    } = req.body;

    if (
      !classId ||
      !sectionId ||
      !subjectId ||
      !dayOfWeek ||
      !startTime ||
      !endTime
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Class, section, subject, day, start time and end time are required",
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

    if (!validDays.includes(dayOfWeek)) {
      return res.status(400).json({
        success: false,
        message: "Invalid day of the week",
      });
    }

    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

    if (
      !timePattern.test(startTime) ||
      !timePattern.test(endTime) ||
      startTime >= endTime
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Use 24-hour HH:mm format and ensure end time is later than start time",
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
      subject.sectionId.toString() !== sectionId ||
      subject.academicYear !== classRecord.academicYear
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Subject does not match the selected class, section and academic year",
      });
    }


    const normalizedRoom =
      typeof room === "string" ? room.trim() : "";

    const overlapFilter = {
      dayOfWeek,
      academicYear: classRecord.academicYear,
      status: "scheduled",
      startTime: { $lt: endTime },
      endTime: { $gt: startTime },
    };

    // A class section cannot have two overlapping lessons.
    const classConflict = await Timetable.findOne({
      ...overlapFilter,
      classId: classRecord._id,
      sectionId: section._id,
    });

    if (classConflict) {
      return res.status(409).json({
        success: false,
        message:
          "This class section already has a lesson during that time",
      });
    }

    const scheduledPeriodsToday = await Timetable.countDocuments({
      classId: classRecord._id,
      sectionId: section._id,
      academicYear: classRecord.academicYear,
      dayOfWeek,
      status: "scheduled",
    });

    if (scheduledPeriodsToday >= MAX_PERIODS_PER_DAY) {
      return res.status(409).json({
        success: false,
        message: "A class section can have no more than five periods per day.",
      });
    }

    // A room cannot be booked for overlapping lessons.
    if (normalizedRoom) {
      const escapedRoom = normalizedRoom.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const roomConflict = await Timetable.findOne({
        ...overlapFilter,
        room: { $regex: `^${escapedRoom}$`, $options: "i" },
      });

      if (roomConflict) {
        return res.status(409).json({
          success: false,
          message:
            "This room is already booked during that time",
        });
      }
    }

    const entry = await Timetable.create({
      classId: classRecord._id,
      sectionId: section._id,
      subjectId: subject._id,
      academicYear: classRecord.academicYear,
      dayOfWeek,
      startTime,
      endTime,
      room: normalizedRoom,
    });

    const populatedEntry = await Timetable.findById(entry._id)
      .populate("classId", "name academicYear sections")
      .populate("subjectId", "name code");

    return res.status(201).json({
      success: true,
      message: "Timetable entry created successfully",
      timetableEntry: {
        ...populatedEntry.toObject(),
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create timetable entry error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create timetable entry",
    });
  }
};

// Save a complete weekly grid for one class and section. Existing slots are archived as cancelled.
const saveWeeklyTimetable = async (req, res) => {
  try {
    const { classId, sectionId, periods, slots = [] } = req.body || {};
    if (!isValidId(classId) || !isValidId(sectionId) || !Array.isArray(periods) || !periods.length || !Array.isArray(slots)) return res.status(400).json({ success: false, message: "Select a class, section, periods and weekly timetable slots." });
    if (periods.length > MAX_PERIODS_PER_DAY) return res.status(400).json({ success: false, message: "A timetable can contain no more than five periods per day." });
    const classRecord = await Class.findById(classId);
    const section = classRecord?.sections.id(sectionId);
    if (!classRecord || classRecord.status !== "active" || !section) return res.status(400).json({ success: false, message: "The selected class or section is not active." });
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    const sortedPeriods = periods.map((period, index) => ({ ...period, periodNumber: index + 1 })).sort((a,b) => String(a.startTime).localeCompare(String(b.startTime)));
    for (let i = 0; i < sortedPeriods.length; i++) {
      const period = sortedPeriods[i];
      if (!timePattern.test(period.startTime || "") || !timePattern.test(period.endTime || "") || period.startTime >= period.endTime) return res.status(400).json({ success: false, message: `Period ${i + 1} has invalid start or end times.` });
      if (i && sortedPeriods[i - 1].endTime > period.startTime) return res.status(400).json({ success: false, message: "Period timings cannot overlap." });
    }
    const validSlots = [];
    for (const slot of slots) {
      if (!validDays.includes(slot.dayOfWeek) || !Number.isInteger(Number(slot.periodNumber)) || Number(slot.periodNumber) < 1 || Number(slot.periodNumber) > periods.length || !isValidId(slot.subjectId)) return res.status(400).json({ success: false, message: "A timetable cell contains an invalid day, period or subject." });
      const period = periods[Number(slot.periodNumber) - 1];
      const subject = await Subject.findOne({ _id: slot.subjectId, classId, sectionId, academicYear: classRecord.academicYear, status: "active" });
      if (!subject) return res.status(400).json({ success: false, message: "Every selected subject must belong to the chosen class and section." });
      validSlots.push({ classId, sectionId, subjectId: subject._id, academicYear: classRecord.academicYear, dayOfWeek: slot.dayOfWeek, startTime: period.startTime, endTime: period.endTime, room: String(slot.room || "").trim(), status: "scheduled" });
    }
    const duplicateCells = new Set();
    for (const slot of validSlots) { const key = `${slot.dayOfWeek}:${slot.startTime}`; if (duplicateCells.has(key)) return res.status(409).json({ success: false, message: "A class cannot have two subjects in the same period." }); duplicateCells.add(key); }
    await Timetable.updateMany({ classId, sectionId, academicYear: classRecord.academicYear, status: "scheduled" }, { $set: { status: "cancelled" } });
    const created = validSlots.length ? await Timetable.insertMany(validSlots) : [];
    return res.status(200).json({ success: true, message: `Weekly timetable saved with ${created.length} scheduled period(s).`, count: created.length });
  } catch (error) { console.error("Save weekly timetable error:", error); return res.status(500).json({ success: false, message: "Unable to save the weekly timetable." }); }
};

// Retrieve timetable entries appropriate to the user's role
const getTimetable = async (req, res) => {
  try {
    const filter = {
      status: "scheduled",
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
      filter.academicYear = student.academicYear;
    } else {
      // Admin, principal and clerk may filter the school timetable.
      if (req.query.classId) {
        if (!isValidId(req.query.classId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid class ID",
          });
        }

        filter.classId = req.query.classId;
      }

      if (req.query.sectionId) {
        if (!isValidId(req.query.sectionId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid section ID",
          });
        }

        filter.sectionId = req.query.sectionId;
      }

      if (req.query.academicYear) {
        filter.academicYear = req.query.academicYear;
      }
      if (req.query.subjectId) {
        if (!isValidId(req.query.subjectId)) return res.status(400).json({ success: false, message: "Invalid subject ID" });
        filter.subjectId = req.query.subjectId;
      }
    }

    if (req.query.dayOfWeek) {
      if (!validDays.includes(req.query.dayOfWeek)) {
        return res.status(400).json({
          success: false,
          message: "Invalid day of the week",
        });
      }

      filter.dayOfWeek = req.query.dayOfWeek;
    }

    const entries = await Timetable.find(filter)
      .populate("classId", "name academicYear sections")
      .populate("subjectId", "name code");

    // MongoDB's alphabetical sort would put Friday before Monday. Keep the
    // schedule in the normal school-week order, then by lesson start time.
    const dayOrder = new Map(validDays.map((day, index) => [day, index]));
    entries.sort((first, second) => {
      const dayDifference = (dayOrder.get(first.dayOfWeek) ?? 99) -
        (dayOrder.get(second.dayOfWeek) ?? 99);
      return dayDifference || first.startTime.localeCompare(second.startTime);
    });

    return res.status(200).json({
      success: true,
      count: entries.length,
      timetable: entries,
    });
  } catch (error) {
    console.error("Get timetable error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch timetable",
    });
  }
};

// Cancel a timetable entry without deleting its history
const cancelTimetableEntry = async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid timetable entry ID",
      });
    }

    const entry = await Timetable.findById(id);

    if (!entry) {
      return res.status(404).json({
        success: false,
        message: "Timetable entry not found",
      });
    }

    if (entry.status === "cancelled") {
      return res.status(409).json({
        success: false,
        message: "Timetable entry is already cancelled",
      });
    }

    entry.status = "cancelled";
    await entry.save();

    return res.status(200).json({
      success: true,
      message: "Timetable entry cancelled successfully",
      timetableEntry: {
        id: entry._id,
        status: entry.status,
      },
    });
  } catch (error) {
    console.error("Cancel timetable entry error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to cancel timetable entry",
    });
  }
};

module.exports = {
  createTimetableEntry,
  saveWeeklyTimetable,
  getTimetable,
  cancelTimetableEntry,
};