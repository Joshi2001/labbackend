const LaboratoryUser = require("../models/LaboratoryUser");
const PharmacyUser = require("../models/PharmacyUser");
const Reception = require("../models/receptionModel");
const {
  getModelForRole,
  normalizeBankDetails,
} = require("../utils/bankAccount");

const models = {
  laboratory: LaboratoryUser,
  pharmacy: PharmacyUser,
  reception: Reception,
};

function createManagementBankAccountController(userModels = models) {
  async function getOwner(req, res) {
    const Model = getModelForRole(req.user?.role, userModels);
    if (!Model || !req.user?.id) {
      res.status(403).json({
        success: false,
        message: "Management account access only",
      });
      return null;
    }

    const owner = await Model.findById(req.user.id);
    if (!owner) {
      res.status(404).json({
        success: false,
        message: "Profile not found",
      });
      return null;
    }

    return owner;
  }

  async function getBankAccount(req, res) {
    try {
      const owner = await getOwner(req, res);
      if (!owner) return;

      res.status(200).json({
        success: true,
        data: owner.bankDetails ?? null,
      });
    } catch {
      res.status(500).json({
        success: false,
        message: "Unable to load bank account",
      });
    }
  }

  async function saveBankAccount(req, res) {
    try {
      const owner = await getOwner(req, res);
      if (!owner) return;

      let bankDetails;
      try {
        bankDetails = normalizeBankDetails(req.body, {
          requireConfirmation: true,
        });
      } catch (error) {
        return res.status(400).json({
          success: false,
          message: error.message,
        });
      }

      owner.bankDetails = bankDetails;
      await owner.save();

      res.status(200).json({
        success: true,
        message: "Bank account saved successfully",
        data: owner.bankDetails,
      });
    } catch {
      res.status(500).json({
        success: false,
        message: "Unable to save bank account",
      });
    }
  }

  async function deleteBankAccount(req, res) {
    try {
      const owner = await getOwner(req, res);
      if (!owner) return;

      owner.bankDetails = undefined;
      await owner.save();

      res.status(200).json({
        success: true,
        message: "Bank account deleted successfully",
        data: null,
      });
    } catch {
      res.status(500).json({
        success: false,
        message: "Unable to delete bank account",
      });
    }
  }

  return {
    getBankAccount,
    saveBankAccount,
    deleteBankAccount,
  };
}

module.exports = {
  ...createManagementBankAccountController(),
  createManagementBankAccountController,
};
