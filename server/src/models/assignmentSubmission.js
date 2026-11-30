const mongoose = require("mongoose");

const assignmentSubmissionSchema = new mongoose.Schema(
  {
    assignmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assignment",
      required: true,
    },

    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
    },

    answerText: {
      type: String,
      required: false,
      trim: true,
      maxlength: 10000,
      default: "",
    },

    fileName: { type: String, trim: true, maxlength: 255, default: "" },
    fileMimeType: { type: String, trim: true, maxlength: 120, default: "" },
    fileData: { type: String, select: false, default: undefined },

    submittedAt: {
      type: Date,
      default: Date.now,
    },

    isLate: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ["submitted", "graded"],
      default: "submitted",
    },

    marksAwarded: {
      type: Number,
      min: 0,
    },

    feedback: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: "",
    },

    gradedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },

    gradedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// One submission record per student per assignment.
assignmentSubmissionSchema.index(
  { assignmentId: 1, studentId: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  "AssignmentSubmission",
  assignmentSubmissionSchema
);