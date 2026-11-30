
const Student = require("../models/student");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { sendEmail } = require("../services/emailService");
const User = require("../models/user");
const mongoose = require("mongoose");
const Class = require("../models/class");
const Attendance = require("../models/attendance");
const ExamResult = require("../models/examResult");
const AssignmentSubmission = require("../models/assignmentSubmission");

// Create a student profile

const registerStudent = async (req, res) => {
    let createdStudentUser = null;
    let createdParentUser = null;
    try {
        const { name, email, password, dateOfBirth, gender, phone = "", address = "", parentName = "", parentEmail = "", parentPhone = "", guardianRelationship = "guardian", classId, sectionId, academicYear, bloodGroup = "", permanentAddress = "", emergencyContact = "", previousSchool = "", previousClass = "", rollNumber = "", documents = [] } = req.body || {};
        const normalizedEmail = String(email || "").trim().toLowerCase();
        const normalizedGender = String(gender || "").trim().toLowerCase();
        if (!String(name || "").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || !String(parentName || "").trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(parentEmail || "").trim()) || !dateOfBirth || !["male", "female", "other"].includes(normalizedGender) || !mongoose.isValidObjectId(classId) || !mongoose.isValidObjectId(sectionId) || !/^\d{4}-\d{4}$/.test(String(academicYear || ""))) {
            return res.status(400).json({ success: false, message: "Complete student name, student email, parent/guardian name and email, date of birth, gender, class, section and academic year." });
        }
        if (await User.findOne({ email: normalizedEmail })) return res.status(409).json({ success: false, message: "Student email is already registered." });
        if (!Array.isArray(documents) || documents.length > 3 || documents.some((doc) => !doc || typeof doc.name !== "string" || typeof doc.url !== "string" || !/^data:(application\/pdf|image\/(jpeg|png));base64,[A-Za-z0-9+/=]+$/.test(doc.url) || Buffer.from(doc.url.split(",")[1] || "", "base64").length > 2 * 1024 * 1024)) return res.status(400).json({ success: false, message: "Optional documents must be PDF, JPEG or PNG files up to 2 MB each (maximum 3 files)." });
        if (String(parentEmail || "").trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(parentEmail).trim())) return res.status(400).json({ success: false, message: "Enter a valid parent email address." });
        const schoolClass = await Class.findById(classId);
        const section = schoolClass?.sections.id(sectionId);
        if (!schoolClass || schoolClass.status !== "active" || schoolClass.academicYear !== academicYear || !section) return res.status(400).json({ success: false, message: "Select a valid active class, section and academic year." });
        const currentCount = await Student.countDocuments({ classId, sectionId, status: "active" });
        if (currentCount >= section.capacity) return res.status(409).json({ success: false, message: "Selected section has reached capacity." });
        const studentActivationToken = crypto.randomBytes(32).toString("hex");
        const studentLoginId = `STU-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
        const studentUser = await User.create({ name: String(name).trim(), email: normalizedEmail, loginId: studentLoginId, password: await bcrypt.hash(`Invite-${crypto.randomBytes(24).toString("hex")}`, 12), role: "student", isActive: false, activationPending: true, accountActivationToken: crypto.createHash("sha256").update(studentActivationToken).digest("hex"), accountActivationExpires: new Date(Date.now() + 7 * 86400000) });
        createdStudentUser = studentUser._id;
        let parentAccount = null;
        if (String(parentEmail || "").trim()) {
            const normalizedParentEmail = String(parentEmail).trim().toLowerCase();
            parentAccount = await User.findOne({ email: normalizedParentEmail });
            if (parentAccount && parentAccount.role !== "parent") { await User.findByIdAndDelete(createdStudentUser); createdStudentUser = null; return res.status(409).json({ success: false, message: "Parent email is already used by a different account type." }); }
            if (parentAccount && !parentAccount.isActive && !parentAccount.activationPending) { await User.findByIdAndDelete(createdStudentUser); createdStudentUser = null; return res.status(409).json({ success: false, message: "The existing parent account is deactivated. Ask the administrator to reactivate it before linking." }); }
            let parentActivationToken = null;
            if (!parentAccount) {
                parentActivationToken = crypto.randomBytes(32).toString("hex");
                parentAccount = await User.create({ name: String(parentName).trim(), email: normalizedParentEmail, loginId: `PAR-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`, password: await bcrypt.hash(`Invite-${crypto.randomBytes(24).toString("hex")}`, 12), role: "parent", staffProfile: { phone: parentPhone, designation: "Parent / Guardian" }, isActive: false, activationPending: true, accountActivationToken: crypto.createHash("sha256").update(parentActivationToken).digest("hex"), accountActivationExpires: new Date(Date.now() + 7 * 86400000) });
                createdParentUser = parentAccount._id;
            } else if (!parentAccount.isActive) {
                parentActivationToken = crypto.randomBytes(32).toString("hex");
                parentAccount.accountActivationToken = crypto.createHash("sha256").update(parentActivationToken).digest("hex");
                parentAccount.accountActivationExpires = new Date(Date.now() + 7 * 86400000);
                await parentAccount.save();
            }
            const clientUrl = String(process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, "");
            if (parentActivationToken) {
                try { await sendEmail({ to: normalizedParentEmail, subject: "Activate your School Parent Portal", text: `Your parent account is linked to ${String(name).trim()}. Login ID: ${parentAccount.loginId || normalizedParentEmail}. Set your password within 7 days: ${clientUrl}/?activateToken=${encodeURIComponent(parentActivationToken)}` }); }
                catch (mailError) { console.error("Parent invitation email failed:", mailError.message); }
            }
            try { await sendEmail({ to: normalizedEmail, subject: "Activate your Student Portal", text: `Hello ${String(name).trim()}, your student account has been created. Login ID: ${studentUser.loginId}. Set your password within 7 days: ${clientUrl}/?activateToken=${encodeURIComponent(studentActivationToken)}` }); }
            catch (mailError) { console.error("Student invitation email failed:", mailError.message); }
        }
        const admissionNumber = `STU-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
        const student = await Student.create({ user: studentUser._id, admissionNumber, dateOfBirth, gender: normalizedGender, phone, address, permanentAddress: permanentAddress || address, emergencyContact: emergencyContact || parentPhone || phone, bloodGroup, previousSchool, previousClass, rollNumber, documents: documents.map((doc) => ({ name: String(doc.name).slice(0, 180), url: doc.url })), classId: schoolClass._id, sectionId: section._id, className: schoolClass.name, section: section.name, academicYear, ...(parentAccount ? { parent: parentAccount._id, guardians: [{ user: parentAccount._id, relationship: guardianRelationship, isPrimary: true }] } : {}) });
        const populated = await Student.findById(student._id).populate("user", "name email loginId role activationPending").populate("parent", "name email loginId isActive").populate("guardians.user", "name email");
        return res.status(201).json({ success: true, message: "Student and parent accounts created. Activation links have been sent to their registered email addresses.", student: populated, parentInvitationSent: Boolean(createdParentUser) });
    } catch (error) {
        if (createdStudentUser) await User.findByIdAndDelete(createdStudentUser).catch(() => {});
        if (createdParentUser) await User.findByIdAndDelete(createdParentUser).catch(() => {});
        if (error.code === 11000) return res.status(409).json({ success: false, message: "Duplicate email or admission number." });
        console.error("Register student error:", error);
        return res.status(400).json({ success: false, message: error.message || "Unable to register student." });
    }
};

const createStudent = async (req, res) => {
    try {
        const {
            userId,
            admissionNumber,
            dateOfBirth,
            gender,
            phone,
            address,
            parent,
            className,
            section,
            academicYear,
            bloodGroup,
            profilePhoto,
            permanentAddress,
            emergencyContact,
            previousSchool,
            previousClass,
            rollNumber,
            guardians = [],
        } = req.body;

        // Normalize gender input.
        // Examples: "Male", "MALE", " male " become "male".
        const normalizedGender =
            typeof gender === "string"
                ? gender.trim().toLowerCase()
                : "";

        if (
            !userId ||
            !admissionNumber ||
            !dateOfBirth ||
            !normalizedGender ||
            !className ||
            !section ||
            !academicYear
        ) {
            return res.status(400).json({
                success: false,
                message:
                    "userId, admissionNumber, dateOfBirth, gender, className, section and academicYear are required",
            });
        }

        // Validate gender against the Student model enum.
        if (!["male", "female", "other"].includes(normalizedGender)) {
            return res.status(400).json({
                success: false,
                message: "Gender must be male, female, or other",
            });
        }

        // Validate the associated user account.
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID",
            });
        }

        const user = await User.findById(userId);

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User account not found",
            });
        }

        if (user.role !== "student") {
            return res.status(400).json({
                success: false,
                message: "The selected user is not a student",
            });
        }

        // Prevent duplicate student profiles and admission numbers.
        const existingStudent = await Student.findOne({
            $or: [
                { user: userId },
                { admissionNumber: admissionNumber.trim() },
            ],
        });

        if (existingStudent) {
            return res.status(409).json({
                success: false,
                message:
                    "Student profile or admission number already exists",
            });
        }

        // Create the student profile using normalized gender.
        const student = await Student.create({
            user: userId,
            admissionNumber: admissionNumber.trim(),
            dateOfBirth,
            gender: normalizedGender,
            phone,
            address,
            parent,
            className,
            section,
            academicYear,
            bloodGroup,
            profilePhoto,
            permanentAddress,
            emergencyContact,
            previousSchool,
            previousClass,
            rollNumber,
            guardians,
        });

        const populatedStudent = await Student.findById(student._id)
            .populate("user", "name email role")
            .populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email");

        return res.status(201).json({
            success: true,
            message: "Student created successfully",
            student: populatedStudent,
        });
    } catch (error) {
        console.error("Create student error:", error);

        // Return a validation error instead of a generic server error
        // when Mongoose rejects the submitted data.
        if (error.name === "ValidationError") {
            return res.status(400).json({
                success: false,
                message: error.message,
            });
        }

        return res.status(500).json({
            success: false,
            message: "Server error while creating student",
        });
    }
};

// Get all students
const getStudents = async (req, res) => {
    try {
        const students = (await Student.find()
            .populate("user", "name email loginId role isActive activationPending deletedAt")
            .populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email")
            .populate("classId", "name academicYear sections")
            .sort({ createdAt: -1 })).filter((student) => student.user && !student.user.deletedAt);

        return res.status(200).json({
            success: true,
            count: students.length,
            students,
        });
    } catch (error) {
        console.error("Get students error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching students",
        });
    }
};

// Get one student by ID
const getStudentById = async (req, res) => {
    try {
        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID",
            });
        }

        const student = await Student.findById(req.params.id)
            .populate("user", "name email loginId role isActive activationPending")
            .populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email");

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        return res.status(200).json({
            success: true,
            student,
        });
    } catch (error) {
        console.error("Get student error:", error);

        return res.status(500).json({
            success: false,
            message: "Server error while fetching student",
        });
    }
};

// Assign a student to a class and section
const assignStudentClass = async (req, res) => {
    try {
        const { classId, sectionId } = req.body;

        if (!classId || !sectionId) {
            return res.status(400).json({
                success: false,
                message: "Class ID and section ID are required",
            });
        }

        if (
            !mongoose.Types.ObjectId.isValid(classId) ||
            !mongoose.Types.ObjectId.isValid(sectionId)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid class ID or section ID",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid student ID",
            });
        }

        const student = await Student.findById(req.params.id);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student not found",
            });
        }

        const classRecord = await Class.findById(classId);

        if (!classRecord) {
            return res.status(404).json({
                success: false,
                message: "Class not found",
            });
        }

        if (classRecord.status !== "active") {
            return res.status(400).json({
                success: false,
                message: "Cannot assign a student to an inactive class",
            });
        }

        const selectedSection = classRecord.sections.id(sectionId);

        if (!selectedSection) {
            return res.status(400).json({
                success: false,
                message: "Section does not belong to the selected class",
            });
        }

        const enrolledCount = await Student.countDocuments({
            classId: classRecord._id,
            sectionId: selectedSection._id,
            status: "active",
            _id: { $ne: student._id },
        });

        if (enrolledCount >= selectedSection.capacity) {
            return res.status(409).json({
                success: false,
                message: "This section has reached its student capacity",
            });
        }

        student.promotionHistory = student.promotionHistory || [];
        student.promotionHistory.push({ fromClass: student.className, fromSection: student.section, fromAcademicYear: student.academicYear, toClass: classRecord.name, toSection: selectedSection.name, toAcademicYear: classRecord.academicYear, promotedBy: req.user.userId, promotedAt: new Date() });
        student.classId = classRecord._id;
        student.sectionId = selectedSection._id;

        // Keep the existing student fields synchronized.
        student.className = classRecord.name;
        student.section = selectedSection.name;
        student.academicYear = classRecord.academicYear;

        await student.save();

        const updatedStudent = await Student.findById(student._id)
            .populate("user", "name email role")
            .populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email")
            .populate("classId", "name academicYear sections");

        return res.status(200).json({
            success: true,
            message: "Student assigned to class successfully",
            student: updatedStudent,
        });
    } catch (error) {
        console.error("Assign student class error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to assign student to class",
        });
    }
};


const getStudentProgressCard = async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({ success: false, message: "Invalid student ID." });
        }

        const student = await Student.findById(id)
            .populate("user", "name email isActive")
            .populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email")
            .populate("classId", "name academicYear sections")
            .lean();

        if (!student) {
            return res.status(404).json({ success: false, message: "Student not found." });
        }

        const [attendanceRows, examResults, assignmentSubmissions] = await Promise.all([
            Attendance.aggregate([
                { $match: { studentId: student._id } },
                { $group: {
                    _id: null,
                    total: { $sum: 1 },
                    present: { $sum: { $cond: [{ $eq: ["$status", "present"] }, 1, 0] } },
                    absent: { $sum: { $cond: [{ $eq: ["$status", "absent"] }, 1, 0] } },
                    late: { $sum: { $cond: [{ $eq: ["$status", "late"] }, 1, 0] } },
                    excused: { $sum: { $cond: [{ $eq: ["$status", "excused"] }, 1, 0] } },
                } },
            ]),
            ExamResult.find({ studentId: student._id })
                .populate({ path: "examId", select: "title examDate totalMarks passingMarks resultsPublished subjectId", populate: { path: "subjectId", select: "name code" } })
                .sort({ updatedAt: -1 })
                .lean(),
            AssignmentSubmission.find({ studentId: student._id, status: "graded" })
                .populate({ path: "assignmentId", select: "title dueDate totalMarks subjectId", populate: { path: "subjectId", select: "name code" } })
                .sort({ gradedAt: -1, updatedAt: -1 })
                .lean(),
        ]);

        const attendance = attendanceRows[0] || { total: 0, present: 0, absent: 0, late: 0, excused: 0 };
        const validExamResults = examResults.filter((item) => item.examId && Number(item.examId.totalMarks) > 0);
        const examScored = validExamResults.reduce((sum, item) => sum + Number(item.marksObtained || 0), 0);
        const examPossible = validExamResults.reduce((sum, item) => sum + Number(item.examId.totalMarks || 0), 0);
        const validAssignmentResults = assignmentSubmissions.filter((item) => item.assignmentId && Number(item.assignmentId.totalMarks) > 0 && Number.isFinite(Number(item.marksAwarded)));
        const assignmentScored = validAssignmentResults.reduce((sum, item) => sum + Number(item.marksAwarded || 0), 0);
        const assignmentPossible = validAssignmentResults.reduce((sum, item) => sum + Number(item.assignmentId.totalMarks || 0), 0);

        return res.status(200).json({
            success: true,
            progressCard: {
                student,
                summary: {
                    attendance: {
                        total: attendance.total,
                        present: attendance.present,
                        absent: attendance.absent,
                        late: attendance.late,
                        excused: attendance.excused,
                        percentage: attendance.total ? Math.round((attendance.present / attendance.total) * 1000) / 10 : null,
                    },
                    examinations: {
                        count: validExamResults.length,
                        marksObtained: examScored,
                        totalMarks: examPossible,
                        averagePercentage: examPossible ? Math.round((examScored / examPossible) * 1000) / 10 : null,
                    },
                    assignments: {
                        count: validAssignmentResults.length,
                        marksAwarded: assignmentScored,
                        totalMarks: assignmentPossible,
                        averagePercentage: assignmentPossible ? Math.round((assignmentScored / assignmentPossible) * 1000) / 10 : null,
                    },
                },
                examResults,
                assignmentResults: assignmentSubmissions,
                generatedAt: new Date(),
            },
        });
    } catch (error) {
        console.error("Get student progress card error:", error);
        return res.status(500).json({ success: false, message: "Unable to generate the student progress card." });
    }
};


const promoteStudent = async (req, res) => {
    try {
        const { classId, sectionId, academicYear } = req.body || {};
        if (!mongoose.isValidObjectId(req.params.id) || !mongoose.isValidObjectId(classId) || !mongoose.isValidObjectId(sectionId) || !/^\d{4}-\d{4}$/.test(String(academicYear || ""))) {
            return res.status(400).json({ success: false, message: "Provide a valid student, target class, section and academic year." });
        }
        const [student, targetClass] = await Promise.all([Student.findById(req.params.id), Class.findById(classId)]);
        if (!student) return res.status(404).json({ success: false, message: "Student not found." });
        if (!targetClass || targetClass.status !== "active" || targetClass.academicYear !== academicYear) return res.status(400).json({ success: false, message: "The target class must be active for the selected academic year." });
        const targetSection = targetClass.sections.id(sectionId);
        if (!targetSection) return res.status(400).json({ success: false, message: "Selected section does not belong to the target class." });
        const enrolledCount = await Student.countDocuments({ classId: targetClass._id, sectionId: targetSection._id, status: "active", _id: { $ne: student._id } });
        if (enrolledCount >= targetSection.capacity) return res.status(409).json({ success: false, message: "The target section has reached capacity." });
        if (student.academicYear === academicYear && String(student.classId) === String(classId) && String(student.sectionId) === String(sectionId)) return res.status(409).json({ success: false, message: "Student is already assigned to this class and academic year." });
        student.promotionHistory.push({ fromClass: student.className, fromSection: student.section, fromAcademicYear: student.academicYear, toClass: targetClass.name, toSection: targetSection.name, toAcademicYear: academicYear, promotedBy: req.user.userId, promotedAt: new Date() });
        student.classId = targetClass._id; student.sectionId = targetSection._id; student.className = targetClass.name; student.section = targetSection.name; student.academicYear = academicYear;
        await student.save();
        return res.json({ success: true, message: "Student promoted successfully.", student });
    } catch (error) { console.error("Promote student error:", error); return res.status(500).json({ success: false, message: "Unable to promote student." }); }
};

const updateStudent = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ success: false, message: "Invalid student ID." });
        const student = await Student.findById(req.params.id);
        if (!student) return res.status(404).json({ success: false, message: "Student not found." });
        const allowed = ["dateOfBirth", "gender", "phone", "address", "bloodGroup", "profilePhoto", "permanentAddress", "emergencyContact", "previousSchool", "previousClass", "rollNumber", "status"];
        for (const key of allowed) if (req.body[key] !== undefined) student[key] = req.body[key];
        if (req.body.name !== undefined || req.body.email !== undefined) {
            const user = await User.findById(student.user);
            if (req.body.name !== undefined) user.name = String(req.body.name).trim();
            if (req.body.email !== undefined) user.email = String(req.body.email).trim().toLowerCase();
            await user.save();
        }
        await student.save();
        const updated = await Student.findById(student._id).populate("user", "name email loginId role isActive activationPending").populate("parent", "name email loginId isActive")
            .populate("guardians.user", "name email");
        return res.json({ success: true, message: "Student details updated.", student: updated });
    } catch (error) { return res.status(error.code === 11000 ? 409 : 400).json({ success: false, message: error.code === 11000 ? "Email is already in use." : error.message || "Unable to update student." }); }
};

const linkStudentParent = async (req, res) => {
    try {
        const { id } = req.params;
        const { parentEmail } = req.body || {};
        if (!mongoose.isValidObjectId(id)) return res.status(400).json({ success: false, message: "Invalid student ID." });
        const student = await Student.findById(id);
        if (!student) return res.status(404).json({ success: false, message: "Student not found." });

        if (!String(parentEmail || "").trim()) {
            student.parent = null;
            student.guardians = [];
            await student.save();
            return res.status(200).json({ success: true, message: "Parent link removed.", studentId: student._id });
        }

        const parentAccount = await User.findOne({ email: String(parentEmail).trim().toLowerCase(), role: "parent", isActive: true }).select("name email role");
        if (!parentAccount) return res.status(404).json({ success: false, message: "An active parent account with that email was not found." });
        student.parent = parentAccount._id;
        const existingGuardian = student.guardians.find((guardian) => String(guardian.user) === String(parentAccount._id));
        if (!existingGuardian) student.guardians.push({ user: parentAccount._id, relationship: "guardian", isPrimary: student.guardians.length === 0 });
        await student.save();
        return res.status(200).json({ success: true, message: "Parent account linked successfully.", parent: parentAccount, studentId: student._id });
    } catch (error) {
        console.error("Link student parent error:", error.message);
        return res.status(500).json({ success: false, message: "Unable to link the parent account." });
    }
};

module.exports = {
    createStudent,
    registerStudent,
    getStudents,
    getStudentById,
    getStudentProgressCard,
    assignStudentClass,
    linkStudentParent,
    promoteStudent,
    updateStudent,
};
