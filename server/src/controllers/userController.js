const User = require("../models/user");
const Student = require("../models/student");
const bcrypt = require("bcryptjs");

const getMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId).select("name email loginId role isActive staffProfile createdAt").lean();
    if (!user || user.deletedAt) return res.status(404).json({ success: false, message: "Account not found." });
    let studentProfile = null;
    if (user.role === "student") {
      studentProfile = await Student.findOne({ user: user._id }).select("admissionNumber dateOfBirth gender phone address bloodGroup emergencyContact className section academicYear rollNumber profilePhoto").lean();
    }
    return res.status(200).json({ success: true, user, studentProfile });
  } catch (error) { return res.status(500).json({ success: false, message: "Unable to load your profile." }); }
};

const updateMyProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.userId);
    if (!user || user.deletedAt) return res.status(404).json({ success: false, message: "Account not found." });

    if (req.body?.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 120) return res.status(400).json({ success: false, message: "Name must contain 1 to 120 characters." });
      user.name = name;
    }

    if (user.role === "student") {
      const student = await Student.findOne({ user: user._id });
      if (student) {
        if (req.body?.phone !== undefined) student.phone = String(req.body.phone).trim().slice(0, 40);
        if (req.body?.address !== undefined) student.address = String(req.body.address).trim().slice(0, 500);
        if (req.body?.emergencyContact !== undefined) student.emergencyContact = String(req.body.emergencyContact).trim().slice(0, 100);
        if (req.body?.bloodGroup !== undefined) student.bloodGroup = String(req.body.bloodGroup).trim().slice(0, 10);
        if (req.body?.profilePhoto !== undefined) student.profilePhoto = String(req.body.profilePhoto).trim();
        await student.save();
      }
    } else {
      if (req.body?.phone !== undefined) user.staffProfile.phone = String(req.body.phone).trim().slice(0, 40);
      if (req.body?.address !== undefined) user.staffProfile.address = String(req.body.address).trim().slice(0, 500);
      if (req.body?.emergencyContact !== undefined) user.staffProfile.emergencyContact = String(req.body.emergencyContact).trim().slice(0, 100);
      if (req.body?.gender !== undefined && ["male", "female", "other", ""].includes(req.body.gender)) user.staffProfile.gender = req.body.gender;
    }

    await user.save();
    return getMyProfile({ ...req, user: req.user }, res);
  } catch (error) { return res.status(400).json({ success: false, message: error.message || "Unable to update your profile." }); }
};

const changeMyPassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: "Current password and new password are required." });
    }
    if (newPassword.length < 8 || newPassword.length > 128) {
      return res.status(400).json({ success: false, message: "New password must be between 8 and 128 characters." });
    }
    const user = await User.findById(req.user.userId).select("+password");
    if (!user || user.deletedAt) return res.status(404).json({ success: false, message: "Account not found." });

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: "Incorrect current password." });
    }

    user.password = await bcrypt.hash(newPassword, 12);
    await user.save();
    return res.status(200).json({ success: true, message: "Password updated successfully." });
  } catch (error) {
    return res.status(500).json({ success: false, message: "Unable to change password." });
  }
};

const getAdminData = async (req, res) => res.status(200).json({ success: true, message: "Welcome to the admin area", user: req.user });
module.exports = { getMyProfile, updateMyProfile, changeMyPassword, getAdminData };
