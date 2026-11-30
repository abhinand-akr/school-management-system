
const mongoose = require("mongoose");

const leaveSchema = new mongoose.Schema(
  {
    // User who submitted the leave request
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },

    // Category of leave
    leaveType: {
      type: String,
      enum: [
        "casual",
        "sick",
        "annual",
        "unpaid",
        "emergency",
        "other",
      ],
      required: true,
    },

    // First and last day of leave
    startDate: {
      type: Date,
      required: true,
    },

    endDate: {
      type: Date,
      required: true,
      validate: {
        validator(value) {
          return !this.startDate || value >= this.startDate;
        },
        message: "End date must be on or after the start date.",
      },
    },

    // Reason provided by the applicant
    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    // Approval workflow
    status: {
      type: String,
      enum: ["pending", "approved", "rejected"],
      default: "pending",
      index: true,
    },

    // Administrator, principal, or HR reviewer
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    reviewNote: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: "",
    },

    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

leaveSchema.index({ user: 1, startDate: 1, endDate: 1 });

module.exports = mongoose.model("Leave", leaveSchema);
