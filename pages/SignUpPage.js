const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class SignUpPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        // Landing / Sign-up phone step controls
        this.createAccountButton = page.getByRole("button", {
            name: /create a new account/i,
        });
        this.phoneInput = page.locator('input[name="phone"]');
        this.continueButton = page.getByRole("button", { name: /^continue$/i });
        this.backToLoginButton = page.getByRole("button", {
            name: /login to your account/i,
        });
        this.loginPasswordInput = page.locator('input[name="password"]');

        // Sign-up OTP verification controls
        this.otpSentNotice = page.getByText(/an otp has been sent to/i);
        this.otpInputs = page.locator('form input[type="text"]:visible');
        this.verifyOtpButton = page.getByRole("button", {
            name: /verify with otp/i,
        });

        // Create Password & Confirm Password step controls
        this.createPasswordPrompt = page.getByText(/create a password to continue/i);
        this.createPasswordInput = page.getByRole("textbox", {
            name: /create password/i,
        });
        this.confirmPasswordInput = page.getByRole("textbox", {
            name: /confirm password/i,
        });
        this.submitButton = page.getByRole("button", { name: /^submit$/i });

        // Profile info step controls (after password submit)
        this.fullNameInput = page
            .locator(
                'input[name="name"], input[name="full_name"], input[name="fullName"]'
            )
            .or(page.getByRole("textbox", { name: /full name|name/i }))
            .first();
        this.emailInput = page
            .locator('input[type="email"], input[name="email"]')
            .or(page.getByRole("textbox", { name: /email/i }))
            .first();
        this.nextButton = page.getByRole("button", { name: /^next$/i });

        // Business / Shop details step controls (after Next)
        this.shopNameInput = page
            .locator(
                'input[name*="business" i], input[name*="shop" i], input[name*="store" i]'
            )
            .or(
                page.getByRole("textbox", {
                    name: /business name|shop name|store name|business|shop/i,
                })
            )
            .first();
        this.websiteInput = page
            .locator(
                'input[name*="website" i], input[name*="facebook" i], input[name*="url" i], input[name*="link" i], input[type="url"]'
            )
            .or(
                page.getByRole("textbox", {
                    name: /website|facebook|link|url/i,
                })
            )
            .first();
        this.addressInput = page
            .locator('textarea[name*="address" i], input[name*="address" i]')
            .or(page.getByRole("textbox", { name: /address/i }))
            .first();

        // Validation / status messages (exclude the watch banner)
        this.alreadyRegisteredMessage = page
            .locator('[role="status"]')
            .filter({ hasText: /phone number is already registered/i })
            .first();
    }

    async open() {
        await this.navigate("/");
        await expect(this.createAccountButton).toBeVisible();
    }

    async clickCreateNewAccount() {
        await expect(this.createAccountButton).toBeVisible();
        await highlightClick(this.createAccountButton);
        await expect(this.phoneInput).toBeVisible();
    }

    /**
     * @param {string} phoneNumber
     */
    async enterPhoneNumber(phoneNumber) {
        await expect(this.phoneInput).toBeVisible();
        await highlightFill(this.phoneInput, phoneNumber);
    }

    async clickContinue() {
        await expect(this.continueButton).toBeVisible();
        await highlightClick(this.continueButton);
    }

    /**
     * Wait after clicking Continue on sign-up to see whether OTP is sent
     * or the phone number is already registered.
     * @returns {Promise<"otp" | "already_registered">}
     */
    async waitForSignupContinueOutcome() {
        return Promise.race([
            this.otpSentNotice
                .waitFor({ state: "visible", timeout: 15000 })
                .then(() => "otp"),
            this.alreadyRegisteredMessage
                .waitFor({ state: "visible", timeout: 15000 })
                .then(() => "already_registered"),
        ]);
    }

    /**
     * Assert that the already-registered phone error message is displayed.
     * @param {string} [expectedText="Phone number is already registered"]
     */
    async expectAlreadyRegisteredMessage(
        expectedText = "Phone number is already registered"
    ) {
        await expect(this.alreadyRegisteredMessage).toBeVisible();
        await expect(this.alreadyRegisteredMessage).toContainText(
            new RegExp(expectedText, "i")
        );
    }

    /**
     * Click Login to your Account to return to the login form.
     */
    async clickBackToLogin() {
        await expect(this.backToLoginButton).toBeVisible();
        await highlightClick(this.backToLoginButton);
        await expect(this.loginPasswordInput).toBeVisible();
    }

    /**
     * Wait for the OTP step to appear and fill the OTP inputs.
     * @param {string} otp
     */
    async enterOtp(otp) {
        await expect(this.otpSentNotice).toBeVisible();
        const digits = String(otp).trim().split("");
        const count = await this.otpInputs.count();

        if (count === 1) {
            await highlightFill(this.otpInputs.first(), String(otp).trim());
            return;
        }

        if (digits.length > count) {
            throw new Error(
                `OTP length (${digits.length}) exceeds visible OTP inputs (${count})`
            );
        }

        for (let i = 0; i < digits.length; i++) {
            await highlightFill(this.otpInputs.nth(i), digits[i]);
        }
    }

    /**
     * Fill OTP digits and click Verify with OTP if the form did not auto-submit.
     * @param {string} otp
     */
    async verifyWithOtp(otp) {
        await this.enterOtp(otp);

        const transitioned = await this.createPasswordPrompt
            .waitFor({ state: "visible", timeout: 2500 })
            .then(() => true)
            .catch(() => false);

        if (
            !transitioned &&
            (await this.verifyOtpButton.isVisible().catch(() => false))
        ) {
            await highlightClick(this.verifyOtpButton);
        }

        await expect(this.createPasswordPrompt).toBeVisible({ timeout: 15000 });
    }

    /**
     * Fill Create Password & Confirm Password fields and click Submit.
     * @param {string} password
     */
    async setPasswordAndSubmit(password) {
        await expect(this.createPasswordInput).toBeVisible({ timeout: 15000 });
        await expect(this.confirmPasswordInput).toBeVisible({ timeout: 15000 });
        await highlightFill(this.createPasswordInput, password);
        await highlightFill(this.confirmPasswordInput, password);
        await expect(this.submitButton).toBeEnabled({ timeout: 5000 });
        await highlightClick(this.submitButton);
    }

    /**
     * Fill random full name and email on the profile step and click Next.
     * @param {string} fullName
     * @param {string} email
     */
    async fillProfileAndClickNext(fullName, email) {
        await expect(this.fullNameInput).toBeVisible({ timeout: 15000 });
        await expect(this.emailInput).toBeVisible({ timeout: 15000 });
        await highlightFill(this.fullNameInput, fullName);
        await highlightFill(this.emailInput, email);
        await expect(this.nextButton).toBeEnabled({ timeout: 5000 });
        await highlightClick(this.nextButton);
    }

    /**
     * Fill random business/shop name, website/Facebook link, and address, then click Submit.
     * @param {string} shopName
     * @param {string} websiteUrl
     * @param {string} address
     */
    async fillBusinessDetailsAndSubmit(shopName, websiteUrl, address) {
        await expect(this.shopNameInput).toBeVisible({ timeout: 15000 });
        await expect(this.websiteInput).toBeVisible({ timeout: 15000 });
        await expect(this.addressInput).toBeVisible({ timeout: 15000 });
        await highlightFill(this.shopNameInput, shopName);
        await highlightFill(this.websiteInput, websiteUrl);
        await highlightFill(this.addressInput, address);
        await expect(this.submitButton).toBeEnabled({ timeout: 5000 });
        await highlightClick(this.submitButton);
    }
}

module.exports = { SignUpPage };
