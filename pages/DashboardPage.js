const { expect } = require("@playwright/test");
const { BasePage } = require("./BasePage");
const { highlightClick } = require("../utils/watch");

class DashboardPage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        this.profileButton = page.locator(".profile-img").first();
        this.profileLink = page.getByRole("link", {
            name: "Profile",
            exact: true,
        });
        this.logoutMenuButton = page
            .locator(".profile button", { hasText: /logout/i })
            .first();
        this.confirmLogoutButton = page
            .locator(".swal2-popup")
            .getByRole("button", { name: /^logout$/i });

        // Sidebar navigation controls
        this.productMenu = page
            .getByRole("region", { name: "scrollable content" })
            .getByText("Product", { exact: true })
            .first();
        this.addProductLink = page
            .locator('a[href="/product/add"], a[href*="/product/add"]')
            .or(page.getByRole("link", { name: /^add product$/i }))
            .first();
        this.productListLink = page
            .locator('a[href="/product"]')
            .or(page.getByRole("link", { name: /^product list$/i }))
            .first();
        this.unitLink = page.locator('a[href="/units"]');
        this.attributesLink = page.locator('a[href="/attributes"]');
        this.posSaleLink = page.locator('a[href="/pos"]:visible').first();
        this.purchaseLink = page.locator('a[href="/purchase"]:visible').first();
        this.warehouseLink = page.locator('a[href="/warehouse"]:visible').first();
        this.supplierLink = page.locator('a[href="/suppliers"]:visible').first();
        this.bankingLink = page.locator('a[href="/banking"]:visible').first();
        this.contactMenu = page
            .getByRole("region", { name: "scrollable content" })
            .getByText("Contact", { exact: true })
            .first();
        this.financeManagementMenu = page
            .getByRole("region", { name: "scrollable content" })
            .getByText("FINANCE MANAGEMENT", { exact: true })
            .first();
    }

    /**
     * Open the profile menu, click Logout, confirm the modal, and wait for redirect to login.
     */
    async logout() {
        await expect(this.profileButton).toBeVisible({ timeout: 15000 });
        await highlightClick(this.profileButton);

        await expect(this.logoutMenuButton).toBeVisible({ timeout: 10000 });
        await highlightClick(this.logoutMenuButton);

        await expect(this.confirmLogoutButton).toBeVisible({ timeout: 10000 });
        await highlightClick(this.confirmLogoutButton);

        await expect(this.page).toHaveURL(/\/sell-with-us/i, {
            timeout: 15000,
        });
    }

    /**
     * Open the profile menu and navigate to the merchant profile page.
     */
    async goToProfile() {
        await expect(this.profileButton).toBeVisible({ timeout: 15000 });
        await highlightClick(this.profileButton);

        await expect(this.profileLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.profileLink);

        await expect(this.page).toHaveURL(/\/profile\/?$/i, {
            timeout: 15000,
        });
    }

    /**
     * Navigate to Product -> Add Product from the left sidebar.
     */
    async goToAddProduct() {
        await expect(this.productMenu).toBeVisible({ timeout: 15000 });
        if (!(await this.addProductLink.isVisible())) {
            await highlightClick(this.productMenu);
        }

        await expect(this.addProductLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.addProductLink);

        await expect(this.page).toHaveURL(/\/product\/add/i, {
            timeout: 15000,
        });
    }

    /**
     * Navigate to Product -> Product List from the left sidebar.
     */
    async goToProductList() {
        await expect(this.productMenu).toBeVisible({ timeout: 15000 });
        await highlightClick(this.productMenu);

        await expect(this.productListLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.productListLink);

        await expect(this.page).toHaveURL(/\/product\/?$/i, {
            timeout: 15000,
        });
    }

    async goToUnits() {
        await expect(this.productMenu).toBeVisible({ timeout: 15000 });
        if (!(await this.unitLink.isVisible())) {
            await highlightClick(this.productMenu);
        }
        await expect(this.unitLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.unitLink);
        await expect(this.page).toHaveURL(/\/units\/?$/i, { timeout: 15000 });
    }

    async goToAttributes() {
        await expect(this.productMenu).toBeVisible({ timeout: 15000 });
        if (!(await this.attributesLink.isVisible())) {
            await highlightClick(this.productMenu);
        }
        await expect(this.attributesLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.attributesLink);
        await expect(this.page).toHaveURL(/\/attributes\/?$/i, {
            timeout: 15000,
        });
    }

    async goToPosSale() {
        await expect(this.posSaleLink).toBeVisible({ timeout: 15000 });
        await highlightClick(this.posSaleLink);
        await expect(this.page).toHaveURL(/\/pos\/?$/i, { timeout: 15000 });
    }

    async goToBanking() {
        if (!(await this.bankingLink.isVisible())) {
            await highlightClick(this.financeManagementMenu);
        }
        await expect(this.bankingLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.bankingLink);
        await expect(this.page).toHaveURL(/\/banking\/?$/i, {
            timeout: 15000,
        });
    }

    async goToSuppliers() {
        if (!(await this.supplierLink.isVisible())) {
            await highlightClick(this.contactMenu);
        }
        await expect(this.supplierLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.supplierLink);
        await expect(this.page).toHaveURL(/\/suppliers\/?$/i, {
            timeout: 15000,
        });
    }

    async goToWarehouse() {
        await expect(this.warehouseLink).toBeVisible({ timeout: 15000 });
        await highlightClick(this.warehouseLink);
        await expect(this.page).toHaveURL(/\/warehouse\/?$/i, {
            timeout: 15000,
        });
    }

    async goToPurchase() {
        await expect(this.purchaseLink).toBeVisible({ timeout: 15000 });
        await highlightClick(this.purchaseLink);
        await expect(this.page).toHaveURL(/\/purchase\/?$/i, {
            timeout: 15000,
        });
    }
}

module.exports = { DashboardPage };
