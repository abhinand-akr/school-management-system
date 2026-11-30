const mongoose = require("mongoose");

const questionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    questionType: {
      type: String,
      enum: [
        "multiple_choice",
        "true_false",
        "short_answer",
        "long_answer",
      ],
      required: true,
    },

    options: [
      {
        text: {
          type: String,
          required: true,
          trim: true,
          maxlength: 1000,
        },
      },
    ],

    // Keep the correct answer separate from student-facing data.
    correctAnswer: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },

    explanation: {
      type: String,
      trim: true,
      default: "",
      maxlength: 5000,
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

    topic: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },

    difficulty: {
      type: String,
      enum: ["easy", "medium", "hard"],
      default: "medium",
    },

    marks: {
      type: Number,
      required: true,
      min: 0.5,
      max: 100,
    },

    tags: [
      {
        type: String,
        trim: true,
        maxlength: 50,
      },
    ],

    academicYear: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: ["draft", "published", "archived"],
      default: "draft",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

questionSchema.index({
  classId: 1,
  sectionId: 1,
  subjectId: 1,
  status: 1,
});

questionSchema.index({
  topic: 1,
  difficulty: 1,
});

module.exports = mongoose.model("Question", questionSchema);