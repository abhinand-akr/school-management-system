const mongoose = require("mongoose");

const StudyMaterial = require("../models/studyMaterial");
const Class = require("../models/class");
const Subject = require("../models/subject");
const Student = require("../models/student");

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_FILE_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-powerpoint",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
  "text/plain",
]);

const isValidId = (id) =>
  mongoose.Types.ObjectId.isValid(id);

// Validate a resource URL.
const isValidResourceUrl = (value) => {
  try {
    const url = new URL(value);

    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
};

// Check whether the user can manage a material.
const canManageMaterial = async (material, user) => {
  if (["admin", "principal"].includes(user.role)) {
    return true;
  }

  if (user.role !== "teacher") {
    return false;
  }

  const subject = await Subject.findById(material.subjectId);

  return (
    subject &&
    subject.teacherId.toString() === user.userId
  );
};

const canViewMaterial = async (material, user) => {
  if (["admin", "principal"].includes(user.role)) {
    return true;
  }

  const classId = material.classId?._id || material.classId;
  const sectionId = material.sectionId;

  if (user.role === "student") {
    if (material.status !== "published") {
      return false;
    }

    const student = await Student.findOne({
      user: user.userId,
      status: "active",
    }).select("classId sectionId");

    return Boolean(
      student &&
        String(student.classId) === String(classId) &&
        String(student.sectionId) === String(sectionId)
    );
  }

  if (user.role === "parent") {
    if (material.status !== "published") {
      return false;
    }

    const linkedChild = await Student.findOne({
      $or: [
        { parent: user.userId },
        { "guardians.user": user.userId },
      ],
      classId,
      sectionId,
      status: "active",
    }).select("_id");

    return Boolean(linkedChild);
  }

  if (user.role === "teacher") {
    const subjectId = material.subjectId?._id || material.subjectId;
    const subject = await Subject.findById(subjectId);

    return Boolean(
      subject && String(subject.teacherId) === String(user.userId)
    );
  }

  return false;
};

// Create a study material.
const createStudyMaterial = async (req, res) => {
  try {
    const {
      title,
      description = "",
      resourceType,
      fileUrl = "",
      fileData = "",
      fileName = "",
      mimeType = "",
      fileSizeBytes = 0,
      classId,
      sectionId,
      subjectId,
      tags = [],
      status = "draft",
    } = req.body;

    const hasUploadedFile =
      typeof fileData === "string" && fileData.length > 0;
    const normalizedFileUrl =
      typeof fileUrl === "string" ? fileUrl.trim() : "";

    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 200 ||
      typeof description !== "string" ||
      description.length > 2000 ||
      !resourceType ||
      (!normalizedFileUrl && !hasUploadedFile) ||
      (normalizedFileUrl && hasUploadedFile) ||
      !classId ||
      !sectionId ||
      !subjectId
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Title, resource type, file URL, class, section and subject are required",
      });
    }

    if (
      !isValidId(classId) ||
      !isValidId(sectionId) ||
      !isValidId(subjectId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid class, section or subject ID",
      });
    }

    const validTypes = [
      "pdf",
      "document",
      "image",
      "video",
      "link",
      "other",
    ];

    if (!validTypes.includes(resourceType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid resource type",
      });
    }

    if (
      normalizedFileUrl &&
      !isValidResourceUrl(normalizedFileUrl)
    ) {
      return res.status(400).json({
        success: false,
        message: "Resource URL must be a valid HTTP or HTTPS URL",
      });
    }

    if (
      typeof description !== "string" ||
      typeof fileName !== "string" ||
      typeof mimeType !== "string" ||
      typeof fileData !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Description and file metadata must be text",
      });
    }

    let uploadedFileSize = fileSizeBytes;
    if (hasUploadedFile) {
      if (
        fileData.length > Math.ceil(MAX_FILE_SIZE_BYTES * 4 / 3) + 100
      ) {
        return res.status(413).json({
          success: false,
          message: "Study material files must be 5 MB or smaller.",
        });
      }

      const match = fileData.match(
        /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/
      );

      if (
        !match ||
        match[1] !== mimeType ||
        !ALLOWED_FILE_TYPES.has(mimeType) ||
        !fileName.trim() ||
        fileName.length > 255 ||
        mimeType.length > 120
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Choose a supported file and provide valid file metadata.",
        });
      }

      uploadedFileSize = Buffer.from(match[2], "base64").length;
      if (uploadedFileSize > MAX_FILE_SIZE_BYTES) {
        return res.status(413).json({
          success: false,
          message: "Study material files must be 5 MB or smaller.",
        });
      }
    } else if (
      !Number.isSafeInteger(fileSizeBytes) ||
      fileSizeBytes < 0
    ) {
      return res.status(400).json({
        success: false,
        message: "File size must be a non-negative integer",
      });
    }

    if (!["draft", "published"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "New study materials can only be saved as drafts or published",
      });
    }

    if (
      !Array.isArray(tags) ||
      tags.some(
        (tag) => typeof tag !== "string" || tag.length > 50
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Tags must be an array of text values",
      });
    }

    const classRecord = await Class.findById(classId);

    if (!classRecord || classRecord.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Active class not found",
      });
    }

    const section = classRecord.sections.id(sectionId);

    if (!section) {
      return res.status(400).json({
        success: false,
        message: "Section does not belong to the selected class",
      });
    }

    const subject = await Subject.findById(subjectId);

    if (
      !subject ||
      subject.status !== "active" ||
      subject.classId.toString() !== classId ||
      subject.sectionId.toString() !== sectionId ||
      subject.academicYear !== classRecord.academicYear
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Subject does not match the selected class, section and academic year",
      });
    }

    if (
      req.user.role === "teacher" &&
      subject.teacherId.toString() !== req.user.userId
    ) {
      return res.status(403).json({
        success: false,
        message: "You are not assigned to this subject",
      });
    }

    const material = await StudyMaterial.create({
      title: title.trim(),
      description: description.trim(),
      resourceType,
      fileUrl: normalizedFileUrl,
      fileName: fileName.trim(),
      mimeType: mimeType.trim(),
      fileSizeBytes: uploadedFileSize,
      ...(hasUploadedFile ? { fileData } : {}),
      classId: classRecord._id,
      sectionId: section._id,
      subjectId: subject._id,
      academicYear: classRecord.academicYear,
      tags: tags.map((tag) => tag.trim()).filter(Boolean),
      status,
      uploadedBy: req.user.userId,
    });

    const populatedMaterial = await StudyMaterial.findById(
      material._id
    )
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("uploadedBy", "name email");

    const materialData = populatedMaterial.toObject();
    delete materialData.fileData;

    return res.status(201).json({
      success: true,
      message:
        status === "published"
          ? "Study material uploaded and published."
          : "Study material saved as a draft.",
      material: {
        ...materialData,
        sectionName: section.name,
      },
    });
  } catch (error) {
    console.error("Create study material error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to create study material",
    });
  }
};

// List materials according to the authenticated user's role.
const getStudyMaterials = async (req, res) => {
  try {
    const filter = {
      status: { $ne: "archived" },
    };

    if (req.user.role === "student") {
      const student = await Student.findOne({
        user: req.user.userId,
        status: "active",
      });

      if (!student) {
        return res.status(404).json({
          success: false,
          message: "Active student profile not found",
        });
      }

      if (!student.classId || !student.sectionId) {
        return res.status(400).json({
          success: false,
          message: "Student has not been assigned to a class and section",
        });
      }

      filter.classId = student.classId;
      filter.sectionId = student.sectionId;
      filter.status = "published";
    } else if (req.user.role === "teacher") {
      const subjects = await Subject.find({
        teacherId: req.user.userId,
        status: "active",
      }).select("_id");

      filter.subjectId = {
        $in: subjects.map((subject) => subject._id),
      };
    } else if (req.user.role === "parent") {
      const children = await Student.find({
        $or: [
          { parent: req.user.userId },
          { "guardians.user": req.user.userId },
        ],
        status: "active",
      }).select("classId sectionId").lean();

      const classSections = [
        ...new Map(
          children
            .filter((child) => child.classId && child.sectionId)
            .map((child) => [
              `${child.classId}:${child.sectionId}`,
              {
                classId: child.classId,
                sectionId: child.sectionId,
              },
            ])
        ).values(),
      ];

      if (!classSections.length) {
        return res.status(200).json({
          success: true,
          count: 0,
          materials: [],
        });
      }

      filter.status = "published";
      filter.$or = classSections;
    }

    const materials = await StudyMaterial.find(filter)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("uploadedBy", "name email")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: materials.length,
      materials,
    });
  } catch (error) {
    console.error("Get study materials error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch study materials",
    });
  }
};

// Retrieve one material while enforcing access rules.
const getStudyMaterialById = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid study material ID",
      });
    }

    const material = await StudyMaterial.findById(req.params.id)
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code")
      .populate("uploadedBy", "name email");

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Study material not found",
      });
    }

    if (!(await canViewMaterial(material, req.user))) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this study material",
      });
    }

    const section = material.classId.sections?.id(
      material.sectionId
    );

    return res.status(200).json({
      success: true,
      material: {
        ...material.toObject(),
        sectionName: section?.name || null,
      },
    });
  } catch (error) {
    console.error("Get study material error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch study material",
    });
  }
};

const downloadStudyMaterial = async (req, res) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid study material ID",
      });
    }

    const material = await StudyMaterial.findById(req.params.id)
      .select("+fileData")
      .populate("classId", "name academicYear")
      .populate("subjectId", "name code");

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Study material not found",
      });
    }

    if (!(await canViewMaterial(material, req.user))) {
      return res.status(403).json({
        success: false,
        message: "You cannot access this study material",
      });
    }

    const match = material.fileData?.match(
      /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/
    );
    if (!match || match[1] !== material.mimeType) {
      return res.status(404).json({
        success: false,
        message: "No uploaded file is available for this material",
      });
    }

    const buffer = Buffer.from(match[2], "base64");
    res.setHeader("Content-Type", material.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${material.fileName.replace(/[\r\n"\\]/g, "_")}"`
    );
    res.setHeader("Content-Length", buffer.length);
    return res.status(200).send(buffer);
  } catch (error) {
    console.error("Download study material error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to download study material",
    });
  }
};

// Publish or archive a material.
const updateStudyMaterialStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!["draft", "published", "archived"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid material status",
      });
    }

    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid study material ID",
      });
    }

    const material = await StudyMaterial.findById(req.params.id);

    if (!material) {
      return res.status(404).json({
        success: false,
        message: "Study material not found",
      });
    }

    const allowed = await canManageMaterial(material, req.user);

    if (!allowed) {
      return res.status(403).json({
        success: false,
        message: "You cannot update this study material",
      });
    }

    material.status = status;
    await material.save();

    return res.status(200).json({
      success: true,
      message: `Study material status changed to ${status}`,
      material: {
        id: material._id,
        title: material.title,
        status: material.status,
      },
    });
  } catch (error) {
    console.error("Update study material status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update study material status",
    });
  }
};

module.exports = {
  createStudyMaterial,
  getStudyMaterials,
  getStudyMaterialById,
  updateStudyMaterialStatus,
  downloadStudyMaterial,
};