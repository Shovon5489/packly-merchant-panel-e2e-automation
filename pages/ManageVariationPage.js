const { expect } = require("@playwright/test");
const { randomInt } = require("crypto");
const { BasePage } = require("./BasePage");
const { highlightClick } = require("../utils/watch");

const MAX_GENERATED_COMBINATIONS = 32;

class ManageVariationPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.reactSelectInputs = page.locator(
            'input[id^="react-select-"]:visible'
        );
        this.addRowPlusButton = page
            .locator("button.btn.btn-primary.btn-sm.mt-3")
            .first();

        // Variation combination table row controls
        this.imageFileInputs = page.locator('input[id^="image-upload-"]');
        this.purchasePriceInputs = page.locator('input[name="purchase_price"]');
        this.regularPriceInputs = page.locator('input[name="regular_price"]');
        this.discountedPriceInputs = page.locator(
            'input[name="discounted_price"]'
        );
        this.stockInputs = page.locator('input[name="stock"]');

        this.updateButton = page.getByRole("button", { name: /^update$/i });
    }

    /**
     * Select a unique variation name and multiple values for one attribute row.
     * @param {number} rowIndex
     * @param {number} totalRows
     * @param {string[]} selectedNames
     * @param {number} currentCombinationCount
     * @returns {Promise<number>}
     */
    async selectVariationRow(
        rowIndex,
        totalRows,
        selectedNames,
        currentCombinationCount
    ) {
        const nameInput = this.reactSelectInputs.nth(rowIndex * 2);
        await expect(nameInput).toBeVisible({ timeout: 10000 });
        await highlightClick(nameInput, 0);

        const nameOptions = this.page.locator('[role="option"]:visible');
        await expect(nameOptions.first()).toBeVisible({ timeout: 10000 });
        const availableNames = [
            ...new Set(
                (await nameOptions.allTextContents())
                    .map((name) => name.trim())
                    .filter((name) => name && !selectedNames.includes(name))
            ),
        ];
        if (availableNames.length === 0) {
            throw new Error(
                `No unused variation names are available for attribute ${rowIndex + 1}`
            );
        }

        const selectedName = availableNames[randomInt(availableNames.length)];
        await highlightClick(
            this.page.getByRole("option", {
                name: selectedName,
                exact: true,
            }),
            0
        );
        selectedNames.push(selectedName);

        const valueInput = this.reactSelectInputs.nth(rowIndex * 2 + 1);
        await expect(valueInput).toBeVisible({ timeout: 10000 });
        await highlightClick(valueInput, 0);

        const valueOptions = this.page.locator('[role="option"]:visible');
        await expect(valueOptions.first()).toBeVisible({ timeout: 10000 });
        const availableValues = [
            ...new Set(
                (await valueOptions.allTextContents())
                    .map((value) => value.trim())
                    .filter(Boolean)
            ),
        ];
        if (availableValues.length === 0) {
            throw new Error(`No variation values are available for "${selectedName}"`);
        }

        const remainingRows = totalRows - rowIndex - 1;
        const maxValuesForCombinationLimit = Math.floor(
            MAX_GENERATED_COMBINATIONS /
                (currentCombinationCount * 2 ** remainingRows)
        );
        const minValueCount = Math.min(2, availableValues.length);
        const maxValueCount = Math.max(
            minValueCount,
            Math.min(availableValues.length, maxValuesForCombinationLimit)
        );
        const selectedValueCount = randomInt(minValueCount, maxValueCount + 1);
        const shuffledValues = [...availableValues];
        for (let i = shuffledValues.length - 1; i > 0; i--) {
            const swapIndex = randomInt(i + 1);
            [shuffledValues[i], shuffledValues[swapIndex]] = [
                shuffledValues[swapIndex],
                shuffledValues[i],
            ];
        }

        for (const value of shuffledValues.slice(0, selectedValueCount)) {
            if ((await this.page.locator('[role="option"]:visible').count()) === 0) {
                await highlightClick(valueInput, 0);
            }
            const valueOption = this.page.getByRole("option", {
                name: value,
                exact: true,
            });
            await expect(valueOption).toBeVisible({ timeout: 10000 });
            await highlightClick(valueOption, 0);
        }

        return currentCombinationCount * selectedValueCount;
    }

    async getAvailableVariationNames() {
        const nameInput = this.reactSelectInputs.first();
        await expect(nameInput).toBeVisible({ timeout: 10000 });
        await highlightClick(nameInput, 0);

        const options = this.page.locator('[role="option"]:visible');
        await expect(options.first()).toBeVisible({ timeout: 10000 });
        const names = [
            ...new Set(
                (await options.allTextContents())
                    .map((name) => name.trim())
                    .filter(Boolean)
            ),
        ];
        await nameInput.press("Escape");

        if (names.length === 0) {
            throw new Error("No variation names are available");
        }
        return names;
    }

    /**
     * Add 1-5 variation attributes with multiple values, keeping the generated
     * Cartesian product bounded so the test remains practical to run.
     * @returns {Promise<{attributeCount: number, combinationCount: number}>}
     */
    async addRandomVariationRows() {
        const availableNames = await this.getAvailableVariationNames();
        const totalRows = randomInt(1, Math.min(5, availableNames.length) + 1);
        const selectedNames = [];
        let combinationCount = 1;

        for (let i = 0; i < totalRows; i++) {
            combinationCount = await this.selectVariationRow(
                i,
                totalRows,
                selectedNames,
                combinationCount
            );
            if (i < totalRows - 1) {
                await expect(this.addRowPlusButton).toBeVisible({
                    timeout: 10000,
                });
                await highlightClick(this.addRowPlusButton);
            }
        }

        await expect(this.purchasePriceInputs).toHaveCount(combinationCount, {
            timeout: 30000,
        });
        await expect(this.purchasePriceInputs.first()).toBeVisible({
            timeout: 15000,
        });
        return { attributeCount: totalRows, combinationCount };
    }

    async addCreatedVariation({ name, values }) {
        if (!Array.isArray(values) || values.length === 0) {
            throw new Error("Created variation must include at least one value");
        }

        const nameInput = this.reactSelectInputs.nth(0);
        await expect(nameInput).toBeVisible({ timeout: 10000 });
        await highlightClick(nameInput, 0);
        const nameOption = this.page.getByRole("option", {
            name,
            exact: true,
        });
        await expect(nameOption).toBeVisible({ timeout: 10000 });
        await highlightClick(nameOption, 0);

        const valueInput = this.reactSelectInputs.nth(1);
        await expect(valueInput).toBeVisible({ timeout: 10000 });
        for (const value of values) {
            await highlightClick(valueInput, 0);
            const valueOption = this.page.getByRole("option", {
                name: value,
                exact: true,
            });
            await expect(valueOption).toBeVisible({ timeout: 10000 });
            await highlightClick(valueOption, 0);
        }

        await expect(this.purchasePriceInputs).toHaveCount(values.length, {
            timeout: 30000,
        });
        return { attributeCount: 1, combinationCount: values.length };
    }

    /**
     * Upload random PC image and fill random pricing & stock for every variation table row.
     * @param {{ getImagePath: () => string, generatePricing: () => { purchasePrice: number, regularPrice: number, discountedPrice: number, stockQuantity: number } }} helpers
     */
    async fillAllVariationRows({ getImagePath, generatePricing }) {
        const rowCount = await this.purchasePriceInputs.count();
        if (rowCount === 0) {
            throw new Error("No variation rows generated in Manage Variation table");
        }

        for (let i = 0; i < rowCount; i++) {
            const imagePath = getImagePath();
            await this.imageFileInputs.nth(i).setInputFiles(imagePath);

            const pricing = generatePricing();
            await this.purchasePriceInputs
                .nth(i)
                .fill(String(pricing.purchasePrice));
            await this.regularPriceInputs
                .nth(i)
                .fill(String(pricing.regularPrice));
            await this.discountedPriceInputs
                .nth(i)
                .fill(String(pricing.discountedPrice));
            await this.stockInputs.nth(i).fill(String(pricing.stockQuantity));
        }
    }

    /**
     * Click the Update button at the bottom right.
     */
    async submitUpdate() {
        await expect(this.updateButton).toBeVisible({ timeout: 10000 });
        await this.updateButton.scrollIntoViewIfNeeded();
        await highlightClick(this.updateButton);
    }
}

module.exports = { ManageVariationPage };
