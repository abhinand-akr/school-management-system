
const User = require("../models/user");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const crypto = require("crypto");
const { sendEmail } = require("../services/emailService");
const UserSession = require("../models/userSession");

// Roles supported by the current User model.
// "admin" is intentionally excluded from user creation and role
// changes through this controller to avoid granting admin access.
const MANAGEABLE_ROLES = [
    "principal",
    "teacher",
    "student",
    "parent",
    "hr",
    "clerk",
];

// Create a user account
const createUser = async (req, res) => {
    try {
        const { name, email, password, role, staffProfile = {} } = req.body;

        if (!name?.trim() || !email?.trim() || !role) {
            return res.status(400).json({
                success: false,
                message: "Name, email and role are required",
            });
        }


        if (
            typeof email !== "string" ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
        ) {
            return res.status(400).json({
                success: false,
                message: "Please provide a valid email address",
            });
        }

        const normalizedRole =
            typeof role === "string"
                ? role.trim().toLowerCase()
                : "";

        if (!MANAGEABLE_ROLES.includes(normalizedRole)) {
            return res.status(400).json({
                success: false,
                message:
                    "Invalid role. Allowed roles: principal, teacher, student, parent, hr, clerk",
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        const existingUser = await User.findOne({
            email: normalizedEmail,
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "A user with this email already exists",
            });
        }

        if (!["principal", "teacher", "hr", "clerk"].includes(normalizedRole)) return res.status(400).json({ success: false, message: "Only staff and teacher accounts can be created in this workspace." });
        const rawActivationToken = crypto.randomBytes(32).toString("hex");
        const generatedPassword = `Invite-${crypto.randomBytes(24).toString("hex")}`;
        const profile = { ...staffProfile };
        if (!profile.employeeId) profile.employeeId = `EMP-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
        const user = await User.create({
            name: name.trim(), email: normalizedEmail, loginId: profile.employeeId,
            password: await bcrypt.hash(generatedPassword, 12), role: normalizedRole, isActive: false, activationPending: true,
            accountActivationToken: crypto.createHash("sha256").update(rawActivationToken).digest("hex"),
            accountActivationExpires: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            ...( ["teacher", "hr", "clerk", "principal"].includes(normalizedRole) ? { staffProfile: profile } : {} ),
        });
        const clientUrl = String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
        const activationUrl = `${clientUrl}/?activateToken=${encodeURIComponent(rawActivationToken)}`;
        try { await sendEmail({ to: normalizedEmail, subject: "Activate your School Management System account", text: `Hello ${name.trim()}, your Login ID is ${user.loginId}. Activate your account and create your password within 7 days: ${activationUrl}`, html: `<p>Hello ${String(name.trim()).replace(/[&<>"']/g, "")},</p><p>Activate your account and create your password:</p><p><a href="${activationUrl}">Activate account / Create password</a></p>` }); }
        catch (mailError) { console.error("Staff activation email failed:", mailError.message); }

        return res.status(201).json({
            success: true,
            message: "Account created. An activation link has been sent to the registered email address.",
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                loginId: user.loginId,
                role: user.role,
                isActive: user.isActive,
                activationPending: user.activationPending,
            },
        });
    } catch (error) {
        console.error("Create user error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A user with this email already exists",
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating user",
        });
    }
};

// Get all user accounts
const getUsers = async (req, res) => {
    try {
        const users = await User.find({ deletedAt: null })
            .select("-password")
            .sort({ createdAt: -1 });

        return res.status(200).json({
            success: true,
            count: users.length,
            users,
        });
    } catch (error) {
        console.error("Get users error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching users",
        });
    }
};

// Get one user account
const getUserById = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findById(req.params.id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        return res.status(200).json({
            success: true,
            user,
        });
    } catch (error) {
        console.error("Get user error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching user",
        });
    }
};

// Update a user's name, email, or role
const updateUser = async (req, res) => {
    try {
        const { name, email, role, staffProfile } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findById(req.params.id);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found",
            });
        }

        // Prevent changing the account through this endpoint in a
        // way that grants or modifies administrator privileges.
        if (user.role === "admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator accounts cannot be edited through this endpoint",
            });
        }

        if (name !== undefined) {
            if (typeof name !== "string" || !name.trim()) {
                return res.status(400).json({
                    success: false,
                    message: "Name must be a non-empty string",
                });
            }

            user.name = name.trim();
        }

        if (email !== undefined) {
            if (
                typeof email !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
            ) {
                return res.status(400).json({
                    success: false,
                    message: "Please provide a valid email address",
                });
            }

            user.email = email.toLowerCase().trim();
        }

        if (role !== undefined) {
            const normalizedRole =
                typeof role === "string"
                    ? role.trim().toLowerCase()
                    : "";

            if (!MANAGEABLE_ROLES.includes(normalizedRole)) {
                return res.status(400).json({
                    success: false,
                    message:
                        "Invalid role. Allowed roles: principal, teacher, student, parent, hr, clerk",
                });
            }

            user.role = normalizedRole;
        }
        if (staffProfile && typeof staffProfile === "object" && ["teacher", "principal", "hr", "clerk"].includes(user.role)) {
            const allowedProfileFields = ["phone", "gender", "dateOfBirth", "address", "designation", "joiningDate", "employmentType", "qualification", "experienceYears", "emergencyContact", "employeeId"];
            for (const field of allowedProfileFields) if (staffProfile[field] !== undefined) user.staffProfile[field] = staffProfile[field];
        }

        const updatedUser = await user.save();

        return res.status(200).json({
            success: true,
            message: "User updated successfully",
            user: {
                id: updatedUser._id,
                name: updatedUser.name,
                email: updatedUser.email,
                role: updatedUser.role,
                isActive: updatedUser.isActive,
            },
        });
    } catch (error) {
        console.error("Update user error:", error);

        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "A user with this email already exists",
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while updating user",
        });
    }
};

// Activate or deactivate a user account
const updateUserStatus = async (req, res) => {
    try {
        const { isActive } = req.body;

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        if (typeof isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "isActive must be true or false",
            });
        }

        const user = await User.findById(req.params.id);

        if (!user || user.deletedAt) return res.status(404).json({ success: false, message: "User not found." });

        if (user.role === "admin") {
            return res.status(403).json({
                success: false,
                message: "Administrator accounts cannot be deactivated through this endpoint",
            });
        }

        if (isActive && user.activationPending) return res.status(400).json({ success: false, message: "This account must be activated by its owner using the email activation link." });
        user.isActive = isActive;
        if (!isActive) { user.activationPending = false; user.accountActivationToken = undefined; user.accountActivationExpires = undefined; await UserSession.updateMany({ user: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } }); }

        await user.save();

        return res.status(200).json({
            success: true,
            message: `User ${isActive ? "activated" : "deactivated"} successfully`,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive,
            },
        });
    } catch (error) {
        console.error("Update user status error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while updating user status",
        });
    }
};

const deleteUserAccount = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ success: false, message: "Invalid user ID." });
        if (String(req.params.id) === String(req.user.userId)) return res.status(400).json({ success: false, message: "You cannot delete your own administrator account." });
        const user = await User.findById(req.params.id);
        if (!user || user.deletedAt) return res.status(404).json({ success: false, message: "Account not found." });
        user.isActive = false;
        user.deletedAt = new Date();
        user.activationPending = false;
        user.accountActivationToken = undefined;
        user.accountActivationExpires = undefined;
        user.loginOtpHash = undefined;
        user.loginOtpExpires = undefined;
        user.password = await bcrypt.hash(`Deleted-${crypto.randomBytes(32).toString("hex")}`, 12);
        await user.save();
        await UserSession.updateMany({ user: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
        return res.status(200).json({ success: true, message: "Account deleted and access revoked. Historical records have been preserved." });
    } catch (error) {
        console.error("Delete account error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to delete account." });
    }
};

module.exports = {
    createUser,
    deleteUserAccount,
    getUsers,
    getUserById,
    updateUser,
    updateUserStatus,
};
