const mongoose = require("mongoose");
const Regularization = require("../models/attendanceRegularization");
const StaffAttendance = require("../models/staffAttendance");

exports.createRequest = async (req, res) => {
  try {
    const { date, requestedStatus, reason, workLocation = "", checkInTime = "", checkOutTime = "" } = req.body || {};
    if (!date || Number.isNaN(new Date(date).getTime()) || !["present", "absent", "late", "leave"].includes(requestedStatus) || !String(reason || "").trim()) return res.status(400).json({ success: false, message: "Date, requested status and reason are required." });
    const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;
    if ((checkInTime && !timePattern.test(checkInTime)) || (checkOutTime && !timePattern.test(checkOutTime)) || (checkInTime && checkOutTime && checkOutTime <= checkInTime)) return res.status(400).json({ success: false, message: "Enter valid check-in and check-out times." });
    const record = await Regularization.create({ employee: req.user.userId, date: new Date(date), requestedStatus, reason: String(reason).trim(), workLocation: String(workLocation).trim().slice(0,200), checkInTime, checkOutTime });
    return res.status(201).json({ success: true, request: record, message: "Attendance regularization request submitted." });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to submit regularization request." }); }
};
exports.getRequests = async (req, res) => {
  try {
    const filter = ["admin", "hr", "principal"].includes(req.user.role) ? {} : { employee: req.user.userId };
    const requests = await Regularization.find(filter).populate("employee", "name email role").populate("reviewedBy", "name email").sort({ createdAt: -1 });
    return res.json({ success: true, requests });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to load regularization requests." }); }
};
exports.reviewRequest = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid request ID." });
    const { status, reviewNote = "" } = req.body || {};
    if (!["approved", "rejected"].includes(status)) return res.status(400).json({ success: false, message: "Choose approved or rejected." });
    const request = await Regularization.findById(req.params.id);
    if (!request) return res.status(404).json({ success: false, message: "Request not found." });
    if (request.status !== "pending") return res.status(409).json({ success: false, message: "This request has already been reviewed." });
    const employee = await require("../models/user").findById(request.employee).select("role");
    const allowedReviewer = req.user.role === "admin" || (employee?.role === "teacher" ? req.user.role === "principal" : ["hr", "principal"].includes(req.user.role));
    if (!allowedReviewer) return res.status(403).json({ success: false, message: employee?.role === "teacher" ? "Only the Principal can review teacher regularization." : "Only HR or the Principal can review staff regularization." });
    if (String(request.employee) === String(req.user.userId)) return res.status(403).json({ success: false, message: "You cannot approve your own request." });
    request.status = status; request.reviewedBy = req.user.userId; request.reviewedAt = new Date(); request.reviewNote = String(reviewNote).slice(0, 1000);
    await request.save();
    if (status === "approved") {
      await StaffAttendance.findOneAndUpdate({ employee: request.employee, date: request.date }, { $set: { status: request.requestedStatus, notes: `Regularization approved: ${request.reason}`, workLocation: request.workLocation || "", checkInTime: request.checkInTime || "", checkOutTime: request.checkOutTime || "", markedBy: req.user.userId } }, { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true });
    }
    return res.json({ success: true, message: `Attendance regularization ${status}.`, request });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to review regularization request." }); }
};
