const { expect } = require("@playwright/test");
const { randomInt } = require("crypto");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class CatalogSetupPage extends BasePage {
    constructor(page) {
        super(page);
        this.addNewButton = page.getByRole("button", { name: /^add new$/i });
    }

    async createRandomUnit() {
        const unitTypes = ["Pair", "Set", "Bottle", "Roll", "Dozen", "Meter"];
        const unitName = `${unitTypes[randomInt(unitTypes.length)]} ${randomInt(1000, 10000)}`;

        await expect(this.page).toHaveURL(/\/units\/?$/i);
        await highlightClick(this.addNewButton);
        const dialog = this.page.getByRole("dialog", { name: /add unit/i });
        const nameInput = dialog.getByPlaceholder("Unit name");
        await expect(nameInput).toBeVisible({ timeout: 10000 });
        await highlightFill(nameInput, unitName);
        await highlightClick(dialog.getByRole("button", { name: /^save$/i }));
        await expect(this.page.getByRole("status")).toContainText(
            "Unit created successfully",
            { timeout: 15000 }
        );
        return unitName;
    }

    async createRandomAttribute(attribute) {
        const suffix = randomInt(1000, 10000);
        const name = `${attribute.name} ${suffix}`;
        const values = attribute.values.map((value) => `${value} ${suffix}`);

        await expect(this.page).toHaveURL(/\/attributes\/?$/i);
        await highlightClick(this.addNewButton);
        const dialog = this.page.getByRole("dialog", { name: /add variation/i });
        const nameInput = dialog.getByPlaceholder("Variation name");
        const addValueButton = dialog.locator("button").nth(1);

        await expect(nameInput).toBeVisible({ timeout: 10000 });
        await highlightFill(nameInput, name);

        const valueInputs = dialog.getByPlaceholder("Enter variation");
        for (let index = 0; index < values.length; index++) {
            const valueInput = valueInputs.nth(index);
            await expect(valueInput).toBeVisible({ timeout: 10000 });
            await valueInput.fill(values[index]);
            if (index < values.length - 1) {
                await highlightClick(addValueButton);
                await expect(valueInputs).toHaveCount(index + 2, {
                    timeout: 5000,
                });
                await this.page.waitForTimeout(300);
            }
        }

        await highlightClick(dialog.getByRole("button", { name: /^save$/i }));
        const status = this.page.getByRole("status");
        await expect(status).toContainText("Attribute created successfully", {
            timeout: 15000,
        });
        await expect(status).not.toContainText("following values already exist");
        return { name, values };
    }
}

module.exports = { CatalogSetupPage };
