const mongoose = require("mongoose");

const studentSchema = new mongoose.Schema(
    {
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            unique: true,
        },

        admissionNumber: {
            type: String,
            required: true,
            unique: true,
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

        phone: {
            type: String,
            trim: true,
        },

        address: {
            type: String,
            trim: true,
        },

        // Legacy primary-parent reference retained for existing records.
        parent: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        guardians: [{
            user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
            relationship: { type: String, enum: ["father", "mother", "guardian", "grandparent", "other"], default: "guardian" },
            isPrimary: { type: Boolean, default: false },
            canViewFees: { type: Boolean, default: true },
            canViewAcademicRecords: { type: Boolean, default: true },
        }],
        bloodGroup: { type: String, trim: true, default: "" },
        profilePhoto: { type: String, default: "" },
        permanentAddress: { type: String, trim: true, default: "" },
        emergencyContact: { type: String, trim: true, default: "" },
        previousSchool: { type: String, trim: true, default: "" },
        previousClass: { type: String, trim: true, default: "" },
        rollNumber: { type: String, trim: true, default: "" },
        documents: [{ name: String, url: String, uploadedAt: { type: Date, default: Date.now } }],
        promotionHistory: [{
            fromClass: String, fromSection: String, fromAcademicYear: String,
            toClass: String, toSection: String, toAcademicYear: String,
            promotedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
            promotedAt: { type: Date, default: Date.now },
        }],

        className: {
            type: String,
            required: true,
            trim: true,
        },

        section: {
            type: String,
            required: true,
            trim: true,
        },

        academicYear: {
            type: String,
            required: true,
            trim: true,
        },

        admissionDate: {
            type: Date,
            default: Date.now,
        },
        classId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Class",
            index: true,
        },

        sectionId: {
            type: mongoose.Schema.Types.ObjectId,
        },

        status: {
            type: String,
            enum: ["active", "inactive", "graduated", "transferred"],
            default: "active",
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model("Student", studentSchema);