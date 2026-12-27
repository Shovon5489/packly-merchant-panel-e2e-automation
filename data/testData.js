const { env } = require("../config/env");
const { readPersistedTestData } = require("../utils/passwordGenerator");

function getAuthData() {
    const persisted = readPersistedTestData();
    return {
        registeredPhone: env.registeredPhone || persisted.phone || "01761256626",
        registeredPassword: env.registeredPassword || persisted.password || "",
    };
}

const TEST_DATA = {
    auth: getAuthData(),
    getAuthData,
    messages: {
        alreadyRegisteredPhone: "Phone number is already registered",
    },
};

module.exports = { TEST_DATA };
