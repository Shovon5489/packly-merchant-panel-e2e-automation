const { randomInt } = require("crypto");
const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { getRandomImageFromPc } = require("../../utils/productDataGenerator");
const { randomPhone } = require("../../pages/PurchasePage");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 12: Supplier Purchase & Due Settlement Verification", () => {
    test("creates a supplier, purchases a random product with random payment mode, settles due, and verifies supplier totals", async ({
        page,
        loginPage,
        dashboardPage,
        supplierPurchasePage,
    }) => {
        test.setTimeout(420 * 1000);
        const caseName = "Test Case 12: Supplier Purchase & Due Settlement Verification";
        initWatch(9, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const supplier = {
            companyName: `QA-Sup-${randomInt(100000, 1000000)}`,
            contactPerson: `QA Person ${randomInt(1000, 10000)}`,
            phone: randomPhone(),
            email: `qa.supplier.${Date.now()}@example.com`,
            address: `House ${randomInt(1, 100)}, Road ${randomInt(1, 30)}, Dhaka`,
        };
        const supplierImage = getRandomImageFromPc(2 * 1024 * 1024);
        const purchaseAttachment = getRandomImageFromPc(2 * 1024 * 1024);
        const paymentAttachment = getRandomImageFromPc(2 * 1024 * 1024);

        let selectedProduct;
        let purchaseResult;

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

            await step(page, "Open Product List and read a random product name and SKU", async () => {
                await dashboardPage.goToProductList();
                selectedProduct = await supplierPurchasePage.pickRandomProductFromList();
                console.log("Selected product from Product List:", selectedProduct);
            });

            await step(page, "Create a new supplier with random details and PC image", async () => {
                await dashboardPage.goToSuppliers();
                await supplierPurchasePage.createSupplier(supplier, supplierImage);
            });

            await step(page, "Open Supplier Details and assert all initial totals are 0", async () => {
                await supplierPurchasePage.openSupplierDetails(supplier.companyName);
                await supplierPurchasePage.assertSupplierSummary({
                    totalPurchase: 0,
                    totalAmountCents: 0,
                    totalPaidCents: 0,
                    totalDueCents: 0,
                });
            });

            await step(
                page,
                "Open Add Purchase, select supplier/warehouse/date/reference/image, add SKU and fill fields",
                async () => {
                    await dashboardPage.goToPurchase();
                    await supplierPurchasePage.openAndFillPurchaseHeader(
                        supplier.companyName,
                        purchaseAttachment
                    );
                    purchaseResult = await supplierPurchasePage.addProductBySkuAndFillFields(
                        selectedProduct.sku
                    );
                }
            );

            await step(
                page,
                "Verify purchase payment status (Due / Partial / Paid) in Purchase List",
                async () => {
                    await dashboardPage.goToPurchase();
                    await supplierPurchasePage.assertPurchaseStatus(
                        supplier.companyName,
                        purchaseResult.expectedStatus,
                        purchaseResult.calculation.grandTotalCents
                    );
                }
            );

            await step(
                page,
                "Open Supplier Details and verify Total Purchase, Total Amount, Total Paid, and Total Due",
                async () => {
                    await dashboardPage.goToSuppliers();
                    await supplierPurchasePage.openSupplierDetails(supplier.companyName);
                    await supplierPurchasePage.assertSupplierSummary({
                        totalPurchase: 1,
                        totalAmountCents: purchaseResult.calculation.grandTotalCents,
                        totalPaidCents: purchaseResult.paidCents,
                        totalDueCents: purchaseResult.dueCents,
                    });
                }
            );

            await step(
                page,
                "Settle any remaining due via Payment Management (Petty Cash + PC image) and verify Paid status",
                async () => {
                    await dashboardPage.goToPurchase();
                    await supplierPurchasePage.settleDueWithPcImage(
                        supplier.companyName,
                        paymentAttachment
                    );
                }
            );

            await step(
                page,
                "Open Supplier Details again and assert Total Due is 0 and Total Paid equals Total Amount",
                async () => {
                    await dashboardPage.goToSuppliers();
                    await supplierPurchasePage.openSupplierDetails(supplier.companyName);
                    await supplierPurchasePage.assertSupplierSummary({
                        totalPurchase: 1,
                        totalAmountCents: purchaseResult.calculation.grandTotalCents,
                        totalPaidCents: purchaseResult.calculation.grandTotalCents,
                        totalDueCents: 0,
                    });
                }
            );
        } finally {
            printSummaryTable(caseName);
        }

        test.info().annotations.push({
            type: "Supplier Purchase Flow",
            description: `Supplier ${supplier.companyName}; Product ${selectedProduct.name} (${selectedProduct.sku}); Initial status ${purchaseResult.expectedStatus}; Grand Total ${purchaseResult.calculation.grandTotal.toFixed(2)}`,
        });
    });
});
