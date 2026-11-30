const express = require("express");
const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

const { protect } = require("../middleware/authMiddleware");
const { createOnlineOrder, verifyOnlinePayment } = require("../controllers/onlinePaymentController");

const {
  createFee,
  getAllFees,
  getMyFees,
  recordPayment,
  getFeePayments,
  downloadInvoice,
} = require("../controllers/feeController");

const FEE_MANAGER_ROLES = ["admin", "principal", "clerk"];
const FEE_VIEWER_ROLES = ["admin", "principal", "hr", "clerk"];

function allowRoles(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to perform this action",
      });
    }

    next();
  };
}

router.use(protect);
router.use(auditMutations);

// Keep fixed routes before ID-based routes.
router.get("/my", allowRoles("student"), getMyFees);
router.post("/online-payment/verify", allowRoles("student", "parent"), verifyOnlinePayment);

router.get("/", allowRoles(...FEE_VIEWER_ROLES), getAllFees);

router.post("/", allowRoles(...FEE_MANAGER_ROLES), createFee);
router.post("/:id/online-order", allowRoles("student", "parent"), createOnlineOrder);

router.get("/:id/payments", getFeePayments);
router.get("/:id/invoice", downloadInvoice);

router.post(
  "/:id/payments",
  allowRoles(...FEE_MANAGER_ROLES),
  recordPayment
);

module.exports = router;