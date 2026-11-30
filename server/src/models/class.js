const mongoose = require("mongoose");

const classSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    academicYear: {
      type: String,
      required: true,
      trim: true,
    },

    sections: [
      {
        name: {
          type: String,
          required: true,
          trim: true,
        },

        capacity: {
          type: Number,
          default: 40,
          min: 1,
        },

        classTeacher: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "User",
        },
      },
    ],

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

module.exports = mongoose.model("Class", classSchema);