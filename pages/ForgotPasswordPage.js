const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class ForgotPasswordPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.forgotPasswordLink = page
            .locator("small")
            .filter({ hasText: /^forgot password\?$/i })
            .first();
        this.phoneInput = page.locator('input[name="phone"]');
        this.sendOtpButton = page.getByRole("button", { name: /^send otp$/i });

        // Forgot Password OTP verification controls
        this.forgotOtpPrompt = page.getByRole("heading", {
            name: /otp verification/i,
        });
        this.forgotOtpInputs = page.locator(
            'input[aria-label^="Please enter OTP character"]'
        );
        this.fallbackOtpInputs = page.locator('form input[type="text"]:visible');
        this.verifyButton = page.getByRole("button", { name: /^verify$/i });

        // Password reset controls
        this.newPasswordInput = page
            .locator('input[type="password"]:visible')
            .nth(0);
        this.confirmNewPasswordInput = page
            .locator('input[type="password"]:visible')
            .nth(1);
        this.submitButton = page.getByRole("button", { name: /^submit$/i });
    }

    /**
     * Click Forgot password? on the login form.
     */
    async openFromLogin() {
        await expect(this.forgotPasswordLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.forgotPasswordLink);
        await expect(this.phoneInput).toBeVisible({ timeout: 10000 });
        await expect(this.sendOtpButton).toBeVisible({ timeout: 10000 });
    }

    /**
     * Enter registered phone number and click Send OTP.
     * @param {string} phoneNumber
     */
    async requestOtp(phoneNumber) {
        await expect(this.phoneInput).toBeVisible();
        await highlightFill(this.phoneInput, phoneNumber);
        await expect(this.sendOtpButton).toBeEnabled({ timeout: 5000 });
        await highlightClick(this.sendOtpButton);
        await expect(this.forgotOtpPrompt).toBeVisible({ timeout: 15000 });
    }

    /**
     * Enter OTP for Forgot Password and wait for the password reset fields.
     * @param {string} otp
     */
    async verifyOtp(otp) {
        await expect(this.forgotOtpPrompt).toBeVisible();
        const digits = String(otp).trim().split("");
        const otpLocator =
            (await this.forgotOtpInputs.count()) > 0
                ? this.forgotOtpInputs
                : this.fallbackOtpInputs;
        const count = await otpLocator.count();

        if (count === 1) {
            await highlightFill(otpLocator.first(), String(otp).trim());
        } else {
            if (digits.length > count) {
                throw new Error(
                    `OTP length (${digits.length}) exceeds visible OTP inputs (${count})`
                );
            }
            for (let i = 0; i < digits.length; i++) {
                await highlightFill(otpLocator.nth(i), digits[i]);
            }
        }

        const passwordVisible = await this.newPasswordInput
            .waitFor({ state: "visible", timeout: 2500 })
            .then(() => true)
            .catch(() => false);

        if (
            !passwordVisible &&
            (await this.verifyButton.isVisible().catch(() => false))
        ) {
            await highlightClick(this.verifyButton);
        }

        await expect(this.newPasswordInput).toBeVisible({ timeout: 15000 });
        await expect(this.confirmNewPasswordInput).toBeVisible({ timeout: 15000 });
    }

    /**
     * Enter new password and confirm password, then click Submit.
     * @param {string} newPassword
     */
    async resetPasswordAndSubmit(newPassword) {
        await expect(this.newPasswordInput).toBeVisible({ timeout: 15000 });
        await expect(this.confirmNewPasswordInput).toBeVisible({ timeout: 15000 });
        await highlightFill(this.newPasswordInput, newPassword);
        await highlightFill(this.confirmNewPasswordInput, newPassword);
        await expect(this.submitButton).toBeEnabled({ timeout: 5000 });
        await highlightClick(this.submitButton);
    }
}

module.exports = { ForgotPasswordPage };
