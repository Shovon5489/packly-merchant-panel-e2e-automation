const os = require("os");
const path = require("path");
const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { getRandomImageFromPc } = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 11: Stock Report & Add Sale Stock Verification", () => {
    test("reads 3 random products from Stock Report, creates a sale (qty <= 10), saves invoice, and verifies deducted stock", async ({
        page,
        loginPage,
        stockSalePage,
    }) => {
        test.setTimeout(420 * 1000);
        const caseName = "Test Case 11: Stock Report & Add Sale Stock Verification";
        initWatch(9, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const attachmentImage = getRandomImageFromPc(2 * 1024 * 1024);
        let selectedProducts = [];
        let soldProducts = [];
        let invoicePath = "";
        let stockChecks = [];

        try {
            await step(page, "Log in with registered merchant credentials", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or data/test-data.json."
                    );
                }
                await loginPage.open();
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
            });

            await step(page, "Open Stock -> Stock Report", async () => {
                await stockSalePage.goToStockReport();
            });

            await step(
                page,
                "Read 3 random products (name, SKU, stock quantity) from a random Stock Report page",
                async () => {
                    selectedProducts = await stockSalePage.pickRandomProductsFromStockReport(3);
                    console.log("Selected products from Stock Report:", selectedProducts);
                }
            );

            await step(page, "Open Sales -> Add Sales", async () => {
                await stockSalePage.goToAddSale();
            });

            await step(
                page,
                "Select random customer, random Sale/Due dates, and upload PC image",
                async () => {
                    await stockSalePage.selectRandomCustomer();
                    await stockSalePage.selectRandomSaleAndDueDates();
                    await stockSalePage.uploadAttachment(attachmentImage);
                }
            );

            await step(
                page,
                "Search each of the 3 SKUs one by one and select them",
                async () => {
                    await stockSalePage.searchAndSelectProductsBySku(selectedProducts);
                }
            );

            await step(
                page,
                "Fill sale fields with quantity <= 10 per product and summary fields",
                async () => {
                    soldProducts = await stockSalePage.fillSaleFields(selectedProducts);
                }
            );

            await step(
                page,
                "Click Add button and save invoice PDF to Downloads",
                async () => {
                    invoicePath = await stockSalePage.submitSaleAndSavePdf(
                        path.join(os.homedir(), "Downloads")
                    );
                    console.log(`Sale invoice PDF saved: ${invoicePath}`);
                }
            );

            await step(
                page,
                "Return to Stock Report, search each SKU, and verify stock decreased by sold quantity",
                async () => {
                    await stockSalePage.goToStockReport();
                    stockChecks = await stockSalePage.verifyUpdatedStockInReport(soldProducts);
                }
            );
        } finally {
            printSummaryTable(caseName);
        }

        test.info().annotations.push({
            type: "Stock Sale Verification",
            description: `${stockChecks.map((c) => `${c.sku}:${c.status}(${c.stockQuantity}-${c.soldQuantity}=${c.actualStock})`).join(", ")}; invoice ${invoicePath}`,
        });
    });
});
