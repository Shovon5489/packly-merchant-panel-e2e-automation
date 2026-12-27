const os = require("os");
const path = require("path");
const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 9: POS Sale Calculation and Invoice", () => {
    test("adds five random products as category/brand filters yield them, verifies totals, and downloads invoice", async ({
        page,
        loginPage,
        dashboardPage,
        posSalePage,
    }) => {
        test.setTimeout(420 * 1000);
        const caseName = "Test Case 9: POS Sale Calculation and Invoice";
        initWatch(6, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        let selectionSummary;
        let calculation;
        let invoicePath;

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

            await step(page, "Open POS Sale", async () => {
                await dashboardPage.goToPosSale();
            });

            await step(
                page,
                "Randomly check category/brand filters, add products as soon as found, and stop after five products",
                async () => {
                    selectionSummary = await posSalePage.addFiveRandomProducts();
                }
            );

            await step(
                page,
                "Set each product's discount and VAT, add cash discount, and assert grand total",
                async () => {
                    calculation =
                        await posSalePage.applyRatesAndAssertCalculation();
                }
            );

            await step(page, "Select a customer", async () => {
                await posSalePage.selectRandomCustomer();
            });

            await step(page, "Sell and save the invoice PDF to Downloads", async () => {
                invoicePath = await posSalePage.sellAndSavePdf(
                    path.join(os.homedir(), "Downloads")
                );
                console.log(`Invoice PDF saved: ${invoicePath}`);
            });
        } finally {
            printSummaryTable(caseName);
        }

        test.info().annotations.push({
            type: "POS sale",
            description: `${selectionSummary.products.length} products across ${selectionSummary.pairCount} category/brand pairs; grand total ${calculation.actualGrandTotal.toFixed(2)}; invoice ${invoicePath}`,
        });
    });
});
