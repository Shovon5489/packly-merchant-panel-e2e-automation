const { test, expect } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const {
    generateRandomSingleProduct,
    getRandomImageFromPc,
    saveLastAddedProduct,
} = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 5: Add Single Product", () => {
    test("logs in and adds a new single product with random data and PC images", async ({
        page,
        loginPage,
        dashboardPage,
        addProductPage,
    }) => {
        test.setTimeout(180 * 1000);
        const caseName = "Test Case 5: Add Single Product";
        initWatch(8, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const product = generateRandomSingleProduct();
        const thumbnailImage = getRandomImageFromPc();
        const galleryImage = getRandomImageFromPc();

        try {
            await step(page, "Log in with registered phone and password", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or data/test-data.json."
                    );
                }
                await loginPage.open();
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
                await page.waitForTimeout(3000);
            });

            await step(page, "Click Product and open Add Product", async () => {
                await dashboardPage.goToAddProduct();
            });

            await step(page, `Fill basic details (${product.name})`, async () => {
                await addProductPage.fillBasicDetails(product);
                await page.waitForTimeout(3000);
            });

            await step(page, "Select random Category, Brand, and Unit", async () => {
                await addProductPage.selectTaxonomy();
            });

            await step(page, "Select Single product type and fill price, stock, and weight", async () => {
                await addProductPage.fillPricingAndInventory(product);
                await page.waitForTimeout(3000);
            });

            await step(page, "Upload random Thumbnail Image from PC", async () => {
                await addProductPage.uploadThumbnailImage(thumbnailImage);
            });

            await step(page, "Upload random Product Gallery Image from PC", async () => {
                await addProductPage.uploadGalleryImage(galleryImage);
            });

            await step(page, "Click Add Product button and save added product details", async () => {
                await addProductPage.submitAddProduct();
                await expect(page).not.toHaveURL(/\/product\/add\/?$/i, {
                    timeout: 15000,
                });
                saveLastAddedProduct(product);
                await page.waitForTimeout(3000);
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
