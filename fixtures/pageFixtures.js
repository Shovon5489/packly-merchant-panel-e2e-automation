const { test: base, expect } = require("@playwright/test");
const { LoginPage } = require("../pages/LoginPage");
const { SignUpPage } = require("../pages/SignUpPage");
const { ForgotPasswordPage } = require("../pages/ForgotPasswordPage");
const { DashboardPage } = require("../pages/DashboardPage");
const { ProfilePage } = require("../pages/ProfilePage");
const { AddProductPage } = require("../pages/AddProductPage");
const { ProductListPage } = require("../pages/ProductListPage");
const { ManageVariationPage } = require("../pages/ManageVariationPage");
const { CatalogSetupPage } = require("../pages/CatalogSetupPage");
const { PosSalePage } = require("../pages/PosSalePage");
const { PurchasePage } = require("../pages/PurchasePage");
const { StockSalePage } = require("../pages/StockSalePage");
const { SupplierPurchasePage } = require("../pages/SupplierPurchasePage");

/**
 * Custom test fixtures providing initialized Page Objects.
 */
const test = base.extend({
    loginPage: async ({ page }, use) => {
        await use(new LoginPage(page));
    },
    signUpPage: async ({ page }, use) => {
        await use(new SignUpPage(page));
    },
    forgotPasswordPage: async ({ page }, use) => {
        await use(new ForgotPasswordPage(page));
    },
    dashboardPage: async ({ page }, use) => {
        await use(new DashboardPage(page));
    },
    profilePage: async ({ page }, use) => {
        await use(new ProfilePage(page));
    },
    addProductPage: async ({ page }, use) => {
        await use(new AddProductPage(page));
    },
    productListPage: async ({ page }, use) => {
        await use(new ProductListPage(page));
    },
    manageVariationPage: async ({ page }, use) => {
        await use(new ManageVariationPage(page));
    },
    catalogSetupPage: async ({ page }, use) => {
        await use(new CatalogSetupPage(page));
    },
    posSalePage: async ({ page }, use) => {
        await use(new PosSalePage(page));
    },
    purchasePage: async ({ page }, use) => {
        await use(new PurchasePage(page));
    },
    stockSalePage: async ({ page }, use) => {
        await use(new StockSalePage(page));
    },
    supplierPurchasePage: async ({ page }, use) => {
        await use(new SupplierPurchasePage(page));
    },
});

module.exports = { test, expect };
