const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class AddProductPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        // Left column: basic info & taxonomy
        this.productNameInput = page.getByPlaceholder("Type product name here");
        this.richTextEditors = page.locator('[contenteditable="true"]');
        this.skuInput = page.locator('input#sku[name="sku"]');

        // React-Select dropdown inputs (Category, Brand, Unit)
        this.reactSelectInputs = page.locator(
            'input[id^="react-select-"]:visible'
        );

        // Right column: Product Type, Pricing, Stock, Weight
        this.singleProductTypeRadio = page.locator("input#typesingle");
        this.variantProductTypeRadio = page.locator("input#varient");
        this.purchasePriceInput = page.locator(
            'input#purchase-price[name="purchase_price"]'
        );
        this.regularPriceInput = page.locator('input[name="regular_price"]');
        this.discountedPriceInput = page.locator('input[name="discount_price"]');
        this.stockQuantityInput = page.locator('input#stock[name="stock_qty"]');
        this.weightInput = page.locator('input#weight[name="weight"]');

        // Image uploaders (clickable labels + underlying file inputs)
        this.thumbnailUploadLabel = page.locator('label[for="t-files"]');
        this.thumbnailFileInput = page.locator('input#t-files[name="thumbnail"]');
        this.galleryUploadLabel = page.locator('label[for="files"]');
        this.galleryFileInput = page.locator('input#files[name="images"]');

        // Submit button (bottom right)
        this.addProductButton = page.getByRole("button", {
            name: /^add product$/i,
        });
    }

    /**
     * Open a React-Select dropdown by its visible index and pick a random option.
     * @param {number} visibleIndex
     */
    async selectRandomReactOption(visibleIndex) {
        const selectInput = this.reactSelectInputs.nth(visibleIndex);
        await expect(selectInput).toBeVisible({ timeout: 10000 });
        await highlightClick(selectInput);

        const options = this.page.locator('[role="option"]:visible');
        await expect(options.first()).toBeVisible({ timeout: 10000 });

        const count = await options.count();
        const pickIndex = Math.floor(Math.random() * Math.min(count, 6));
        await highlightClick(options.nth(pickIndex));
    }

    /**
     * Click an upload label with red border, intercept the OS file chooser, and set the image.
     * @param {import("@playwright/test").Locator} uploadLabel
     * @param {import("@playwright/test").Locator} fileInput
     * @param {string} imagePath
     */
    async uploadImageViaLabel(uploadLabel, fileInput, imagePath) {
        await expect(uploadLabel).toBeVisible({ timeout: 10000 });
        await uploadLabel.scrollIntoViewIfNeeded();

        const [fileChooser] = await Promise.all([
            this.page.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null),
            highlightClick(uploadLabel),
        ]);

        if (fileChooser) {
            await fileChooser.setFiles(imagePath);
        } else {
            await fileInput.setInputFiles(imagePath);
        }

        await this.page.waitForTimeout(3000);
    }

    /**
     * Fill Product Name, Description, Specification, and SKU.
     */
    async fillBasicDetails({ name, description, specification, sku }) {
        await expect(this.productNameInput).toBeVisible({ timeout: 15000 });
        await highlightFill(this.productNameInput, name);

        const editorCount = await this.richTextEditors.count();
        if (editorCount >= 1) {
            await highlightClick(this.richTextEditors.nth(0));
            await this.richTextEditors.nth(0).fill(description);
        }
        if (editorCount >= 2) {
            await highlightClick(this.richTextEditors.nth(1));
            await this.richTextEditors.nth(1).fill(specification);
        }

        await highlightFill(this.skuInput, sku);
    }

    /**
     * Select random Category, Brand, and Unit.
     */
    async selectTaxonomy() {
        await this.selectRandomReactOption(0);
        await this.selectRandomReactOption(1);
        await this.selectRandomReactOption(2);
    }

    async selectTaxonomyWithUnit(unitName) {
        const brandInput = this.reactSelectInputs.nth(1);
        await expect(brandInput).toBeVisible({ timeout: 10000 });
        await highlightClick(brandInput);
        const brandOptions = this.page.locator('[role="option"]:visible');
        await expect(brandOptions.first()).toBeVisible({ timeout: 10000 });
        await highlightClick(brandOptions.first());

        const unitInput = this.reactSelectInputs.nth(2);
        await expect(unitInput).toBeVisible({ timeout: 10000 });
        await highlightClick(unitInput);
        const unitOption = this.page.getByRole("option", {
            name: unitName,
            exact: true,
        });
        await expect(unitOption).toBeVisible({ timeout: 10000 });
        await highlightClick(unitOption);

        const categoryInput = this.reactSelectInputs.first();
        await expect(categoryInput).toBeVisible({ timeout: 10000 });
        await highlightClick(categoryInput);
        const categoryOptions = this.page.locator('[role="option"]:visible');
        await expect(categoryOptions.first()).toBeVisible({ timeout: 10000 });
        await highlightClick(categoryOptions.first());
    }

    /**
     * Select Variant product type and fill weight.
     * @param {number|string} weightKg
     */
    async selectVariantAndFillWeight(weightKg) {
        await expect(this.variantProductTypeRadio).toBeVisible({ timeout: 10000 });
        await highlightClick(this.variantProductTypeRadio);
        await expect(this.weightInput).toBeVisible({ timeout: 10000 });
        await highlightFill(this.weightInput, String(weightKg));
    }

    /**
     * Select Single product type and fill pricing, stock, and weight.
     */
    async fillPricingAndInventory({
        purchasePrice,
        regularPrice,
        discountedPrice,
        stockQuantity,
        weightKg,
    }) {
        await expect(this.singleProductTypeRadio).toBeVisible({ timeout: 10000 });
        await highlightClick(this.singleProductTypeRadio);

        await highlightFill(this.purchasePriceInput, String(purchasePrice));
        await highlightFill(this.regularPriceInput, String(regularPrice));
        await highlightFill(this.discountedPriceInput, String(discountedPrice));
        await highlightFill(this.stockQuantityInput, String(stockQuantity));
        await highlightFill(this.weightInput, String(weightKg));
    }

    /**
     * Upload Thumbnail Image (380x380) from PC.
     * @param {string} imagePath
     */
    async uploadThumbnailImage(imagePath) {
        await this.uploadImageViaLabel(
            this.thumbnailUploadLabel,
            this.thumbnailFileInput,
            imagePath
        );
    }

    /**
     * Upload Product Gallery image (square box below Thumbnail) from PC.
     * @param {string} imagePath
     */
    async uploadGalleryImage(imagePath) {
        await this.uploadImageViaLabel(
            this.galleryUploadLabel,
            this.galleryFileInput,
            imagePath
        );
    }

    /**
     * Click the Add Product button at the bottom right.
     */
    async submitAddProduct() {
        await expect(this.addProductButton).toBeVisible({ timeout: 10000 });
        await this.addProductButton.scrollIntoViewIfNeeded();
        await highlightClick(this.addProductButton);
    }
}

module.exports = { AddProductPage };
