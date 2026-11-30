const express = require("express");
const { protect, authorize } = require("../middleware/authMiddleware");
const { getAuditLogs } = require("../controllers/auditController");
const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();
router.use(protect);
router.use(auditMutations);
router.get("/", authorize("admin"), getAuditLogs);

module.exports = router;
