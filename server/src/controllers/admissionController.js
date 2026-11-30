const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

const Admission = require("../models/admission");
const User = require("../models/user");
const Student = require("../models/student");
const SchoolClass = require("../models/class");

const { sendEmail } = require("../services/emailService");

// Get the authenticated user's ID
function getRequestUserId(req) {
  return req.user?.id || req.user?.userId || req.user?._id;
}

// Send an email without failing the main database operation
async function sendNotification(options, label) {
  try {
    await sendEmail(options);
    console.log(`${label} sent to ${options.to}`);
  } catch (error) {
    console.error(`${label} failed:`, error.message);
  }
}

// =====================================================
// 1. CREATE ADMISSION APPLICATION
// POST /api/admissions
// Public endpoint
// =====================================================

exports.createAdmission = async (req, res) => {
  try {
    const {
      studentName,
      dateOfBirth,
      gender,
      guardianName,
      guardianEmail,
      guardianPhone,
      address,
      applyingForClass,
      academicYear,
      previousSchool,
    } = req.body;

    const requiredFields = {
      studentName,
      dateOfBirth,
      gender,
      guardianName,
      guardianEmail,
      guardianPhone,
      address,
      applyingForClass,
      academicYear,
    };

    for (const [field, value] of Object.entries(requiredFields)) {
      if (
        value === undefined ||
        value === null ||
        String(value).trim() === ""
      ) {
        return res.status(400).json({
          success: false,
          message: `${field} is required.`,
        });
      }
    }

    const email = String(guardianEmail).trim().toLowerCase();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailPattern.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid guardian email address.",
      });
    }

    const dob = new Date(dateOfBirth);

    if (Number.isNaN(dob.getTime()) || dob >= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid date of birth.",
      });
    }

    const admission = await Admission.create({
      studentName: String(studentName).trim(),
      dateOfBirth: dob,
      gender,
      guardianName: String(guardianName).trim(),
      guardianEmail: email,
      guardianPhone: String(guardianPhone).trim(),
      address: String(address).trim(),
      applyingForClass: String(applyingForClass).trim(),
      academicYear: String(academicYear).trim(),
      previousSchool: previousSchool || "",
    });

    // Send a confirmation email to the guardian.
    // Email failure must not undo the saved application.
    await sendNotification(
      {
        to: admission.guardianEmail,
        subject: "Admission Application Received",
        text: `
Dear ${admission.guardianName},

We have received the admission application for ${admission.studentName}.

Application Number: ${admission.applicationNumber}
Applying For: ${admission.applyingForClass}
Academic Year: ${admission.academicYear}
Status: Submitted

Our school team will review your application and notify you of updates.

Thank you,
School Administration
        `.trim(),
      },
      "Admission confirmation email"
    );

    return res.status(201).json({
      success: true,
      message: "Admission application submitted successfully.",
      data: admission,
    });
  } catch (error) {
    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Create admission error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit admission application.",
    });
  }
};

// =====================================================
// 2. GET ALL ADMISSION APPLICATIONS
// GET /api/admissions
// Admin, principal and clerk
// =====================================================

exports.getAdmissions = async (req, res) => {
  try {
    const filter = {};

    if (req.query.status) {
      filter.status = req.query.status;
    }

    if (req.query.academicYear) {
      filter.academicYear = req.query.academicYear;
    }

    const admissions = await Admission.find(filter)
      .populate("reviewedBy", "name email")
      .populate(
        "enrolledStudent",
        "admissionNumber className section"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: admissions.length,
      data: admissions,
    });
  } catch (error) {
    console.error("Get admissions error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve admission applications.",
    });
  }
};

// =====================================================
// 3. GET ONE ADMISSION APPLICATION
// GET /api/admissions/:id
// Admin, principal and clerk
// =====================================================

exports.getAdmissionById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admission ID.",
      });
    }

    const admission = await Admission.findById(id)
      .populate("reviewedBy", "name email")
      .populate(
        "enrolledStudent",
        "admissionNumber className section"
      );

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: "Admission application not found.",
      });
    }

    return res.status(200).json({
      success: true,
      data: admission,
    });
  } catch (error) {
    console.error("Get admission error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to retrieve admission application.",
    });
  }
};

// =====================================================
// 4. UPDATE ADMISSION STATUS
// PATCH /api/admissions/:id/status
// Admin and principal
// =====================================================

exports.updateAdmissionStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, reviewNotes } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admission ID.",
      });
    }

    const allowedStatuses = [
      "under_review",
      "approved",
      "rejected",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Status must be under_review, approved, or rejected.",
      });
    }

    const admission = await Admission.findById(id);

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: "Admission application not found.",
      });
    }

    if (admission.status === "enrolled") {
      return res.status(400).json({
        success: false,
        message: "An enrolled admission cannot be reviewed again.",
      });
    }

    admission.status = status;
    admission.reviewedBy = getRequestUserId(req);

    if (typeof reviewNotes === "string") {
      admission.reviewNotes = reviewNotes.trim();
    }

    await admission.save();

    // Notify the guardian about the review decision.
    let emailSubject = "Admission Application Status Update";
    let emailMessage =
      "Your admission application is currently under review.";

    if (status === "approved") {
      emailSubject = "Admission Application Approved";
      emailMessage =
        "Your admission application has been approved. The school will provide further enrollment information.";
    } else if (status === "rejected") {
      emailSubject = "Admission Application Update";
      emailMessage =
        "We regret to inform you that your admission application was not approved. Please contact the school administration if you require further information.";
    }

    await sendNotification(
      {
        to: admission.guardianEmail,
        subject: emailSubject,
        text: `
Dear ${admission.guardianName},

This is an update regarding the admission application for ${admission.studentName}.

Application Number: ${admission.applicationNumber}
Applying For: ${admission.applyingForClass}
Academic Year: ${admission.academicYear}
Current Status: ${status}

${emailMessage}

Thank you,
School Administration
        `.trim(),
      },
      "Admission status email"
    );

    return res.status(200).json({
      success: true,
      message: "Admission status updated successfully.",
      data: admission,
    });
  } catch (error) {
    console.error("Update admission status error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update admission status.",
    });
  }
};

// =====================================================
// 5. ENROLL AN APPROVED APPLICANT
// POST /api/admissions/:id/enroll
// Admin and principal
// =====================================================

exports.enrollAdmission = async (req, res) => {
  let createdUserId = null;
  let createdStudentId = null;
  let createdParentId = null;

  try {
    const { id } = req.params;
    const { studentEmail, sectionId } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid admission ID.",
      });
    }

    if (
      typeof studentEmail !== "string" ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail.trim()) ||
      !mongoose.isValidObjectId(sectionId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide a valid student email and section ID.",
      });
    }

    const admission = await Admission.findById(id);

    if (!admission) {
      return res.status(404).json({
        success: false,
        message: "Admission application not found.",
      });
    }

    if (admission.status === "enrolled" || admission.enrolledStudent) {
      return res.status(409).json({
        success: false,
        message: "This application has already been enrolled.",
      });
    }

    if (admission.status !== "approved") {
      return res.status(400).json({
        success: false,
        message: "Only approved applications can be enrolled.",
      });
    }

    // Find the active class for this academic year.
    const schoolClass = await SchoolClass.findOne({
      name: admission.applyingForClass,
      academicYear: admission.academicYear,
      status: "active",
    });

    if (!schoolClass) {
      return res.status(404).json({
        success: false,
        message:
          "No active class matches this application and academic year.",
      });
    }

    // Verify the section belongs to the selected class.
    const section = schoolClass.sections.id(sectionId);

    if (!section) {
      return res.status(400).json({
        success: false,
        message: "The selected section does not belong to this class.",
      });
    }

    // Check section capacity.
    const enrolledCount = await Student.countDocuments({
      classId: schoolClass._id,
      sectionId: section._id,
      status: "active",
    });

    if (enrolledCount >= section.capacity) {
      return res.status(409).json({
        success: false,
        message: "This section has reached its capacity.",
      });
    }

    const email = studentEmail.trim().toLowerCase();

    // Reject emails already used by any account.
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "This student email is already registered.",
      });
    }

    const studentActivationToken = crypto.randomBytes(32).toString("hex");
    const studentLoginId = `STU-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const user = await User.create({
      name: admission.studentName,
      email,
      loginId: studentLoginId,
      password: await bcrypt.hash(`Invite-${crypto.randomBytes(24).toString("hex")}`, 12),
      role: "student",
      isActive: false,
      activationPending: true,
      accountActivationToken: crypto.createHash("sha256").update(studentActivationToken).digest("hex"),
      accountActivationExpires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    });

    createdUserId = user._id;

    // Automatically link the guardian account while enrolling the student.
    // Existing parent accounts are reused; new accounts receive a one-time activation link.
    const guardianEmail = String(admission.guardianEmail || "").trim().toLowerCase();
    let parentAccount = null;
    let parentActivationUrl = null;
    if (guardianEmail) {
      parentAccount = await User.findOne({ email: guardianEmail });
      if (parentAccount && parentAccount.role !== "parent") {
        throw Object.assign(new Error("The guardian email is already registered with a non-parent account."), { status: 409 });
      }
      if (parentAccount && !parentAccount.isActive && !parentAccount.activationPending) throw Object.assign(new Error("The existing parent account is deactivated. Ask the administrator to reactivate it before enrollment."), { status: 409 });
      if (!parentAccount) {
        const rawActivationToken = crypto.randomBytes(32).toString("hex");
        parentAccount = await User.create({
          name: admission.guardianName || "Parent / Guardian",
          email: guardianEmail,
          loginId: `PAR-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
          password: await bcrypt.hash(`Invite-${crypto.randomBytes(24).toString("hex")}`, 12),
          role: "parent",
          staffProfile: { phone: admission.guardianPhone || "", designation: "Parent / Guardian" },
          isActive: false,
          activationPending: true,
          accountActivationToken: crypto.createHash("sha256").update(rawActivationToken).digest("hex"),
          accountActivationExpires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        });
        createdParentId = parentAccount._id;
        const clientUrl = String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
        parentActivationUrl = `${clientUrl}/?activateToken=${encodeURIComponent(rawActivationToken)}`;
      }
    }

    const admissionNumber =
      `STU-${Date.now()}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`;

    // IMPORTANT: The Student model requires the field "user",
    // not "userId".
    const student = await Student.create({
      user: user._id,
      admissionNumber,
      dateOfBirth: admission.dateOfBirth,
      gender: admission.gender,
      phone: admission.guardianPhone,
      address: admission.address,
      permanentAddress: admission.address,
      emergencyContact: admission.emergencyContact || admission.guardianPhone,
      bloodGroup: admission.bloodGroup || "",
      previousSchool: admission.previousSchool || "",
      classId: schoolClass._id,
      sectionId: section._id,
      className: schoolClass.name,
      section: section.name,
      academicYear: admission.academicYear,
      admissionDate: new Date(),
      status: "active",
      ...(parentAccount ? { parent: parentAccount._id, guardians: [{ user: parentAccount._id, relationship: "guardian", isPrimary: true, canViewFees: true, canViewAcademicRecords: true }] } : {}),
    });

    createdStudentId = student._id;

    // Link the newly created student to the application.
    admission.status = "enrolled";
    admission.enrolledStudent = student._id;

    if (!admission.reviewedBy) {
      admission.reviewedBy = getRequestUserId(req);
    }

    await admission.save();

    // Send parent activation invitation for newly created guardian accounts.
    if (parentActivationUrl && guardianEmail) {
      await sendNotification({
        to: guardianEmail,
        subject: "Activate your School Parent Portal account",
        text: `Hello ${admission.guardianName || "Parent"},\n\nYour parent portal account has been created and linked to ${admission.studentName}. Login ID: ${parentAccount.loginId}. Activate it within 7 days and set your password here: ${parentActivationUrl}`,
      }, "Parent account activation email");
    }

    const clientUrl = String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
    const studentActivationUrl = `${clientUrl}/?activateToken=${encodeURIComponent(studentActivationToken)}`;
    await sendNotification({ to: user.email, subject: "Activate your Student Portal", text: `Your student account is ready. Login ID: ${user.loginId}. Create your password using this activation link within 7 days: ${studentActivationUrl}` }, "Student account activation email");

    // Notify the guardian that enrollment has completed.
    await sendNotification(
      {
        to: admission.guardianEmail,
        subject: "Student Enrollment Successful",
        text: `
Dear ${admission.guardianName},

${admission.studentName} has been enrolled successfully.

Application Number: ${admission.applicationNumber}
Student Admission Number: ${student.admissionNumber}
Student Login Email: ${user.email}
Student Login ID: ${user.loginId}
Class: ${student.className}
Section: ${student.section}
Academic Year: ${student.academicYear}

The student will create a password using the activation email. The school office does not know the password.

Thank you,
School Administration
        `.trim(),
      },
      "Enrollment notification email"
    );

    // Notify the student's email address without emailing the password.
    await sendNotification(
      {
        to: user.email,
        subject: "Welcome to Your School",
        text: `
Hello ${user.name},

Your student account has been created successfully.

Student Admission Number: ${student.admissionNumber}
Login Email: ${user.email}
Login ID: ${user.loginId}
Class: ${student.className}
Section: ${student.section}
Academic Year: ${student.academicYear}

Create your password using the activation link sent to this email address. The school office does not know your password.

Welcome!
School Administration
        `.trim(),
      },
      "Student welcome email"
    );

    return res.status(201).json({
      success: true,
      message: "Student enrolled successfully.",
      data: {
        admissionNumber: student.admissionNumber,
        studentEmail: user.email,
        loginId: user.loginId,
        studentId: student._id,
        userId: user._id,
        className: student.className,
        section: student.section,
        academicYear: student.academicYear,
        status: admission.status,

      },
    });
  } catch (error) {
    // Remove newly created records if enrollment fails midway.
    try {
      if (createdStudentId) {
        await Student.findByIdAndDelete(createdStudentId);
      }

      if (createdUserId) await User.findByIdAndDelete(createdUserId);
      if (createdParentId) await User.findByIdAndDelete(createdParentId);
    } catch (rollbackError) {
      console.error("Enrollment rollback error:", rollbackError);
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "A duplicate record was detected. Check the student email and admission number.",
      });
    }

    if (error.name === "ValidationError") {
      console.error("Enrollment validation error:", error.message);

      return res.status(400).json({
        success: false,
        message: "Student enrollment validation failed.",
        errors: Object.values(error.errors).map(
          (validationError) => ({
            field: validationError.path,
            message: validationError.message,
          })
        ),
      });
    }

    console.error("Enroll admission error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to enroll student.",
    });
  }
};