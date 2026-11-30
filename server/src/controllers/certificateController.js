const mongoose = require("mongoose");
const PDFDocument = require("pdfkit");
let QRCode = null;
try { QRCode = require("qrcode"); } catch (_error) { /* Optional until server dependencies are installed. */ }

const Certificate = require("../models/certificate");
const Student = require("../models/student");

const CREATOR_ROLES = ["admin", "principal", "clerk"];
const VIEWER_ROLES = ["admin", "principal", "clerk"];

const CERTIFICATE_TYPES = [
  "achievement",
  "completion",
  "bonafide",
  "conduct",
  "participation",
  "transfer",
  "other",
];

function getUserId(req) {
  return req.user?.userId || req.user?.id || req.user?._id || null;
}

function validId(id) {
  return mongoose.Types.ObjectId.isValid(String(id || ""));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });
}

function formatDate(value) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function serverError(res, error, message) {
  console.error(message, error);

  if (
    error.name === "ValidationError" ||
    error.name === "CastError"
  ) {
    return res.status(400).json({
      success: false,
      message: error.message,
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({
      success: false,
      message: "A certificate with this number already exists.",
    });
  }

  return res.status(500).json({
    success: false,
    message,
  });
}

async function getStudentForUser(userId) {
  return Student.findOne({ user: userId });
}

// Populate the certificate information needed by the API.
function populatedCertificateQuery(query) {
  return query
    .populate(
      "student",
      "admissionNumber className section academicYear"
    )
    .populate("issuedBy", "name email");
}

// ------------------------------------------------------
// CREATE CERTIFICATE
// POST /api/certificates
// Admin, Principal, and Clerk only.
// ------------------------------------------------------

exports.createCertificate = async (req, res) => {
  try {
    const issuerId = getUserId(req);

    if (!issuerId) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    if (!CREATOR_ROLES.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "Only authorized school staff can issue certificates.",
      });
    }

    const {
      studentId,
      certificateType,
      title,
      description = "",
      issueDate,
    } = req.body;

    if (!studentId || !validId(studentId)) {
      return res.status(400).json({
        success: false,
        message: "A valid studentId is required.",
      });
    }

    if (!CERTIFICATE_TYPES.includes(certificateType)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid certificate type.",
      });
    }

    if (!title || !String(title).trim()) {
      return res.status(400).json({
        success: false,
        message: "Certificate title is required.",
      });
    }

    if (String(title).trim().length > 200) {
      return res.status(400).json({
        success: false,
        message: "Certificate title cannot exceed 200 characters.",
      });
    }

    if (
      typeof description !== "string" ||
      description.length > 2000
    ) {
      return res.status(400).json({
        success: false,
        message: "Description cannot exceed 2000 characters.",
      });
    }

    const date = issueDate ? new Date(issueDate) : new Date();

    if (Number.isNaN(date.getTime())) {
      return res.status(400).json({
        success: false,
        message: "Issue date is invalid.",
      });
    }

    const student = await Student.findById(studentId).populate(
      "user",
      "name email role"
    );

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student record not found.",
      });
    }

    const studentName = student.user?.name || student.name;

    if (!studentName) {
      return res.status(400).json({
        success: false,
        message:
          "The student profile does not contain a usable name.",
      });
    }

    const certificate = await Certificate.create({
      student: student._id,
      certificateType,
      title: String(title).trim(),
      description: description.trim(),
      studentName: String(studentName).trim(),
      admissionNumber: student.admissionNumber || "",
      className:
        student.className || student.classId?.name || "",
      section: student.section || student.sectionId?.name || "",
      academicYear: student.academicYear || "",
      issueDate: date,
      issuedBy: issuerId,
      status: req.user?.role === "clerk" ? "pending" : "active",
      ...(req.user?.role === "clerk" ? {} : { approvedBy: issuerId, approvedAt: new Date() }),
    });

    const populatedCertificate = await populatedCertificateQuery(
      Certificate.findById(certificate._id)
    );

    return res.status(201).json({
      success: true,
      message: certificate.status === "pending" ? "Certificate submitted for Principal/Admin approval." : "Certificate issued successfully.",
      certificate: populatedCertificate,
    });
  } catch (error) {
    return serverError(
      res,
      error,
      "Unable to issue certificate."
    );
  }
};

// ------------------------------------------------------
// LIST CERTIFICATES
// GET /api/certificates
// Admin, Principal, and Clerk.
// Optional query: studentId, status, certificateType
// ------------------------------------------------------

exports.getAllCertificates = async (req, res) => {
  try {
    if (!VIEWER_ROLES.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "You cannot view all certificates.",
      });
    }

    const filter = {};

    if (req.query.studentId) {
      if (!validId(req.query.studentId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid studentId.",
        });
      }

      filter.student = req.query.studentId;
    }

    if (req.query.status) {
      if (!["active", "revoked"].includes(req.query.status)) {
        return res.status(400).json({
          success: false,
          message: "Status must be pending, active or revoked.",
        });
      }

      filter.status = req.query.status;
    }

    if (req.query.certificateType) {
      if (
        !CERTIFICATE_TYPES.includes(req.query.certificateType)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid certificate type.",
        });
      }

      filter.certificateType = req.query.certificateType;
    }

    const certificates = await populatedCertificateQuery(
      Certificate.find(filter).sort({ issueDate: -1 })
    );

    return res.status(200).json({
      success: true,
      count: certificates.length,
      certificates,
    });
  } catch (error) {
    return serverError(
      res,
      error,
      "Unable to fetch certificates."
    );
  }
};

// ------------------------------------------------------
// GET STUDENT'S OWN CERTIFICATES
// GET /api/certificates/my
// Students only.
// ------------------------------------------------------

exports.getMyCertificates = async (req, res) => {
  try {
    if (req.user?.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "This endpoint is for student accounts.",
      });
    }

    const userId = getUserId(req);

    if (!userId || !validId(userId)) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    const student = await getStudentForUser(userId);

    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student profile was not found.",
      });
    }

    const certificates = await Certificate.find({
      student: student._id,
      status: "active",
    })
      .populate("issuedBy", "name email")
      .sort({ issueDate: -1 });

    return res.status(200).json({
      success: true,
      count: certificates.length,
      certificates,
    });
  } catch (error) {
    return serverError(
      res,
      error,
      "Unable to fetch your certificates."
    );
  }
};

// ------------------------------------------------------
// REVOKE CERTIFICATE
// PATCH /api/certificates/:id/revoke
// Admin, Principal, and Clerk only.
// ------------------------------------------------------

exports.approveCertificate = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid certificate ID." });
    if (!["admin", "principal"].includes(req.user?.role)) return res.status(403).json({ success: false, message: "Only Admin or Principal can approve certificates." });
    const certificate = await Certificate.findById(req.params.id);
    if (!certificate) return res.status(404).json({ success: false, message: "Certificate request not found." });
    if (certificate.status !== "pending") return res.status(409).json({ success: false, message: "Only pending certificate requests can be approved." });
    certificate.status = "active"; certificate.approvedBy = getUserId(req); certificate.approvedAt = new Date();
    await certificate.save();
    return res.json({ success: true, message: "Certificate approved and issued.", certificate });
  } catch (error) { return serverError(res, error, "Unable to approve certificate."); }
};

exports.revokeCertificate = async (req, res) => {
  try {
    const issuerId = getUserId(req);
    const { id } = req.params;
    const { reason = "" } = req.body;

    if (!issuerId) {
      return res.status(401).json({
        success: false,
        message: "Authenticated user could not be identified.",
      });
    }

    if (!CREATOR_ROLES.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "Only Admin or Principal can revoke certificates.",
      });
    }

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid certificate ID.",
      });
    }

    if (
      typeof reason !== "string" ||
      reason.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Revocation reason cannot exceed 500 characters.",
      });
    }

    const certificate = await Certificate.findById(id);

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found.",
      });
    }

    if (certificate.status === "revoked") {
      return res.status(409).json({
        success: false,
        message: "This certificate has already been revoked.",
      });
    }

    certificate.status = "revoked";
    certificate.revokedAt = new Date();
    certificate.revokedBy = issuerId;
    certificate.revocationReason = reason.trim();

    await certificate.save();

    return res.status(200).json({
      success: true,
      message: "Certificate revoked successfully.",
      certificate,
    });
  } catch (error) {
    return serverError(
      res,
      error,
      "Unable to revoke certificate."
    );
  }
};

// ------------------------------------------------------
// DOWNLOAD CERTIFICATE AS PDF
// GET /api/certificates/:id/download
// Authorized staff or the owning student.
// ------------------------------------------------------

exports.downloadCertificate = async (req, res) => {
  try {
    const { id } = req.params;

    if (!validId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid certificate ID.",
      });
    }

    const certificate = await Certificate.findById(id)
      .populate({
        path: "student",
        select:
          "user admissionNumber className section academicYear",
        populate: {
          path: "user",
          select: "name email",
        },
      })
      .populate("issuedBy", "name email");

    if (!certificate) {
      return res.status(404).json({
        success: false,
        message: "Certificate not found.",
      });
    }

    if (certificate.status !== "active") {
      return res.status(410).json({
        success: false,
        message: "This certificate has been revoked.",
      });
    }

    const role = req.user?.role;

    if (role === "student") {
      const userId = getUserId(req);

      if (!userId || !validId(userId)) {
        return res.status(401).json({
          success: false,
          message: "Authenticated user could not be identified.",
        });
      }

      const student = await getStudentForUser(userId);

      if (
        !student ||
        String(student._id) !== String(certificate.student?._id)
      ) {
        return res.status(403).json({
          success: false,
          message: "You cannot download another student's certificate.",
        });
      }
    } else if (
      !["admin", "principal", "clerk"].includes(role)
    ) {
      return res.status(403).json({
        success: false,
        message: "You cannot download this certificate.",
      });
    }

    const filename =
      `${certificate.certificateNumber.replace(/[^a-zA-Z0-9_-]/g, "")}.pdf`;

    res.setHeader("Content-Type", "application/pdf");
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`
    );
    res.setHeader("Cache-Control", "private, no-store");

    const verificationUrl = `${String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "")}/verify-certificate/${encodeURIComponent(certificate.certificateNumber)}`;
    let verificationQr = null;
    if (QRCode) {
      try { verificationQr = await QRCode.toBuffer(verificationUrl, { type: "png", width: 120, margin: 1, errorCorrectionLevel: "M" }); }
      catch (qrError) { console.error("Certificate QR generation skipped:", qrError.message); }
    }

    const doc = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margin: 50,
      info: {
        Title: certificate.title,
        Author: "School Management System",
        Subject: "Student certificate",
      },
    });

    doc.pipe(res);

    const pageWidth = doc.page.width;
    const pageHeight = doc.page.height;
    const margin = 42;

    // Background and double border.
    doc.rect(0, 0, pageWidth, pageHeight).fill("#ffffff");

    doc
      .lineWidth(4)
      .strokeColor("#1e3a8a")
      .rect(margin, margin, pageWidth - margin * 2, pageHeight - margin * 2)
      .stroke();

    doc
      .lineWidth(1)
      .strokeColor("#c7a44b")
      .rect(
        margin + 9,
        margin + 9,
        pageWidth - (margin + 9) * 2,
        pageHeight - (margin + 9) * 2
      )
      .stroke();

    if (verificationQr) {
      doc.image(verificationQr, pageWidth - margin - 92, margin + 18, { width: 70, height: 70 });
      doc.fillColor("#64748b").font("Helvetica").fontSize(7).text("SCAN TO VERIFY", pageWidth - margin - 98, margin + 91, { width: 82, align: "center" });
    }

    doc
      .fillColor("#1e3a8a")
      .font("Helvetica-Bold")
      .fontSize(14)
      .text("SCHOOL MANAGEMENT SYSTEM", margin + 20, 83, {
        align: "center",
        width: pageWidth - (margin + 20) * 2,
        characterSpacing: 2,
      });

    doc
      .fillColor("#9a7b31")
      .font("Helvetica")
      .fontSize(9)
      .text("OFFICIAL STUDENT RECORD", margin + 20, 105, {
        align: "center",
        width: pageWidth - (margin + 20) * 2,
        characterSpacing: 1.5,
      });

    doc
      .moveTo(pageWidth / 2 - 75, 129)
      .lineTo(pageWidth / 2 + 75, 129)
      .lineWidth(1.5)
      .strokeColor("#c7a44b")
      .stroke();

    doc
      .fillColor("#172554")
      .font("Helvetica-Bold")
      .fontSize(30)
      .text(certificate.title.toUpperCase(), margin + 35, 151, {
        align: "center",
        width: pageWidth - (margin + 35) * 2,
        height: 55,
        ellipsis: true,
      });

    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(13)
      .text("This certificate is awarded to", margin + 35, 207, {
        align: "center",
        width: pageWidth - (margin + 35) * 2,
      });

    doc
      .fillColor("#1e3a8a")
      .font("Helvetica-Bold")
      .fontSize(26)
      .text(certificate.studentName, margin + 35, 235, {
        align: "center",
        width: pageWidth - (margin + 35) * 2,
        height: 42,
        ellipsis: true,
      });

    doc
      .moveTo(pageWidth / 2 - 125, 275)
      .lineTo(pageWidth / 2 + 125, 275)
      .lineWidth(1)
      .strokeColor("#c7a44b")
      .stroke();

    const certificateDescription =
      certificate.description ||
      `This certificate is awarded in recognition of ${certificate.certificateType.replace(/_/g, " ")}.`;

    doc
      .fillColor("#334155")
      .font("Helvetica")
      .fontSize(12)
      .text(certificateDescription, margin + 65, 295, {
        align: "center",
        width: pageWidth - (margin + 65) * 2,
        height: 50,
        ellipsis: true,
      });

    const details = [
      certificate.admissionNumber
        ? `Admission No.: ${certificate.admissionNumber}`
        : "",
      certificate.className
        ? `Class: ${certificate.className}`
        : "",
      certificate.section
        ? `Section: ${certificate.section}`
        : "",
      certificate.academicYear
        ? `Academic Year: ${certificate.academicYear}`
        : "",
    ].filter(Boolean);

    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(10)
      .text(details.join("     |     "), margin + 40, 356, {
        align: "center",
        width: pageWidth - (margin + 40) * 2,
        height: 25,
        ellipsis: true,
      });

    doc
      .fillColor("#172554")
      .font("Helvetica-Bold")
      .fontSize(10)
      .text("Date of Issue", margin + 45, 415);

    doc
      .fillColor("#475569")
      .font("Helvetica")
      .fontSize(10)
      .text(formatDate(certificate.issueDate), margin + 45, 433);

    doc
      .moveTo(pageWidth - margin - 205, 420)
      .lineTo(pageWidth - margin - 45, 420)
      .lineWidth(1)
      .strokeColor("#64748b")
      .stroke();

    doc
      .fillColor("#172554")
      .font("Helvetica-Bold")
      .fontSize(10)
      .text("Principal", pageWidth - margin - 225, 433, {
        width: 200,
        align: "center",
        ellipsis: true,
      });

    doc
      .fillColor("#64748b")
      .font("Helvetica")
      .fontSize(8)
      .text("Authorized Signatory", pageWidth - margin - 225, 448, {
        width: 200,
        align: "center",
      });

    doc
      .fillColor("#64748b")
      .font("Helvetica")
      .fontSize(8)
      .text(
        `Certificate No.: ${certificate.certificateNumber}`,
        margin + 20,
        pageHeight - 82,
        {
          width: pageWidth - (margin + 20) * 2,
          align: "center",
        }
      );

    doc.text(`Verify online: ${verificationUrl}`, margin + 20, pageHeight - 65, { width: pageWidth - (margin + 20) * 2, align: "center", link: verificationUrl });

    doc.end();
  } catch (error) {
    if (res.headersSent) {
      console.error("Certificate PDF generation failed:", error);
      return res.end();
    }

    return serverError(
      res,
      error,
      "Unable to download certificate."
    );
  }
};

// Public, read-only certificate authenticity check. Exposes only minimal fields.
exports.verifyCertificate = async (req, res) => {
  try {
    const certificateNumber = String(req.params.certificateNumber || "").trim();
    if (!/^CERT-[A-Z0-9-]{8,80}$/i.test(certificateNumber)) return res.status(400).json({ success: false, message: "Invalid certificate number." });
    const certificate = await Certificate.findOne({ certificateNumber }).select("certificateNumber title certificateType studentName admissionNumber issueDate status academicYear").lean();
    if (!certificate) return res.status(404).json({ success: true, valid: false, message: "Certificate not found." });
    return res.json({ success: true, valid: certificate.status === "active", certificate: { certificateNumber: certificate.certificateNumber, title: certificate.title, type: certificate.certificateType, studentName: certificate.studentName, admissionNumber: certificate.admissionNumber, issueDate: certificate.issueDate, academicYear: certificate.academicYear, status: certificate.status } });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to verify certificate." }); }
};
