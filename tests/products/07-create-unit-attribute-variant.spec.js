const { test, expect } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const {
    generateRandomSingleProduct,
    getRandomImageFromPc,
} = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 8: Create Unit, Attribute & Variant Product", () => {
    test("creates a unit and attribute, then uses them in a variant product", async ({
        page,
        loginPage,
        dashboardPage,
        addProductPage,
        productListPage,
        manageVariationPage,
        catalogSetupPage,
    }) => {
        test.setTimeout(300 * 1000);
        const caseName = "Test Case 8: Create Unit, Attribute & Variant Product";
        initWatch(13, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const product = generateRandomSingleProduct();
        const thumbnailImage = getRandomImageFromPc();
        const galleryImage = getRandomImageFromPc();
        const attributeTypes = [
            { name: "Material", values: ["Cotton", "Silk", "Wool", "Linen"] },
            { name: "Color", values: ["Red", "Blue", "Green", "Black"] },
            { name: "Size", values: ["S", "M", "L", "XL"] },
        ];
        const attributeType =
            attributeTypes[Math.floor(Math.random() * attributeTypes.length)];
        let unitName;
        let createdVariation;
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

            await step(page, "Create a random product unit", async () => {
                await dashboardPage.goToUnits();
                unitName = await catalogSetupPage.createRandomUnit();
            });

            await step(page, "Create a random attribute with multiple values", async () => {
                await dashboardPage.goToAttributes();
                createdVariation =
                    await catalogSetupPage.createRandomAttribute(attributeType);
            });

            await step(page, "Click Product and open Add Product", async () => {
                await dashboardPage.goToAddProduct();
            });

            await step(page, `Fill basic details (${product.name})`, async () => {
                await addProductPage.fillBasicDetails(product);
            });

            await step(page, `Select random Category and Brand, and new Unit (${unitName})`, async () => {
                await addProductPage.selectTaxonomyWithUnit(unitName);
            });

            await step(page, "Select Variant product type and fill Weight (Kg)", async () => {
                await addProductPage.selectVariantAndFillWeight(product.weightKg);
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
                `Select new attribute ${createdVariation.name} and its values`,
                async () => {
                    variationSummary =
                        await manageVariationPage.addCreatedVariation(
                            createdVariation
                        );
                }
            );

            await step(
                page,
                `Upload images and fill pricing/stock for ${variationSummary.combinationCount} combinations, then update`,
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
