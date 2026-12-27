const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class LoginPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.phoneInput = page.locator('input[name="phone"]');
        this.passwordInput = page.locator('input[name="password"]');
        this.submitButton = page.getByRole("button", { name: /^submit$/i });
        this.forgotPasswordLink = page
            .locator("small")
            .filter({ hasText: /^forgot password\?$/i })
            .first();
        this.createAccountButton = page.getByRole("button", {
            name: /create a new account/i,
        });
    }

    async open() {
        await this.navigate("/");
        await expect(this.createAccountButton).toBeVisible();
    }

    /**
     * Fill phone number and password on the login form and click Submit.
     * @param {string} phoneNumber
     * @param {string} password
     */
    async login(phoneNumber, password) {
        await expect(this.phoneInput).toBeVisible();
        await expect(this.passwordInput).toBeVisible();
        await highlightFill(this.phoneInput, phoneNumber);
        await highlightFill(this.passwordInput, password);
        await expect(this.submitButton).toBeVisible();
        await highlightClick(this.submitButton);
    }

    /**
     * Assert that login succeeded and navigated away from /sell-with-us.
     */
    async expectLoginSuccess() {
        await expect(this.page).not.toHaveURL(/\/sell-with-us\/?$/i, {
            timeout: 15000,
        });
    }
}

module.exports = { LoginPage };
