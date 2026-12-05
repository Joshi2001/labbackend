const test = require("node:test");
const assert = require("node:assert/strict");
const {
  createManagementBankAccountController,
} = require("../controllers/managementBankAccountController");
const {
  getModelForRole,
  normalizeBankDetails,
} = require("../utils/bankAccount");

const validBankDetails = {
  accountHolderName: "Test User",
  bankName: "Test Bank",
  accountNumber: "123456789012",
  confirmAccountNumber: "123456789012",
  ifscCode: "ABCD0123456",
  accountType: "Savings",
};

function createUserModel() {
  const users = new Map();
  return {
    users,
    async findById(id) {
      return users.get(id) ?? null;
    },
    create(id, bankDetails = null) {
      const user = {
        bankDetails,
        async save() {
          users.set(id, this);
        },
      };
      users.set(id, user);
      return user;
    },
  };
}

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

for (const role of ["laboratory", "pharmacy", "reception"]) {
  test(`${role} can add, view, update, and delete its own bank account`, async () => {
    const userModel = createUserModel();
    const controllers = createManagementBankAccountController({
      [role]: userModel,
    });
    const req = {
      user: { id: `${role}-owner`, role },
      body: validBankDetails,
    };
    const owner = userModel.create(req.user.id);

    let response = createResponse();
    await controllers.getBankAccount(req, response);
    assert.equal(response.body.data, null);

    response = createResponse();
    await controllers.saveBankAccount(req, response);
    assert.equal(response.statusCode, 200);
    assert.equal(owner.bankDetails.accountNumber, validBankDetails.accountNumber);

    response = createResponse();
    await controllers.getBankAccount(req, response);
    assert.equal(
      response.body.data.accountHolderName,
      validBankDetails.accountHolderName,
    );

    const updatedDetails = {
      ...validBankDetails,
      accountNumber: "987654321012",
      confirmAccountNumber: "987654321012",
    };
    response = createResponse();
    await controllers.saveBankAccount(
      { ...req, body: updatedDetails },
      response,
    );
    assert.equal(owner.bankDetails.accountNumber, updatedDetails.accountNumber);

    response = createResponse();
    await controllers.deleteBankAccount(req, response);
    assert.equal(owner.bankDetails, undefined);
  });
}

test("module role mapping cannot resolve a different module's account model", () => {
  const labModel = {};
  const pharmacyModel = {};
  assert.equal(
    getModelForRole("laboratory", {
      laboratory: labModel,
      pharmacy: pharmacyModel,
    }),
    labModel,
  );
  assert.equal(
    getModelForRole("pharmacy", {
      laboratory: labModel,
      pharmacy: pharmacyModel,
    }),
    pharmacyModel,
  );
  assert.equal(getModelForRole("reception", { laboratory: labModel }), null);
  assert.equal(getModelForRole("doctor", { doctor: {} }), null);
});

test("module account updates remain isolated by authenticated role and owner", async () => {
  const models = {
    laboratory: createUserModel(),
    pharmacy: createUserModel(),
    reception: createUserModel(),
  };
  const controllers = createManagementBankAccountController(models);
  const owners = {
    laboratory: models.laboratory.create("lab-1"),
    pharmacy: models.pharmacy.create("pharmacy-1"),
    reception: models.reception.create("reception-1"),
  };

  for (const [role, ownerId] of Object.entries({
    laboratory: "lab-1",
    pharmacy: "pharmacy-1",
    reception: "reception-1",
  })) {
    await controllers.saveBankAccount(
      { user: { id: ownerId, role }, body: validBankDetails },
      createResponse(),
    );
  }

  const pharmacyDetails = {
    ...validBankDetails,
    accountNumber: "111111111111",
    confirmAccountNumber: "111111111111",
  };
  await controllers.saveBankAccount(
    {
      user: { id: "pharmacy-1", role: "pharmacy" },
      body: pharmacyDetails,
    },
    createResponse(),
  );

  assert.equal(owners.laboratory.bankDetails.accountNumber, "123456789012");
  assert.equal(owners.pharmacy.bankDetails.accountNumber, "111111111111");
  assert.equal(owners.reception.bankDetails.accountNumber, "123456789012");
});

test("a Lab token cannot update a Pharmacy record with the same identifier", async () => {
  const laboratory = createUserModel();
  const pharmacy = createUserModel();
  const laboratoryOwner = laboratory.create("shared-id");
  const pharmacyOwner = pharmacy.create("shared-id");
  const controllers = createManagementBankAccountController({
    laboratory,
    pharmacy,
  });

  await controllers.saveBankAccount(
    {
      user: { id: "shared-id", role: "laboratory" },
      body: validBankDetails,
    },
    createResponse(),
  );

  assert.equal(laboratoryOwner.bankDetails.accountNumber, "123456789012");
  assert.equal(pharmacyOwner.bankDetails, null);
});

test("bank details validation checks confirmation and excludes confirmation from storage", () => {
  assert.throws(
    () =>
      normalizeBankDetails({
        ...validBankDetails,
        confirmAccountNumber: "different",
      }),
    /do not match/,
  );
  const normalized = normalizeBankDetails(validBankDetails);
  assert.equal(normalized.confirmAccountNumber, undefined);
  assert.equal(normalized.isVerified, false);
});

for (const role of ["laboratory", "pharmacy", "reception"]) {
  test(`${role} signup bank details remain available after a fresh authenticated request`, async () => {
    const userModel = createUserModel();
    const controllers = createManagementBankAccountController({
      [role]: userModel,
    });
    const signupDetails = normalizeBankDetails(validBankDetails, {
      allowEmpty: true,
      requireConfirmation: false,
    });
    const ownerId = `${role}-registered`;
    userModel.create(ownerId, signupDetails);

    const response = createResponse();
    await controllers.getBankAccount(
      { user: { id: ownerId, role } },
      response,
    );
    assert.equal(
      response.body.data.accountNumber,
      validBankDetails.accountNumber,
    );
  });
}

test("signup may omit bank details, but partial bank data is rejected", () => {
  assert.equal(normalizeBankDetails({}, { allowEmpty: true }), null);
  assert.throws(
    () =>
      normalizeBankDetails(
        { bankName: "Test Bank" },
        { allowEmpty: true, requireConfirmation: false },
      ),
    /required/,
  );
});
