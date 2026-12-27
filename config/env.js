const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "..", ".env") });

function parseBoolean(value, defaultValue) {
    if (value === undefined || value === "") return defaultValue;
    return value.toLowerCase() === "true";
}

function parseNumber(value, defaultValue) {
    if (value === undefined || value === "") return defaultValue;
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : defaultValue;
}

const authUser = process.env.QA_AUTH_USER || "";
const authPass = process.env.QA_AUTH_PASS || "";

const env = {
    baseUrl: process.env.BASE_URL || "https://qa-merchant.packlybd.com/",
    headless: parseBoolean(process.env.HEADLESS, true),
    slowMo: parseNumber(process.env.SLOW_MO, 0),
    httpCredentials: authUser && authPass ? { username: authUser, password: authPass } : undefined,
    registeredPhone: process.env.TEST_REGISTERED_PHONE || "01761256626",
    registeredPassword: process.env.TEST_PASSWORD || "",
    otpServerUrl:
        process.env.OTP_SERVER_URL ||
        `http://127.0.0.1:${process.env.PORT || 3000}`,
    otpApiKey: process.env.API_KEY || "",
};

module.exports = { env };
