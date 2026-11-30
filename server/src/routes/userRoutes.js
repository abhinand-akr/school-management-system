const express = require("express");

const {
  getMyProfile,
  updateMyProfile,
  changeMyPassword,
  getAdminData,
} = require("../controllers/userController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get("/me", protect, getMyProfile);
router.patch("/me", protect, updateMyProfile);
router.patch("/me/password", protect, changeMyPassword);

router.get(
  "/admin",
  protect,
  authorize("admin"),
  getAdminData
);

module.exports = router;
