const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

class ProfilePage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.profileImage = page.locator('img[alt="Profile"]');
        this.profileImageLabel = page.locator('label[for="files"]');
        this.profileImageInput = page.locator('input[type="file"]#files');
        this.profileNameInput = page.getByRole("textbox", {
            name: "Profile Name",
        });
        this.emailInput = page.getByRole("textbox", { name: "Email" });
        this.phoneInput = page.getByRole("spinbutton", { name: "Phone" });
        this.updateButton = page.getByRole("button", { name: /^update$/i });

        this.emailChangeNotice = page.getByText(
            "If you want to change your mail. Please contact with Admin",
            { exact: true }
        );
        this.phoneChangeNotice = page.getByText(
            "If you want to change your phone number. Please contact with Admin",
            { exact: true }
        );
    }

    async open() {
        await expect(this.page).toHaveURL(/\/profile\/?$/i, {
            timeout: 15000,
        });
        await expect(this.profileNameInput).toBeVisible({ timeout: 15000 });
    }

    /**
     * Choose a local image for the profile picture.
     * @param {string} imagePath
     */
    async uploadProfileImage(imagePath) {
        await expect(this.profileImage).toBeVisible({ timeout: 10000 });
        const previousImage = await this.profileImage.getAttribute("src");
        if (!previousImage) {
            throw new Error("Could not read the current profile picture source");
        }
        await expect(this.profileImageLabel).toBeVisible();
        await this.profileImageLabel.scrollIntoViewIfNeeded();

        const [fileChooser] = await Promise.all([
            this.page.waitForEvent("filechooser", { timeout: 5000 }).catch(() => null),
            highlightClick(this.profileImageLabel),
        ]);

        if (fileChooser) {
            await fileChooser.setFiles(imagePath);
        } else {
            await this.profileImageInput.setInputFiles(imagePath);
        }

        await expect(this.profileImage).not.toHaveAttribute("src", previousImage, {
            timeout: 15000,
        });
        return previousImage;
    }

    /**
     * Update the editable profile name and verify it persists after reload.
     * @param {string} name
     * @param {string} previousImage
     */
    async updateProfileName(name, previousImage) {
        await expect(this.profileNameInput).toBeVisible();
        await highlightFill(this.profileNameInput, name);
        await expect(this.updateButton).toBeEnabled();
        await highlightClick(this.updateButton);

        await this.page.reload({ waitUntil: "domcontentloaded" });
        await expect(this.profileNameInput).toHaveValue(name, {
            timeout: 15000,
        });
        await expect(this.profileImage).not.toHaveAttribute("src", previousImage, {
            timeout: 15000,
        });
    }

    async expectEmailChangeNotice() {
        await expect(this.emailInput).toBeVisible();
        await this.emailInput.click();
        await expect(this.emailChangeNotice).toBeVisible({ timeout: 5000 });
    }

    async expectPhoneChangeNotice() {
        await expect(this.phoneInput).toBeVisible();
        await this.phoneInput.click();
        await expect(this.phoneChangeNotice).toBeVisible({ timeout: 5000 });
    }
}

module.exports = { ProfilePage };
