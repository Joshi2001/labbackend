const {
  getModelForRole,
  normalizeBankDetails,
} = require("../utils/bankAccount");

function createManagementBankAccountController(userModels) {
  const models =
    userModels ??
    {
      laboratory: require("../models/LaboratoryUser"),
      pharmacy: require("../models/PharmacyUser"),
      reception: require("../models/receptionModel"),
    };

  async function getOwner(req, res) {
    const Model = getModelForRole(req.user?.role, models);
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

let defaultController;
function getDefaultController() {
  defaultController ??= createManagementBankAccountController();
  return defaultController;
}

module.exports = {
  createManagementBankAccountController,
  getBankAccount: (req, res) =>
    getDefaultController().getBankAccount(req, res),
  saveBankAccount: (req, res) =>
    getDefaultController().saveBankAccount(req, res),
  deleteBankAccount: (req, res) =>
    getDefaultController().deleteBankAccount(req, res),
};
