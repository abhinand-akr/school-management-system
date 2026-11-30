const mongoose = require("mongoose");
const crypto = require("crypto");

const certificateSchema = new mongoose.Schema(
  {
    certificateNumber: {
      type: String,
      unique: true,
      required: true,
      index: true,
    },

    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Student",
      required: true,
      index: true,
    },

    certificateType: {
      type: String,
      enum: [
        "achievement",
        "completion",
        "bonafide",
        "conduct",
        "participation",
        "transfer",
        "other",
      ],
      required: true,
    },

    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    description: {
      type: String,
      trim: true,
      maxlength: 2000,
      default: "",
    },

    // Store a snapshot so the issued certificate keeps
    // the student's details at the time of issue.
    studentName: {
      type: String,
      required: true,
      trim: true,
    },

    admissionNumber: {
      type: String,
      trim: true,
      default: "",
    },

    className: {
      type: String,
      trim: true,
      default: "",
    },

    section: {
      type: String,
      trim: true,
      default: "",
    },

    academicYear: {
      type: String,
      trim: true,
      default: "",
    },

    issueDate: {
      type: Date,
      required: true,
      default: Date.now,
    },

    issuedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    status: {
      type: String,
      enum: ["pending", "active", "revoked"],
      default: "active",
      index: true,
    },

    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    revokedAt: {
      type: Date,
      default: null,
    },

    revokedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    revocationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

certificateSchema.pre("validate", function () {
  if (!this.certificateNumber) {
    const timestamp = Date.now().toString(36).toUpperCase();
    const random = crypto.randomBytes(4).toString("hex").toUpperCase();

    this.certificateNumber = `CERT-${timestamp}-${random}`;
  }
});

certificateSchema.index({ student: 1, issueDate: -1 });
certificateSchema.index({ certificateType: 1, status: 1 });

module.exports = mongoose.model("Certificate", certificateSchema);