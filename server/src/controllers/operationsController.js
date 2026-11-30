const mongoose = require("mongoose");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/user");
const Student = require("../models/student");
const JobOpening = require("../models/jobOpening");
const JobApplication = require("../models/jobApplication");
const PayrollRecord = require("../models/payrollRecord");
const StaffAttendance = require("../models/staffAttendance");
const DocumentRecord = require("../models/documentRecord");
const ExpenseClaim = require("../models/expenseClaim");
const Notice = require("../models/notice");
const { sendEmail } = require("../services/emailService");

const STAFF_ROLES = ["teacher", "hr", "clerk", "principal", "admin"];
const DOC_MIME_TYPES = ["application/pdf", "image/jpeg", "image/png", "text/plain"];
const DOC_CATEGORIES = ["identity", "qualification", "employment", "medical", "admission", "proof_of_address", "other"];
const JOB_STATUSES = ["received", "shortlisted", "interview", "offered", "hired", "rejected"];
const PAYROLL_STATUSES = ["draft", "approved", "paid"];
const EXPENSE_STATUSES = ["approved", "rejected", "reimbursed"];
const EXPENSE_SUBMITTER_ROLES = ["teacher", "clerk", "principal"];

function userId(req) {
  return req.user?.userId || req.user?.id || req.user?._id || null;
}
function validId(id) { return mongoose.Types.ObjectId.isValid(String(id || "")); }
function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}
function sendError(res, error, message) {
  console.error(message, error.message);
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({ success: false, message: error.message });
  }
  if (error.code === 11000) return res.status(409).json({ success: false, message: "A record for that employee and period already exists." });
  return res.status(500).json({ success: false, message });
}
function canManageStaff(role) { return ["admin", "hr"].includes(role); }
function canVerifyDocs(role) { return ["admin", "hr", "clerk"].includes(role); }

// GET /api/operations/people?role=student|teacher|hr|clerk
exports.getPeople = async (req, res) => {
  try {
    const role = String(req.query.role || "").toLowerCase();
    const allowed = ["student", "teacher", "hr", "clerk", "principal", "parent"];
    if (!allowed.includes(role)) return res.status(400).json({ success: false, message: "Choose a valid user role." });
    const requesterRole = req.user?.role;
    if (requesterRole === "hr" && !["teacher", "hr", "clerk"].includes(role)) return res.status(403).json({ success: false, message: "HR access is limited to staff records." });
    if (requesterRole === "clerk" && !["student", "teacher"].includes(role)) return res.status(403).json({ success: false, message: "Clerk access is limited to student and teacher lists." });
    if (!["admin", "principal", "hr", "clerk"].includes(requesterRole)) return res.status(403).json({ success: false, message: "You cannot view this directory." });

    if (role === "student") {
      const students = (await Student.find().populate("user", "name email loginId role isActive activationPending deletedAt").populate("parent", "name email loginId isActive").sort({ createdAt: -1 }).limit(500).lean()).filter((student) => student.user && !student.user.deletedAt);
      return res.status(200).json({ success: true, count: students.length, people: students });
    }
    const people = await User.find({ role, deletedAt: null }).select("name email loginId role isActive activationPending createdAt").sort({ name: 1 }).limit(500).lean();
    return res.status(200).json({ success: true, count: people.length, people });
  } catch (error) { return sendError(res, error, "Unable to load the directory."); }
};

// Teacher account management for school leadership.
exports.createTeacher = async (req, res) => {
  try {
    if (!["admin", "principal"].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: "Principal, office staff or administrator access is required." });
    }
    const { name, email, phone = "", gender = "", dateOfBirth, address = "", designation = "Teacher", joiningDate, employmentType = "full_time", qualification = "", experienceYears = 0, emergencyContact = "", employeeId = "" } = req.body || {};
    if (!String(name || "").trim() || !String(email || "").trim()) return res.status(400).json({ success: false, message: "Name and email are required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }
    const activationToken = crypto.randomBytes(32).toString("hex");
    const generatedEmployeeId = employeeId || `EMP-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const teacher = await User.create({ name: String(name).trim(), email: normalizedEmail, loginId: generatedEmployeeId, password: await bcrypt.hash(`Invite-${crypto.randomBytes(24).toString("hex")}`, 12), role: "teacher", isActive: false, activationPending: true, accountActivationToken: crypto.createHash("sha256").update(activationToken).digest("hex"), accountActivationExpires: new Date(Date.now() + 7 * 86400000), staffProfile: { phone, gender, dateOfBirth: dateOfBirth || null, address, designation, joiningDate: joiningDate || null, employmentType, qualification, experienceYears: Number(experienceYears || 0), emergencyContact, employeeId: generatedEmployeeId } });
    const clientUrl = String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
    try { await sendEmail({ to: normalizedEmail, subject: "Activate your Teacher Portal", text: `Your teacher Login ID is ${teacher.loginId}. Set your password within 7 days: ${clientUrl}/?activateToken=${encodeURIComponent(activationToken)}` }); } catch (mailError) { console.error("Teacher activation email failed:", mailError.message); }
    return res.status(201).json({
      success: true,
      message: "Teacher account created. An activation link has been sent to the registered email address.",
      teacher: { _id: teacher._id, name: teacher.name, email: teacher.email, loginId: teacher.loginId, role: teacher.role, isActive: teacher.isActive, activationPending: teacher.activationPending, staffProfile: teacher.staffProfile },
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    return sendError(res, error, "Unable to create the teacher account.");
  }
};

exports.updateTeacherStatus = async (req, res) => {
  try {
    if (!["admin", "principal"].includes(req.user?.role)) {
      return res.status(403).json({ success: false, message: "Principal or administrator access is required." });
    }
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid teacher ID." });
    if (typeof req.body?.isActive !== "boolean") return res.status(400).json({ success: false, message: "isActive must be true or false." });
    const teacher = await User.findOneAndUpdate(
      { _id: req.params.id, role: "teacher" },
      { isActive: req.body.isActive },
      { new: true, runValidators: true }
    ).select("name email role isActive");
    if (!teacher) return res.status(404).json({ success: false, message: "Teacher account not found." });
    return res.status(200).json({ success: true, message: `Teacher account ${teacher.isActive ? "activated" : "deactivated"}.`, teacher });
  } catch (error) { return sendError(res, error, "Unable to update teacher status."); }
};

// Recruitment: public vacancy list and application submission.
exports.getPublicJobs = async (_req, res) => {
  try {
    const jobs = await JobOpening.find({ status: "published", $or: [{ closingDate: null }, { closingDate: { $gte: new Date() } }] }).sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, jobs });
  } catch (error) { return sendError(res, error, "Unable to load job openings."); }
};
exports.applyForJob = async (req, res) => {
  try {
    const { id } = req.params;
    const { applicantName, email, phone, coverLetter = "", resumeUrl = "", yearsExperience = 0 } = req.body || {};
    if (!validId(id)) return res.status(400).json({ success: false, message: "Invalid job opening." });
    if (![applicantName, email, phone].every((v) => String(v || "").trim())) return res.status(400).json({ success: false, message: "Name, email and phone are required." });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email).trim())) return res.status(400).json({ success: false, message: "Enter a valid email address." });
    const opening = await JobOpening.findOne({ _id: id, status: "published" });
    if (!opening || (opening.closingDate && opening.closingDate < new Date())) return res.status(404).json({ success: false, message: "This vacancy is not accepting applications." });
    const application = await JobApplication.create({ opening: opening._id, applicantName: String(applicantName).trim(), email: String(email).trim().toLowerCase(), phone: String(phone).trim(), coverLetter: String(coverLetter).trim(), resumeUrl: String(resumeUrl).trim(), yearsExperience: Number(yearsExperience) || 0 });
    return res.status(201).json({ success: true, message: "Application submitted successfully.", application: { id: application._id, status: application.status } });
  } catch (error) { return sendError(res, error, "Unable to submit the job application."); }
};
exports.getJobs = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const jobs = await JobOpening.find().populate("createdBy", "name email").sort({ createdAt: -1 }).lean();
    return res.status(200).json({ success: true, jobs });
  } catch (error) { return sendError(res, error, "Unable to fetch job openings."); }
};
exports.createJob = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const { title, department, description, employmentType = "full_time", location = "School campus", closingDate, status = "draft" } = req.body || {};
    if (![title, department, description].every((v) => String(v || "").trim())) return res.status(400).json({ success: false, message: "Title, department and description are required." });
    if (!(["full_time", "part_time", "contract", "temporary"].includes(employmentType)) || !(["draft", "published", "closed"].includes(status))) return res.status(400).json({ success: false, message: "Invalid job details." });
    const job = await JobOpening.create({ title: String(title).trim(), department: String(department).trim(), description: String(description).trim(), employmentType, location: String(location).trim(), closingDate: closingDate ? new Date(closingDate) : null, status, createdBy: userId(req) });
    return res.status(201).json({ success: true, message: "Vacancy created.", job });
  } catch (error) { return sendError(res, error, "Unable to create the vacancy."); }
};
exports.getJobApplications = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const filter = req.query.status ? { status: req.query.status } : {};
    const applications = await JobApplication.find(filter).populate("opening", "title department").populate("reviewedBy", "name email").sort({ createdAt: -1 }).limit(1000).lean();
    return res.status(200).json({ success: true, applications });
  } catch (error) { return sendError(res, error, "Unable to fetch applications."); }
};
exports.updateJobApplication = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid application ID." });
    const { status, reviewNote = "" } = req.body || {};
    if (!JOB_STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid application status." });
    const application = await JobApplication.findByIdAndUpdate(req.params.id, { status, reviewNote: String(reviewNote).slice(0, 2000), reviewedBy: userId(req) }, { new: true, runValidators: true }).populate("opening", "title department");
    if (!application) return res.status(404).json({ success: false, message: "Application not found." });
    return res.status(200).json({ success: true, message: "Application updated.", application });
  } catch (error) { return sendError(res, error, "Unable to update the application."); }
};

// Payroll management; net amount is always derived by the server.
exports.getPayroll = async (req, res) => {
  try {
    const filter = {};
    if (req.query.period) filter.period = String(req.query.period);
    if (req.user?.role === "teacher" || req.user?.role === "hr" && req.query.mine === "true") filter.employee = userId(req);
    else if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "You cannot view payroll records." });
    const records = await PayrollRecord.find(filter).populate("employee", "name email role").populate("createdBy", "name email").sort({ period: -1, createdAt: -1 }).limit(1000).lean();
    return res.status(200).json({ success: true, records });
  } catch (error) { return sendError(res, error, "Unable to fetch payroll records."); }
};
exports.createPayroll = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const { employeeId, period, basicPay, allowances = 0, deductions = 0, notes = "" } = req.body || {};
    const basic = Number(basicPay), extra = Number(allowances), deduct = Number(deductions);
    if (!validId(employeeId) || !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(period || ""))) return res.status(400).json({ success: false, message: "Choose an employee and a valid YYYY-MM pay period." });
    if (![basic, extra, deduct].every(Number.isFinite) || basic < 0 || extra < 0 || deduct < 0 || basic + extra < deduct) return res.status(400).json({ success: false, message: "Enter valid non-negative salary components; deductions cannot exceed gross pay." });
    const employee = await User.findOne({ _id: employeeId, role: { $in: STAFF_ROLES }, isActive: true });
    if (!employee) return res.status(404).json({ success: false, message: "Active employee not found." });
    const record = await PayrollRecord.create({ employee: employee._id, period, basicPay: basic, allowances: extra, deductions: deduct, netPay: Math.round((basic + extra - deduct) * 100) / 100, notes: String(notes).slice(0, 1000), createdBy: userId(req) });
    return res.status(201).json({ success: true, message: "Payroll record created.", record });
  } catch (error) { return sendError(res, error, "Unable to create payroll record."); }
};
exports.updatePayrollStatus = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const { status } = req.body || {};
    if (!PAYROLL_STATUSES.includes(status)) return res.status(400).json({ success: false, message: "Invalid payroll status." });
    if (status === "paid" && req.user?.role !== "admin") return res.status(403).json({ success: false, message: "Only an administrator can mark payroll as paid." });
    const record = await PayrollRecord.findByIdAndUpdate(req.params.id, { status, ...(status === "paid" ? { paidAt: new Date() } : {}) }, { new: true, runValidators: true }).populate("employee", "name email role");
    if (!record) return res.status(404).json({ success: false, message: "Payroll record not found." });
    return res.status(200).json({ success: true, record });
  } catch (error) { return sendError(res, error, "Unable to update payroll status."); }
};

// Staff attendance
exports.getStaffAttendance = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const filter = {};
    if (req.query.date) filter.date = { $gte: new Date(`${req.query.date}T00:00:00.000Z`), $lt: new Date(`${req.query.date}T23:59:59.999Z`) };
    if (req.query.employeeId && validId(req.query.employeeId)) filter.employee = req.query.employeeId;
    const records = await StaffAttendance.find(filter).populate("employee", "name email role").populate("markedBy", "name email").sort({ date: -1 }).limit(1000).lean();
    return res.status(200).json({ success: true, records });
  } catch (error) { return sendError(res, error, "Unable to load staff attendance."); }
};
exports.markStaffAttendance = async (req, res) => {
  try {
    if (!canManageStaff(req.user?.role)) return res.status(403).json({ success: false, message: "HR or administrator access is required." });
    const { employeeId, date, status, notes = "" } = req.body || {};
    if (!validId(employeeId) || !date || Number.isNaN(new Date(date).getTime()) || !["present", "absent", "late", "leave"].includes(status)) return res.status(400).json({ success: false, message: "Employee, date and valid attendance status are required." });
    const employee = await User.findOne({ _id: employeeId, role: { $in: STAFF_ROLES } });
    if (!employee) return res.status(404).json({ success: false, message: "Employee not found." });
    const start = new Date(`${String(date).slice(0, 10)}T00:00:00.000Z`);
    const record = await StaffAttendance.findOneAndUpdate({ employee: employee._id, date: start }, { $set: { status, notes: String(notes).slice(0, 500), markedBy: userId(req) } }, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }).populate("employee", "name email role");
    return res.status(200).json({ success: true, message: "Staff attendance saved.", record });
  } catch (error) { return sendError(res, error, "Unable to save staff attendance."); }
};

exports.getMyStaffAttendance = async (req, res) => {
  try {
    const records = await StaffAttendance.find({ employee: userId(req) }).populate("markedBy", "name email").sort({ date: -1 }).limit(180).lean();
    return res.json({ success: true, records });
  } catch (error) { return sendError(res, error, "Unable to load your attendance history."); }
};
exports.markMyStaffAttendance = async (req, res) => {
  try {
    if (!["teacher", "hr", "clerk", "principal"].includes(req.user?.role)) return res.status(403).json({ success: false, message: "This role cannot submit employee attendance." });
    const dateValue = String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateValue) || Number.isNaN(new Date(`${dateValue}T00:00:00.000Z`).getTime())) return res.status(400).json({ success: false, message: "Choose a valid attendance date." });
    const date = new Date(`${dateValue}T00:00:00.000Z`);
    const existing = await StaffAttendance.findOne({ employee: userId(req), date });
    if (existing) return res.status(409).json({ success: false, message: "Attendance has already been submitted for this date. If it is incorrect or missing, submit a regularization request." });
    const record = await StaffAttendance.create({ employee: userId(req), date, status: "present", notes: String(req.body?.workLocation || "").trim().slice(0, 500), markedBy: userId(req) });
    return res.status(201).json({ success: true, message: "Your attendance has been marked.", record });
  } catch (error) { return sendError(res, error, "Unable to mark your attendance."); }
};

// Document management. Small documents are stored as data URLs in MongoDB for the prototype.
exports.getDocuments = async (req, res) => {
  try {
    const isReviewer = canVerifyDocs(req.user?.role);
    const filter = isReviewer ? {} : { owner: userId(req) };
    const records = await DocumentRecord.find(filter).select("-fileData").populate("owner", "name email role").populate("reviewedBy", "name email").sort({ createdAt: -1 }).limit(500).lean();
    return res.status(200).json({ success: true, documents: records });
  } catch (error) { return sendError(res, error, "Unable to fetch documents."); }
};
exports.createDocument = async (req, res) => {
  try {
    const { title, category = "other", fileName, mimeType, fileData } = req.body || {};
    if (!String(title || "").trim() || !String(fileName || "").trim() || !DOC_MIME_TYPES.includes(mimeType) || typeof fileData !== "string" || !fileData.startsWith("data:")) return res.status(400).json({ success: false, message: "Title, file name, supported file type and file content are required." });
    if (!DOC_CATEGORIES.includes(category)) return res.status(400).json({ success: false, message: "Invalid document category." });
    const match = fileData.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match || match[1] !== mimeType) return res.status(400).json({ success: false, message: "Invalid document encoding." });
    const bufferSize = Buffer.from(match[2], "base64").length;
    if (bufferSize > 2 * 1024 * 1024) return res.status(413).json({ success: false, message: "Documents must be 2 MB or smaller." });
    const record = await DocumentRecord.create({ owner: userId(req), title: String(title).trim(), category, fileName: String(fileName).trim().slice(0,255), mimeType, fileData });
    return res.status(201).json({ success: true, message: "Document submitted for verification.", document: { ...record.toObject(), fileData: undefined } });
  } catch (error) { return sendError(res, error, "Unable to save the document."); }
};
exports.verifyDocument = async (req, res) => {
  try {
    if (!canVerifyDocs(req.user?.role)) return res.status(403).json({ success: false, message: "Document verification permission is required." });
    const { status, reviewNote = "" } = req.body || {};
    if (!validId(req.params.id) || !["verified", "rejected", "pending"].includes(status)) return res.status(400).json({ success: false, message: "Choose a valid document and verification status." });
    const record = await DocumentRecord.findByIdAndUpdate(req.params.id, { status, reviewNote: String(reviewNote).slice(0,1000), reviewedBy: userId(req), reviewedAt: new Date() }, { new: true, runValidators: true }).select("-fileData").populate("owner", "name email role");
    if (!record) return res.status(404).json({ success: false, message: "Document not found." });
    return res.status(200).json({ success: true, message: "Document status updated.", document: record });
  } catch (error) { return sendError(res, error, "Unable to update document status."); }
};
exports.downloadDocument = async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid document ID." });
    const record = await DocumentRecord.findById(req.params.id).select("+fileData");
    if (!record) return res.status(404).json({ success: false, message: "Document not found." });
    if (String(record.owner) !== String(userId(req)) && !canVerifyDocs(req.user?.role)) return res.status(403).json({ success: false, message: "You cannot access this document." });
    const match = record.fileData.match(/^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) return res.status(500).json({ success: false, message: "Stored document is invalid." });
    const buffer = Buffer.from(match[2], "base64");
    res.setHeader("Content-Type", record.mimeType);
    res.setHeader("Content-Disposition", `attachment; filename="${record.fileName.replace(/[\r\n"\\]/g, "_")}"`);
    return res.status(200).send(buffer);
  } catch (error) { return sendError(res, error, "Unable to download the document."); }
};

// Program expense claims. Requests are always submitted first; only HR can approve them.
exports.getExpenses = async (req, res) => {
  try {
    const role = req.user?.role;
    if (![...EXPENSE_SUBMITTER_ROLES, "hr", "admin"].includes(role)) {
      return res.status(403).json({ success: false, message: "You cannot view program expense claims." });
    }
    const filter = role === "hr" || role === "admin" ? {} : { employee: userId(req) };
    const claims = await ExpenseClaim.find(filter)
      .populate("employee", "name email role")
      .populate("reviewedBy", "name email role")
      .sort({ createdAt: -1 })
      .limit(500)
      .lean();
    return res.status(200).json({ success: true, claims });
  } catch (error) { return sendError(res, error, "Unable to fetch program expense claims."); }
};

exports.createExpense = async (req, res) => {
  try {
    const role = req.user?.role;
    if (!EXPENSE_SUBMITTER_ROLES.includes(role)) {
      return res.status(403).json({ success: false, message: "Only teachers, clerks, and the Principal can submit program expenses." });
    }
    const {
      programName,
      category = "school_program",
      description,
      amount,
      expenseDate,
      receiptUrl = "",
    } = req.body || {};
    const value = Number(amount);
    const categories = ["school_program", "travel", "supplies", "training", "communication", "maintenance", "other"];
    if (!String(programName || "").trim() || String(programName).trim().length > 180) {
      return res.status(400).json({ success: false, message: "A program or event name (maximum 180 characters) is required." });
    }
    if (!categories.includes(category)) {
      return res.status(400).json({ success: false, message: "Choose a valid expense category." });
    }
    if (!String(description || "").trim() || String(description).trim().length > 2000 || !Number.isFinite(value) || value <= 0 || value > 100000000 || !expenseDate || Number.isNaN(new Date(expenseDate).getTime())) {
      return res.status(400).json({ success: false, message: "Enter a description, a positive amount not exceeding ₹10 crore, and a valid expense date." });
    }
    const receipt = String(receiptUrl || "").trim();
    if (receipt && (receipt.length > 1000 || !/^https?:\/\//i.test(receipt))) {
      return res.status(400).json({ success: false, message: "Receipt URL must be a valid HTTP or HTTPS link." });
    }
    const claim = await ExpenseClaim.create({
      employee: userId(req),
      programName: String(programName).trim(),
      category,
      description: String(description).trim(),
      amount: Math.round(value * 100) / 100,
      expenseDate: new Date(expenseDate),
      receiptUrl: receipt,
      status: "submitted",
    });
    const populatedClaim = await ExpenseClaim.findById(claim._id).populate("employee", "name email role");
    return res.status(201).json({ success: true, message: "Program expense submitted to HR for approval.", claim: populatedClaim });
  } catch (error) { return sendError(res, error, "Unable to submit the program expense."); }
};

exports.reviewExpense = async (req, res) => {
  try {
    if (req.user?.role !== "hr") {
      return res.status(403).json({ success: false, message: "Only an HR account can approve or reject program expenses." });
    }
    if (!validId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid expense claim ID." });
    }
    const { status, reviewNote = "" } = req.body || {};
    if (!EXPENSE_STATUSES.includes(status) || typeof reviewNote !== "string" || reviewNote.length > 1000) {
      return res.status(400).json({ success: false, message: "Choose an allowed review status and a note under 1000 characters." });
    }
    const currentClaim = await ExpenseClaim.findById(req.params.id).select("status");
    if (!currentClaim) return res.status(404).json({ success: false, message: "Program expense claim not found." });

    const allowedPreviousStatuses = status === "reimbursed" ? ["approved"] : ["submitted"];
    if (!allowedPreviousStatuses.includes(currentClaim.status)) {
      return res.status(409).json({ success: false, message: `Cannot change an expense from ${currentClaim.status} to ${status}.` });
    }

    // Use the prior status in the update filter so two simultaneous HR actions
    // cannot overwrite one another or skip the approval workflow.
    const update = {
      status,
      reviewNote: reviewNote.trim(),
      reviewedBy: userId(req),
      reviewedAt: new Date(),
    };
    if (status === "reimbursed") update.reimbursedAt = new Date();

    const claim = await ExpenseClaim.findOneAndUpdate(
      { _id: req.params.id, status: { $in: allowedPreviousStatuses } },
      { $set: update },
      { new: true, runValidators: true }
    )
      .populate("employee", "name email role")
      .populate("reviewedBy", "name email role");

    if (!claim) {
      const latestClaim = await ExpenseClaim.findById(req.params.id).select("status");
      if (!latestClaim) return res.status(404).json({ success: false, message: "Program expense claim not found." });
      return res.status(409).json({ success: false, message: `This expense was already changed to ${latestClaim.status}. Refresh the list before trying again.` });
    }

    return res.status(200).json({ success: true, message: status === "reimbursed" ? "Expense marked as reimbursed." : `Expense ${status} by HR.`, claim });
  } catch (error) { return sendError(res, error, "Unable to review the program expense."); }
};

// School notices
exports.getNotices = async (req, res) => {
  try {
    const role = req.user?.role;
    const filter = ["admin", "principal", "hr", "clerk"].includes(role)
      ? (req.query.status ? { status: req.query.status } : {})
      : { status: "published", audience: { $in: ["all", role] } };
    const notices = await Notice.find(filter).populate("createdBy", "name role").sort({ publishedAt: -1 }).limit(300).lean();
    return res.status(200).json({ success: true, notices });
  } catch (error) { return sendError(res, error, "Unable to fetch notices."); }
};
exports.createNotice = async (req, res) => {
  try {
    const role = req.user?.role;
    if (!["admin", "principal", "hr", "clerk", "teacher"].includes(role)) return res.status(403).json({ success: false, message: "You cannot publish school notices." });
    const { title, body, audience = ["all"], priority = "normal", status = "published" } = req.body || {};
    if (!String(title || "").trim() || !String(body || "").trim()) return res.status(400).json({ success: false, message: "Notice title and message are required." });
    const roles = Array.isArray(audience) ? [...new Set(audience)] : ["all"];
    if (!roles.length || roles.some((item) => !["all", "admin", "principal", "hr", "clerk", "teacher", "student", "parent"].includes(item))) return res.status(400).json({ success: false, message: "Invalid notice audience." });
    if (!["draft", "published"].includes(status) || !["normal", "important", "urgent"].includes(priority)) return res.status(400).json({ success: false, message: "Invalid notice status or priority." });
    const notice = await Notice.create({ title: String(title).trim(), body: String(body).trim(), audience: roles, priority, status, publishedAt: status === "published" ? new Date() : null, createdBy: userId(req) });
    let emailNotifications = { sent: 0, failed: 0, skipped: 0 };
    if (status === "published") {
      const roleFilter = roles.includes("all") ? { role: { $in: ["admin", "principal", "hr", "clerk", "teacher", "student", "parent"] } } : { role: { $in: roles } };
      const recipients = await User.find({ ...roleFilter, isActive: true, email: { $exists: true, $ne: "" } }).select("email").lean();
      const outcomes = await Promise.allSettled(recipients.map((recipient) => sendEmail({ to: recipient.email, subject: `School notice: ${notice.title}`, text: notice.body, html: `<h2>${escapeHtml(notice.title)}</h2><p>${escapeHtml(notice.body).replace(/\n/g, "<br>")}</p>` })));
      emailNotifications = { sent: outcomes.filter((o) => o.status === "fulfilled").length, failed: outcomes.filter((o) => o.status === "rejected").length, skipped: recipients.length === 0 ? 1 : 0 };
    }
    return res.status(201).json({ success: true, message: "Notice saved.", notice, emailNotifications });
  } catch (error) { return sendError(res, error, "Unable to publish the notice."); }
};

