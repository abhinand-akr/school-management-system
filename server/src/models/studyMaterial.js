const mongoose = require("mongoose");

const studyMaterialSchema = new mongoose.Schema(
  {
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

    resourceType: {
      type: String,
      enum: [
        "pdf",
        "document",
        "image",
        "video",
        "link",
        "other",
      ],
      required: true,
    },

    // URL of the stored resource or external learning link.
    fileUrl: {
      type: String,
      trim: true,
      default: "",
    },

    fileName: {
      type: String,
      trim: true,
      default: "",
      maxlength: 255,
    },

    mimeType: {
      type: String,
      trim: true,
      default: "",
      maxlength: 120,
    },

    fileSizeBytes: {
      type: Number,
      min: 0,
      default: 0,
    },

    fileData: {
      type: String,
      default: "",
      select: false,
    },

    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Class",
      required: true,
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

    academicYear: {
      type: String,
      required: true,
      trim: true,
    },

    tags: [{
      type: String,
      trim: true,
      maxlength: 50,
    }],

    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },

    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

studyMaterialSchema.index({
  classId: 1,
  sectionId: 1,
  subjectId: 1,
  status: 1,
});

studyMaterialSchema.index({
  title: "text",
  description: "text",
  tags: "text",
});

module.exports = mongoose.model(
  "StudyMaterial",
  studyMaterialSchema
);