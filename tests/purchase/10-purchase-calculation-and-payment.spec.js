const { randomInt } = require("crypto");
const { test, expect } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { getRandomImageFromPc } = require("../../utils/productDataGenerator");
const {
    getRandomDownloadFile,
    randomPhone,
    toCents,
} = require("../../pages/PurchasePage");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 10: Purchase Calculation and Payment", () => {
    test("creates a supplier, warehouse, purchase, and verifies the final cash balance", async ({
        page,
        loginPage,
        dashboardPage,
        purchasePage,
    }) => {
        test.setTimeout(420 * 1000);
        const caseName = "Test Case 10: Purchase Calculation and Payment";
        initWatch(10, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const supplier = {
            companyName: `QA-S${randomInt(100000, 1000000)}`,
            contactPerson: `QA Contact ${randomInt(1000, 10000)}`,
            phone: randomPhone(),
            email: `supplier.${Date.now()}@example.com`,
            address: `House ${randomInt(1, 100)}, Road ${randomInt(1, 30)}, Dhaka`,
        };
        const warehouse = {
            name: `QA-WH-${randomInt(100000, 1000000)}`,
            phone: randomPhone(),
            address: `Sector ${randomInt(1, 20)}, Uttara, Dhaka`,
        };
        const supplierImage = getRandomImageFromPc(2 * 1024 * 1024);
        const purchaseAttachment = getRandomDownloadFile();
        let baselineCashCents;
        let calculation;
        let products;
        let settlement;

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

            await step(page, "Read the initial Cash in Hand balance", async () => {
                await dashboardPage.goToBanking();
                baselineCashCents = toCents(await purchasePage.readCashInHand());
                if (baselineCashCents <= 0) {
                    throw new Error("Cash in Hand must have a positive starting balance");
                }
            });

            await step(page, "Create a supplier with random contact details and image", async () => {
                await dashboardPage.goToSuppliers();
                await purchasePage.createSupplier(supplier, supplierImage);
            });

            await step(page, "Create a warehouse with random contact details", async () => {
                await dashboardPage.goToWarehouse();
                await purchasePage.createWarehouse(warehouse);
            });

            await step(page, "Open Add Purchase and select the new supplier and warehouse", async () => {
                await dashboardPage.goToPurchase();
                await page.getByRole("link", { name: /^add purchase$/i }).click();
                await page.waitForURL(/\/purchase\/add\/?$/i, { timeout: 15000 });
                await page.waitForTimeout(2500);

                const supplierInput = page.locator(
                    'input[id^="react-select-"]:visible'
                ).first();
                await purchasePage.selectReactOption(
                    supplierInput,
                    supplier.companyName
                );
                const warehouseInput = page.locator(
                    'input[id^="react-select-"]:visible'
                ).nth(1);
                await purchasePage.selectReactOption(
                    warehouseInput,
                    warehouse.name
                );

                const purchaseDate = page.locator("#datepicker1");
                const today = new Date();
                await purchaseDate.fill(
                    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(
                        2,
                        "0"
                    )}-${String(today.getDate()).padStart(2, "0")}`
                );
                await purchasePage.uploadViaLabel(
                    page.locator('label[for="files"]'),
                    page.locator("#files"),
                    purchaseAttachment
                );
            });

            await step(page, "Add two or three random products with quantities and rates", async () => {
                const selected = await purchasePage.addRandomProducts(3);
                products = await purchasePage.fillProductRatesAndQuantities();
                if (products.length !== selected.length) {
                    throw new Error("The number of configured items did not match selected products");
                }
            });

            await step(page, "Assert item totals, discounts, VAT, and grand total", async () => {
                const costs = await purchasePage.fillPurchaseLevelCosts();
                calculation = await purchasePage.assertPurchaseCalculation(
                    products,
                    costs
                );
                if (calculation.grandTotalCents > baselineCashCents) {
                    throw new Error(
                        `Purchase total ${calculation.grandTotal.toFixed(2)} exceeds Cash in Hand ${(
                            baselineCashCents / 100
                        ).toFixed(2)}`
                    );
                }
            });

            await step(page, "Choose a random current payment and save the purchase", async () => {
                await purchasePage.setCurrentPaidAmount(
                    calculation.currentPaidAmount
                );
                await purchasePage.savePurchase();
            });

            await step(page, "Pay any remaining due and verify the purchase is Paid", async () => {
                settlement = await purchasePage.settlePurchaseDue(
                    supplier.companyName,
                    calculation.grandTotalCents
                );
            });

            await step(page, "Reconcile Cash in Hand against all purchase payments", async () => {
                await dashboardPage.goToBanking();
                const finalCashCents = toCents(
                    await purchasePage.readCashInHand()
                );
                const expectedCashCents =
                    baselineCashCents - calculation.grandTotalCents;
                expect(finalCashCents).toBe(expectedCashCents);
            });
        } finally {
            printSummaryTable(caseName);
        }

        test.info().annotations.push({
            type: "Purchase calculation",
            description: `${products.length} products; grand total ${calculation.grandTotal.toFixed(2)}; initial payment ${(calculation.currentPaidAmount / 100).toFixed(2)}; final status ${settlement.status}`,
        });
    });
});
