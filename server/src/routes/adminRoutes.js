const express = require("express");

const {
  createUser,
  getUsers,
  getUserById,
  updateUser,
  updateUserStatus,
  deleteUserAccount,
} = require("../controllers/adminController");

const {
  protect,
  authorize,
} = require("../middleware/authMiddleware");

const auditMutations = require("../middleware/auditMiddleware");

const router = express.Router();

router.use(protect);
router.use(auditMutations);
router.use(authorize("admin"));

router.post("/users", createUser);

router.get("/users", getUsers);

router.get("/users/:id", getUserById);

router.patch("/users/:id", updateUser);

router.patch("/users/:id/status", updateUserStatus);
router.delete("/users/:id", deleteUserAccount);

module.exports = router;