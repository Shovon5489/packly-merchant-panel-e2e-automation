const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const TEST_DATA_FILE = path.resolve(__dirname, "..", "data", "test-data.json");

/**
 * Generate a strong random password satisfying common complexity rules.
 */
function generateRandomPassword(length = 12) {
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghijkmnopqrstuvwxyz";
    const digits = "23456789";
    const special = "@#$!";
    const all = upper + lower + digits + special;

    const chars = [
        upper[crypto.randomInt(upper.length)],
        lower[crypto.randomInt(lower.length)],
        digits[crypto.randomInt(digits.length)],
        special[crypto.randomInt(special.length)],
    ];

    for (let i = chars.length; i < length; i++) {
        chars.push(all[crypto.randomInt(all.length)]);
    }

    // Shuffle using Fisher-Yates
    for (let i = chars.length - 1; i > 0; i--) {
        const j = crypto.randomInt(i + 1);
        [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    return chars.join("");
}

function generateRandomFullName() {
    const firstNames = [
        "Ariful",
        "Nusrat",
        "Mahmudul",
        "Tasnim",
        "Sabbir",
        "Farhana",
        "Tanvir",
        "Meher",
    ];
    const lastNames = [
        "Islam",
        "Jahan",
        "Hasan",
        "Akter",
        "Rahman",
        "Ahmed",
        "Chowdhury",
        "Karim",
    ];
    const first = firstNames[crypto.randomInt(firstNames.length)];
    const last = lastNames[crypto.randomInt(lastNames.length)];
    return `${first} ${last}`;
}

function generateRandomEmail() {
    const suffix = crypto.randomBytes(4).toString("hex");
    return `merchant.${suffix}@gmail.com`;
}

function generateRandomShopName() {
    const prefixes = ["Dhaka", "Urban", "Prime", "Bengal", "Metro", "Royal"];
    const suffixes = ["Mart", "Trends", "Craft", "Bazar", "Hub", "Store"];
    const prefix = prefixes[crypto.randomInt(prefixes.length)];
    const suffix = suffixes[crypto.randomInt(suffixes.length)];
    const code = crypto.randomInt(100, 999);
    return `${prefix} ${suffix} ${code}`;
}

function generateRandomWebsiteUrl() {
    const slug = crypto.randomBytes(3).toString("hex");
    return `https://www.facebook.com/packlyshop${slug}`;
}

function generateRandomAddress() {
    const areas = ["Dhanmondi", "Banani", "Gulshan", "Uttara", "Mirpur", "Bashundhara"];
    const house = crypto.randomInt(1, 95);
    const road = crypto.randomInt(1, 30);
    const area = areas[crypto.randomInt(areas.length)];
    return `House ${house}, Road ${road}, ${area}, Dhaka 1205`;
}

function readPersistedTestData() {
    if (!fs.existsSync(TEST_DATA_FILE)) {
        return {};
    }
    return JSON.parse(fs.readFileSync(TEST_DATA_FILE, "utf8"));
}

function saveMerchantCredentials({
    phone,
    password,
    fullName,
    email,
    shopName,
    websiteUrl,
    address,
}) {
    const current = readPersistedTestData();
    const updated = {
        ...current,
        phone: phone || current.phone,
        password: password || current.password,
        fullName: fullName || current.fullName,
        email: email || current.email,
        shopName: shopName || current.shopName,
        websiteUrl: websiteUrl || current.websiteUrl,
        address: address || current.address,
        updatedAt: new Date().toISOString(),
    };
    fs.writeFileSync(TEST_DATA_FILE, JSON.stringify(updated, null, 2) + "\n", "utf8");
    return updated;
}

module.exports = {
    generateRandomPassword,
    generateRandomFullName,
    generateRandomEmail,
    generateRandomShopName,
    generateRandomWebsiteUrl,
    generateRandomAddress,
    readPersistedTestData,
    saveMerchantCredentials,
};
