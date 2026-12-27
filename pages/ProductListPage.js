const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlight, highlightClick } = require("../utils/watch");

class ProductListPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.productRows = page.locator(".row.border-bottom");
        this.firstProductRow = this.productRows.first();
        // Columns: 0=SL, 1=Image, 2=Name, 3=SKU, 4=Category, 5=Regular Price, 6=Product Type, 7=Stock Summary
        this.firstProductNameCell = this.firstProductRow.locator(".cell").nth(2);
        this.firstProductStockCell = this.firstProductRow.locator(".cell").nth(7);
        this.firstProductManageButton = this.firstProductRow
            .locator("a, button")
            .filter({ hasText: /^manage$/i })
            .first();
    }

    async open() {
        await this.navigate("/product");
        await expect(this.firstProductRow).toBeVisible({ timeout: 15000 });
    }

    /**
     * Assert that the 1st product's Name and Stock Summary in Product List match the expected values.
     * @param {{ name: string, stockQuantity: number|string }} expected
     */
    async expectFirstProductDetails({ name, stockQuantity }) {
        await expect(this.firstProductRow).toBeVisible({ timeout: 15000 });
        await expect(this.firstProductNameCell).toBeVisible({ timeout: 15000 });
        await expect(this.firstProductStockCell).toBeVisible({ timeout: 15000 });

        await highlight(this.firstProductNameCell, 600);
        const actualName = (await this.firstProductNameCell.innerText()).trim();
        expect(actualName).toBe(name);

        await highlight(this.firstProductStockCell, 600);
        const actualStockText = (await this.firstProductStockCell.innerText()).trim();
        const actualStock = Number(actualStockText.replace(/[^\d.-]/g, ""));
        expect(actualStock).toBe(Number(stockQuantity));
    }

    /**
     * Assert the 1st product's Name matches expectedName and click its Manage button.
     * @param {string} expectedName
     */
    async expectFirstProductNameAndClickManage(expectedName) {
        await expect(this.firstProductRow).toBeVisible({ timeout: 15000 });
        await expect(this.firstProductNameCell).toBeVisible({ timeout: 15000 });

        await highlight(this.firstProductNameCell, 600);
        const actualName = (await this.firstProductNameCell.innerText()).trim();
        expect(actualName).toBe(expectedName);

        await expect(this.firstProductManageButton).toBeVisible({ timeout: 10000 });
        await highlightClick(this.firstProductManageButton);
        await expect(this.page).toHaveURL(/\/product\/manage-variation\//i, {
            timeout: 15000,
        });
    }
}

module.exports = { ProductListPage };
