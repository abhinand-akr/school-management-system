const mongoose = require("mongoose");
const crypto = require("crypto");

const admissionSchema = new mongoose.Schema(
  {
    applicationNumber: {
      type: String,
      unique: true,
      default: () =>
        `ADM-${Date.now()}-${crypto
          .randomBytes(3)
          .toString("hex")
          .toUpperCase()}`,
    },

    studentName: {
      type: String,
      required: true,
      trim: true,
    },

    dateOfBirth: {
      type: Date,
      required: true,
    },

    gender: {
      type: String,
      enum: ["male", "female", "other"],
      required: true,
    },

    guardianName: {
      type: String,
      required: true,
      trim: true,
    },

    guardianEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    guardianPhone: { type: String, required: true, trim: true },
    fatherName: { type: String, trim: true, default: "" },
    motherName: { type: String, trim: true, default: "" },
    alternateGuardianPhone: { type: String, trim: true, default: "" },
    guardianOccupation: { type: String, trim: true, default: "" },
    emergencyContact: { type: String, trim: true, default: "" },
    bloodGroup: { type: String, trim: true, default: "" },

    address: {
      type: String,
      required: true,
      trim: true,
    },

    applyingForClass: {
      type: String,
      required: true,
      trim: true,
    },

    academicYear: {
      type: String,
      required: true,
    },

    previousSchool: {
      type: String,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "submitted",
        "under_review",
        "approved",
        "rejected",
        "enrolled",
      ],
      default: "submitted",
    },

    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewNotes: {
      type: String,
      default: "",
      trim: true,
    },

    enrolledStudent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

admissionSchema.index({
  status: 1,
  academicYear: 1,
});

module.exports = mongoose.model("Admission", admissionSchema);