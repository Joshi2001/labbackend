const express = require("express");
const { protect } = require("../middleware/authMiddleware");
const {
  getBankAccount,
  saveBankAccount,
  deleteBankAccount,
} = require("../controllers/managementBankAccountController");

const router = express.Router();

router.use(protect);
router.get("/", getBankAccount);
router.put("/", saveBankAccount);
router.delete("/", deleteBankAccount);

module.exports = router;
