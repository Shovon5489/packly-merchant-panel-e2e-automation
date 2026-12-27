const { env } = require("../config/env");

function getOtpConfig() {
    const baseUrl = env.otpServerUrl.replace(/\/+$/, "");
    const apiKey = env.otpApiKey;
    if (!apiKey) {
        throw new Error("Missing API_KEY in environment (.env)");
    }
    return { baseUrl, apiKey };
}

function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Verify that GET /health returns 200 "ok".
 */
async function checkHealth() {
    const { baseUrl } = getOtpConfig();
    let res;
    try {
        res = await fetch(`${baseUrl}/health`);
    } catch (err) {
        throw new Error(
            `OTP server unreachable at ${baseUrl}/health (${err.message}). Start server.js first.`
        );
    }

    const body = (await res.text()).trim();
    if (!res.ok || body !== "ok") {
        throw new Error(
            `OTP server health check failed at ${baseUrl}/health (HTTP ${res.status}, body: ${body}).`
        );
    }

    return true;
}

/**
 * Clear any previously stored OTP on the server so a stale OTP is never reused.
 */
async function clearOtp() {
    const { baseUrl, apiKey } = getOtpConfig();
    const res = await fetch(`${baseUrl}/otp/clear`, {
        method: "POST",
        headers: {
            "x-api-key": apiKey,
        },
    });

    if (!res.ok) {
        throw new Error(`Failed to clear OTP (HTTP ${res.status})`);
    }

    return true;
}

async function getOtpStatus() {
    const { baseUrl } = getOtpConfig();
    try {
        const res = await fetch(`${baseUrl}/status`);
        if (!res.ok) return null;
        return await res.json();
    } catch {
        return null;
    }
}

/**
 * Poll GET /otp until an OTP is returned or timeoutMs elapses.
 */
async function getOtp({ timeoutMs = 120000, intervalMs = 2000 } = {}) {
    const { baseUrl, apiKey } = getOtpConfig();
    const deadline = Date.now() + timeoutMs;

    while (true) {
        try {
            const res = await fetch(`${baseUrl}/otp`, {
                method: "GET",
                headers: {
                    "x-api-key": apiKey,
                },
            });

            if (res.status === 401) {
                throw new Error("Unauthorized: invalid API_KEY when fetching OTP");
            }

            if (res.ok) {
                const data = await res.json();
                if (data && data.otp) {
                    return String(data.otp);
                }
            }
        } catch (err) {
            if (err && typeof err.message === "string" && err.message.startsWith("Unauthorized:")) {
                throw err;
            }
        }

        const timeLeft = deadline - Date.now();
        if (timeLeft <= 0) {
            const status = await getOtpStatus();
            const event = status && status.lastSmsEvent;
            const eventDetails = event
                ? ` Last SMS event: ${event.status} (${event.reason || "unknown reason"}, sender: ${event.sender || "unknown"}) at ${new Date(event.time).toISOString()}.`
                : " No SMS event has reached the OTP server.";
            throw new Error(
                `Timed out after ${timeoutMs}ms waiting for OTP at ${baseUrl}.${eventDetails}`
            );
        }

        await sleep(Math.min(intervalMs, timeLeft));
    }
}

module.exports = {
    checkHealth,
    clearOtp,
    getOtp,
    getOtpStatus,
};
