const express = require("express");
const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");

const {
  createCertificate,
  getAllCertificates,
  getMyCertificates,
  revokeCertificate,
  approveCertificate,
  downloadCertificate,
  verifyCertificate,
} = require("../controllers/certificateController");

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action.",
      });
    }

    next();
  };
}

router.get("/verify/:certificateNumber", verifyCertificate);

router.use(protect);
router.use(auditMutations);

// Keep /my before routes containing dynamic IDs.
router.get("/my", allowRoles("student"), getMyCertificates);

router.get(
  "/",
  allowRoles("admin", "principal", "clerk"),
  getAllCertificates
);

router.post(
  "/",
  allowRoles("admin", "principal", "clerk"),
  createCertificate
);

router.get("/:id/download", downloadCertificate);
router.patch("/:id/approve", allowRoles("admin", "principal"), approveCertificate);

router.patch(
  "/:id/revoke",
  allowRoles("admin", "principal"),
  revokeCertificate
);

module.exports = router;