const mongoose = require("mongoose");

const subjectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    code: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
    },

    description: {
      type: String,
      trim: true,
      default: "",
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
    },

    // References a section embedded inside the Class document.
    sectionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },

    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    academicYear: {
      type: String,
      required: true,
    },

    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate subject codes in the same section and year.
subjectSchema.index(
  {
    classId: 1,
    sectionId: 1,
    code: 1,
    academicYear: 1,
  },
  {
    unique: true,
  }
);

module.exports = mongoose.model("Subject", subjectSchema);