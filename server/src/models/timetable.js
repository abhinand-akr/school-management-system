const mongoose = require("mongoose");

const timetableSchema = new mongoose.Schema(
  {
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
      index: true,
    },

    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    subjectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Subject",
      required: true,
    },

    // Timetable entries are class/section based; teacher assignment is not required.
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },

    academicYear: {
      type: String,
      required: true,
      trim: true,
    },

    dayOfWeek: {
      type: String,
      enum: [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ],
      required: true,
    },

    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
    },

    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):[0-5]\d$/,
      validate: {
        validator(value) {
          return !this.startTime || value > this.startTime;
        },
        message: "End time must be later than start time",
      },
    },

    room: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: ["scheduled", "cancelled"],
      default: "scheduled",
    },
  },
  {
    timestamps: true,
  }
);

// Optimize weekly timetable queries.
timetableSchema.index({
  classId: 1,
  sectionId: 1,
  academicYear: 1,
  dayOfWeek: 1,
  startTime: 1,
});

timetableSchema.index({
  teacherId: 1,
  academicYear: 1,
  dayOfWeek: 1,
  startTime: 1,
});

module.exports = mongoose.model("Timetable", timetableSchema);