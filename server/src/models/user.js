const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    loginId: { type: String, trim: true, uppercase: true, unique: true, sparse: true },

    password: {
      type: String,
      required: true,
      minlength: 8,
      maxlength: 128,
    },

    staffProfile: {
      phone: { type: String, trim: true, default: "" },
      gender: { type: String, enum: ["male", "female", "other", ""], default: "" },
      dateOfBirth: { type: Date, default: null },
      address: { type: String, trim: true, default: "" },
      designation: { type: String, trim: true, default: "" },
      department: { type: String, trim: true, default: "" },
      joiningDate: { type: Date, default: null },
      employmentType: { type: String, enum: ["full_time", "part_time", "contract", "temporary", ""], default: "" },
      qualification: { type: String, trim: true, default: "" },
      experienceYears: { type: Number, min: 0, default: 0 },
      emergencyContact: { type: String, trim: true, default: "" },
      employeeId: { type: String, trim: true, default: "" },
    },
    role: {
      type: String,
      enum: [
        "admin",
        "principal",
        "teacher",
        "student",
        "parent",
        "hr",
        "clerk",
      ],
      default: "student",
    },

    isActive: {
      type: Boolean,
      default: true,
    },
    failedLoginAttempts: { type: Number, default: 0, select: false },
    lockUntil: { type: Date, default: null, select: false },
    accountActivationToken: { type: String, default: undefined, select: false },
    accountActivationExpires: { type: Date, default: undefined, select: false },
    activationPending: { type: Boolean, default: false, index: true },
    passwordResetToken: {
      type: String,
      default: undefined,
      select: false,
    },

    passwordResetExpires: {
      type: Date,
      default: undefined,
      select: false,
    },
    loginOtpHash: { type: String, default: undefined, select: false },
    loginOtpExpires: { type: Date, default: undefined, select: false },
    loginOtpAttempts: { type: Number, default: 0, select: false },
    deletedAt: { type: Date, default: null, index: true },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model("User", userSchema);