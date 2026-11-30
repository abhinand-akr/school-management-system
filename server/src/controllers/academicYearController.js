const AcademicYear = require("../models/academicYear");
exports.listAcademicYears = async (req, res) => {
  try { const rows = await AcademicYear.find().sort({ startDate: -1 }); return res.json({ success: true, academicYears: rows }); }
  catch (e) { return res.status(500).json({ success: false, message: "Unable to load academic years." }); }
};
exports.createAcademicYear = async (req, res) => {
  try { const { name, startDate, endDate } = req.body; if (!/^\d{4}-\d{4}$/.test(String(name || "")) || !startDate || !endDate || new Date(endDate) <= new Date(startDate)) return res.status(400).json({ success: false, message: "Provide a valid year name, start date and end date." });
    const year = await AcademicYear.create({ name, startDate, endDate, createdBy: req.user.userId }); return res.status(201).json({ success: true, academicYear: year });
  } catch (e) { return res.status(e.code === 11000 ? 409 : 400).json({ success: false, message: e.code === 11000 ? "Academic year already exists." : "Unable to create academic year." }); }
};
exports.setCurrentAcademicYear = async (req, res) => {
  try { const year = await AcademicYear.findById(req.params.id); if (!year) return res.status(404).json({ success: false, message: "Academic year not found." });
    await AcademicYear.updateMany({ status: "current" }, { $set: { status: "completed" } }); year.status = "current"; await year.save(); return res.json({ success: true, academicYear: year });
  } catch (e) { return res.status(500).json({ success: false, message: "Unable to update current academic year." }); }
};
