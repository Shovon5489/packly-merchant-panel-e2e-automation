const { test, expect } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const {
    generateRandomSingleProduct,
    getRandomImageFromPc,
} = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 7: Add Variant Product & Manage Variations", () => {
    test("logs in, creates a variant product, adds random variations, and updates", async ({
        page,
        loginPage,
        dashboardPage,
        addProductPage,
        productListPage,
        manageVariationPage,
    }) => {
        test.setTimeout(240 * 1000);
        const caseName = "Test Case 7: Add Variant Product & Manage Variations";
        initWatch(11, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const product = generateRandomSingleProduct();
        const thumbnailImage = getRandomImageFromPc();
        const galleryImage = getRandomImageFromPc();
        let variationSummary;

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

            await step(page, "Select Variant product type and fill Weight (Kg)", async () => {
                await addProductPage.selectVariantAndFillWeight(product.weightKg);
                await page.waitForTimeout(3000);
            });

            await step(page, "Upload random Thumbnail Image from PC", async () => {
                await addProductPage.uploadThumbnailImage(thumbnailImage);
            });

            await step(page, "Upload random Product Gallery Image from PC", async () => {
                await addProductPage.uploadGalleryImage(galleryImage);
            });

            await step(page, "Click Add Product button", async () => {
                await addProductPage.submitAddProduct();
                await expect(page).not.toHaveURL(/\/product\/add\/?$/i, {
                    timeout: 15000,
                });
                await page.waitForTimeout(3000);
            });

            await step(page, `Open Product List, match '${product.name}', and click Manage`, async () => {
                if (!/\/product\/?$/i.test(page.url())) {
                    await dashboardPage.goToProductList();
                }
                await productListPage.expectFirstProductNameAndClickManage(
                    product.name
                );
            });

            await step(
                page,
                "Randomly add 1-5 variation attributes with multiple values",
                async () => {
                    variationSummary =
                        await manageVariationPage.addRandomVariationRows();
                }
            );

            await step(
                page,
                `Upload images and random prices/stock for ${variationSummary.attributeCount} attributes (${variationSummary.combinationCount} combinations), then update`,
                async () => {
                    await manageVariationPage.fillAllVariationRows({
                        getImagePath: getRandomImageFromPc,
                        generatePricing: generateRandomSingleProduct,
                    });
                    await manageVariationPage.submitUpdate();
                    await page.waitForTimeout(3000);
                }
            );
        } finally {
            printSummaryTable(caseName);
        }
    });
});
