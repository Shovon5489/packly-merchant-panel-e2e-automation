const crypto = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");

const IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);
const FALLBACK_IMAGE_DIR = path.resolve(__dirname, "..", "data", "sample-images");
const TEST_DATA_FILE = path.resolve(__dirname, "..", "data", "test-data.json");

// Minimal valid 1x1 PNG used only if PC Pictures folder has no images
const TINY_PNG_BASE64 =
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

function collectImages(dirPath, maxDepth = 3, depth = 0) {
    if (!dirPath || !fs.existsSync(dirPath) || depth > maxDepth) {
        return [];
    }

    const results = [];
    let entries = [];
    try {
        entries = fs.readdirSync(dirPath, { withFileTypes: true });
    } catch {
        return results;
    }

    for (const entry of entries) {
        const fullPath = path.join(dirPath, entry.name);
        if (entry.isDirectory()) {
            results.push(...collectImages(fullPath, maxDepth, depth + 1));
        } else if (
            entry.isFile() &&
            IMAGE_EXTENSIONS.has(path.extname(entry.name).toLowerCase())
        ) {
            results.push(fullPath);
        }
    }

    return results;
}

/**
 * Pick a random image file from IMAGE_DIR (if set) or the PC's Pictures folder.
 * Falls back to a local sample PNG if no images exist in Pictures.
 * @returns {string}
 */
function getRandomImageFromPc(maxBytes = Number.POSITIVE_INFINITY) {
    const candidates = [
        process.env.IMAGE_DIR,
        path.join(os.homedir(), "Pictures"),
        path.join(os.homedir(), "OneDrive", "Pictures"),
    ].filter(Boolean);

    for (const dir of candidates) {
        const images = collectImages(dir).filter(
            (imagePath) => fs.statSync(imagePath).size <= maxBytes
        );
        if (images.length > 0) {
            return images[crypto.randomInt(images.length)];
        }
    }

    fs.mkdirSync(FALLBACK_IMAGE_DIR, { recursive: true });
    const fallbackFile = path.join(FALLBACK_IMAGE_DIR, "sample-product.png");
    if (!fs.existsSync(fallbackFile)) {
        fs.writeFileSync(fallbackFile, Buffer.from(TINY_PNG_BASE64, "base64"));
    }
    if (fs.statSync(fallbackFile).size > maxBytes) {
        throw new Error(`No image at or below ${maxBytes} bytes was found`);
    }
    return fallbackFile;
}

/**
 * Generate random single product payload for /product/add.
 */
function generateRandomSingleProduct() {
    const adjectives = ["Premium", "Classic", "Urban", "Smart", "Cotton", "Elegant"];
    const nouns = ["T-Shirt", "Backpack", "Sneakers", "Watch", "Wallet", "Jacket"];
    const adj = adjectives[crypto.randomInt(adjectives.length)];
    const noun = nouns[crypto.randomInt(nouns.length)];
    const code = crypto.randomInt(1000, 9999);

    const purchasePrice = crypto.randomInt(250, 900);
    const regularPrice = purchasePrice + crypto.randomInt(200, 600);
    const discountedPrice = regularPrice - crypto.randomInt(50, 150);

    return {
        name: `${adj} ${noun} ${code}`,
        description: `High quality ${adj.toLowerCase()} ${noun.toLowerCase()} designed for everyday comfort and durability.`,
        specification: `Material: Standard Grade | Model: PK-${code} | Warranty: No Warranty`,
        sku: `SKU-${code}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`,
        purchasePrice,
        regularPrice,
        discountedPrice,
        stockQuantity: crypto.randomInt(10, 100),
        weightKg: Number((crypto.randomInt(2, 25) / 10).toFixed(1)),
    };
}

function saveLastAddedProduct(product) {
    const current = fs.existsSync(TEST_DATA_FILE)
        ? JSON.parse(fs.readFileSync(TEST_DATA_FILE, "utf8"))
        : {};
    const updated = {
        ...current,
        lastAddedProduct: {
            name: product.name,
            sku: product.sku,
            regularPrice: product.regularPrice,
            stockQuantity: product.stockQuantity,
            savedAt: new Date().toISOString(),
        },
    };
    fs.writeFileSync(TEST_DATA_FILE, JSON.stringify(updated, null, 2) + "\n", "utf8");
    return updated.lastAddedProduct;
}

function readLastAddedProduct() {
    if (!fs.existsSync(TEST_DATA_FILE)) return null;
    const data = JSON.parse(fs.readFileSync(TEST_DATA_FILE, "utf8"));
    return data.lastAddedProduct || null;
}

module.exports = {
    generateRandomSingleProduct,
    getRandomImageFromPc,
    saveLastAddedProduct,
    readLastAddedProduct,
};
