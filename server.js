require("dotenv").config();
const os = require("os");
const express = require("express");

const API_KEY = process.env.API_KEY;
const PORT = Number(process.env.PORT) || 3000;
const ALLOWED_SMS_SENDER = (process.env.ALLOWED_SMS_SENDER || "").trim();
const OTP_TTL_MS = 120000;

if (!API_KEY) {
    console.error("Missing API_KEY in environment (.env)");
    process.exit(1);
}

const app = express();

app.use(
    express.json({
        verify: (req, _res, buf) => {
            req.rawBody = buf.toString("utf8");
        },
    })
);

let latestOtp = null;
let lastSmsEvent = null;

function requireApiKey(req, res, next) {
    const key = req.headers["x-api-key"];
    if (!key || key !== API_KEY) {
        return res.status(401).json({ error: "Unauthorized" });
    }
    next();
}

/**
 * Attempt to recover { sender, message } when MacroDroid sends unescaped
 * newlines or double quotes inside the JSON "message" field.
 */
function tryParseLenientSmsBody(rawBody) {
    if (typeof rawBody !== "string") {
        return null;
    }

    const escapedNewlines = rawBody
        .replace(/\r/g, "\\r")
        .replace(/\n/g, "\\n")
        .replace(/\t/g, "\\t");
    try {
        const parsed = JSON.parse(escapedNewlines);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            return parsed;
        }
    } catch {
        // Fall through to regex extraction for unescaped quotes in message
    }

    const match = rawBody.match(
        /^\s*\{\s*"sender"\s*:\s*"([^"]*)"\s*,\s*"message"\s*:\s*"([\s\S]*)"\s*\}\s*$/
    );
    if (match) {
        return { sender: match[1], message: match[2] };
    }

    return null;
}

function handleSms(req, res) {
    const { sender, message } = req.body || {};

    if (typeof message !== "string") {
        lastSmsEvent = {
            status: "rejected",
            reason: "Message is required",
            sender: typeof sender === "string" ? sender : "",
            time: Date.now(),
        };
        return res.status(400).json({ error: "Message is required" });
    }

    if (ALLOWED_SMS_SENDER) {
        const allowed = ALLOWED_SMS_SENDER.toLowerCase();
        const senderMatches =
            typeof sender === "string" && sender.toLowerCase().includes(allowed);
        const messageMatches = message.toLowerCase().includes(allowed);
        if (!senderMatches && !messageMatches) {
            console.log("SMS ignored: sender/text not allowed");
            lastSmsEvent = {
                status: "rejected",
                reason: "SMS sender or text not allowed",
                sender: typeof sender === "string" ? sender : "",
                time: Date.now(),
            };
            return res.status(403).json({ error: "SMS sender not allowed" });
        }
    }

    const match = message.match(/\b\d{4,8}\b/);
    if (!match) {
        console.log("SMS received, but no OTP found");
        lastSmsEvent = {
            status: "rejected",
            reason: "OTP not found in message",
            sender: typeof sender === "string" ? sender : "",
            time: Date.now(),
        };
        return res.status(400).json({ error: "OTP not found" });
    }

    latestOtp = {
        otp: match[0],
        sender: typeof sender === "string" ? sender : "",
        time: Date.now(),
    };
    lastSmsEvent = {
        status: "accepted",
        reason: "OTP stored",
        sender: typeof sender === "string" ? sender : "",
        time: Date.now(),
    };
    console.log("SMS received, OTP stored");
    return res.json({ success: true });
}

app.get("/health", (_req, res) => {
    res.status(200).send("ok");
});

app.get("/status", (_req, res) => {
    res.status(200).json({
        otpAvailable: Boolean(latestOtp),
        otpExpired: Boolean(latestOtp && Date.now() - latestOtp.time > OTP_TTL_MS),
        lastSmsEvent,
    });
});

app.post("/sms", requireApiKey, handleSms);

app.get("/otp", requireApiKey, (_req, res) => {
    if (!latestOtp || Date.now() - latestOtp.time > OTP_TTL_MS) {
        latestOtp = null;
        return res.status(404).json({ error: "OTP not available" });
    }

    const otp = latestOtp.otp;
    latestOtp = null;
    console.log("OTP retrieved");
    return res.json({ otp });
});

app.post("/otp/clear", requireApiKey, (_req, res) => {
    latestOtp = null;
    console.log("OTP cleared");
    return res.json({ success: true });
});

app.use((err, req, res, next) => {
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        if (req.path === "/sms" && req.headers["x-api-key"] === API_KEY) {
            const recovered = tryParseLenientSmsBody(req.rawBody);
            if (recovered) {
                req.body = recovered;
                return handleSms(req, res);
            }
        }
        console.log("Invalid JSON received");
        return res.status(400).json({ error: "Invalid JSON" });
    }
    console.error("Unexpected server error");
    return res.status(500).json({ error: "Internal server error" });
});

function getLanIpv4Addresses() {
    const interfaces = os.networkInterfaces();
    const addresses = [];
    for (const [name, entries] of Object.entries(interfaces)) {
        for (const entry of entries || []) {
            if (
                entry.family === "IPv4" &&
                !entry.internal &&
                !entry.address.startsWith("169.254.")
            ) {
                addresses.push({ name, address: entry.address });
            }
        }
    }
    return addresses;
}

app.listen(PORT, "0.0.0.0", () => {
    console.log(`OTP API running on port ${PORT}`);
    const lanAddresses = getLanIpv4Addresses();
    if (lanAddresses.length === 0) {
        console.log("No LAN IPv4 address detected.");
        return;
    }
    for (const { name, address } of lanAddresses) {
        console.log(`MacroDroid URL (${name}): http://${address}:${PORT}/sms`);
    }
});
