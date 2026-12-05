const MANAGEMENT_ROLES = ["laboratory", "pharmacy", "reception"];

function validationError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function getModelForRole(role, models) {
  if (!MANAGEMENT_ROLES.includes(role)) {
    return null;
  }

  return models[role] ?? null;
}

function normalizeBankDetails(
  value,
  { allowEmpty = false, requireConfirmation = true } = {},
) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    if (allowEmpty && (value == null || value === "")) {
      return null;
    }
    throw validationError("Bank account details are required");
  }

  const details = {
    accountHolderName: String(value.accountHolderName ?? "").trim(),
    bankName: String(value.bankName ?? "").trim(),
    accountNumber: String(value.accountNumber ?? "").trim(),
    ifscCode: String(value.ifscCode ?? "").trim().toUpperCase(),
    accountType: String(value.accountType ?? "").trim(),
  };
  const hasAnyValue = Object.values(details).some(Boolean);

  if (allowEmpty && !hasAnyValue) {
    return null;
  }

  if (Object.values(details).some((field) => !field)) {
    throw validationError("All bank account fields are required");
  }

  if (!/^\d{6,18}$/.test(details.accountNumber)) {
    throw validationError("Account number must contain 6 to 18 digits");
  }

  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(details.ifscCode)) {
    throw validationError("Invalid IFSC code");
  }

  if (!["Savings", "Current"].includes(details.accountType)) {
    throw validationError("Account type must be Savings or Current");
  }

  const confirmAccountNumber = String(value.confirmAccountNumber ?? "").trim();
  if (requireConfirmation && !confirmAccountNumber) {
    throw validationError("Confirm account number is required");
  }
  if (confirmAccountNumber && confirmAccountNumber !== details.accountNumber) {
    throw validationError("Account numbers do not match");
  }

  return {
    ...details,
    isVerified: false,
  };
}

module.exports = {
  MANAGEMENT_ROLES,
  getModelForRole,
  normalizeBankDetails,
};
