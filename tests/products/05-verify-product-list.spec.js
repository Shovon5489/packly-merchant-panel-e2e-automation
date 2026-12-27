const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { readLastAddedProduct } = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 6: Verify Added Product in Product List", () => {
    test("opens Product List and asserts 1st product name and stock summary match added product", async ({
        page,
        loginPage,
        dashboardPage,
        productListPage,
    }) => {
        test.setTimeout(90 * 1000);
        const caseName = "Test Case 6: Verify Added Product in Product List";
        initWatch(3, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const addedProduct = readLastAddedProduct();

        try {
            await step(page, "Log in with registered phone and password", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or data/test-data.json."
                    );
                }
                if (!addedProduct || !addedProduct.name) {
                    throw new Error(
                        "No added product found in data/test-data.json. Run Add Single Product first."
                    );
                }
                await loginPage.open();
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
                await page.waitForTimeout(3000);
            });

            await step(page, "Click Product and open Product List", async () => {
                await dashboardPage.goToProductList();
            });

            await step(page, `Assert 1st product Name ('${addedProduct.name}') & Stock (${addedProduct.stockQuantity})`, async () => {
                await productListPage.expectFirstProductDetails({
                    name: addedProduct.name,
                    stockQuantity: addedProduct.stockQuantity,
                });
                await page.waitForTimeout(3000);
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
