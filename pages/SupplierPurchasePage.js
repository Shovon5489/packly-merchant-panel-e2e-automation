const { expect } = require("@playwright/test");
const { randomInt } = require("crypto");
const { BasePage } = require("./BasePage");
const {
    PurchasePage,
    parseMoney,
    toCents,
    randomSuffix,
} = require("./PurchasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

class SupplierPurchasePage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);
        this.purchaseHelper = new PurchasePage(page);

        this.productRows = page.locator(".table .tbody > .row");
        this.supplierRows = page.locator(".table .tbody > .row");
        this.productSearch = page.getByPlaceholder("Enter Product Name or SKU");
        this.productPickerRows = page
            .locator(".tbody > .row")
            .filter({ hasText: /Stock Summary\s*:/i });
        this.purchaseTable = page
            .locator(".table")
            .filter({ hasText: "Purchase Discount %" });
        this.purchaseRows = this.purchaseTable.locator(".tbody > .row");
    }

    /**
     * Read a random Single product's name and SKU from Product List (/product).
     * Single products are preferred because variant-backed rows can return HTTP 400 on /purchase.
     * @returns {Promise<{name: string, sku: string}>}
     */
    async pickRandomProductFromList() {
        await expect(this.productRows.first()).toBeVisible({ timeout: 15000 });
        const products = await this.productRows.evaluateAll((rows) =>
            rows
                .map((row) => {
                    const cells = [...row.querySelectorAll(".cell")];
                    if (cells.length < 7) return null;
                    const name = (cells[2]?.innerText || "").trim();
                    const sku = (cells[3]?.innerText || "").trim();
                    const type = (cells[6]?.innerText || "").trim();
                    return { name, sku, type };
                })
                .filter((item) => item && item.name && item.sku)
        );

        const singleProducts = products.filter((p) => /^single$/i.test(p.type));
        const pool = singleProducts.length > 0 ? singleProducts : products;
        if (pool.length === 0) {
            throw new Error("No products found in Product List");
        }
        const chosen = pool[randomInt(pool.length)];
        return { name: chosen.name, sku: chosen.sku };
    }

    /**
     * Create a new supplier via PurchasePage.createSupplier (uses PC image).
     */
    async createSupplier(supplier, imagePath) {
        await this.purchaseHelper.createSupplier(supplier, imagePath);
    }

    /**
     * Open the 3-dot action menu for the given supplier and click "Supplier details".
     * @param {string} supplierCompanyName
     */
    async openSupplierDetails(supplierCompanyName) {
        const row = this.supplierRows
            .filter({ hasText: supplierCompanyName })
            .first();
        await expect(row).toBeVisible({ timeout: 15000 });
        const dotToggle = row
            .locator("a.dropdown-toggle, button.dropdown-toggle, .dropdown-toggle")
            .first();
        await highlightClick(dotToggle);

        const detailsItem = row
            .locator("a, button", { hasText: /supplier details|view details/i })
            .first();
        await expect(detailsItem).toBeVisible({ timeout: 10000 });
        await highlightClick(detailsItem);
        await expect(this.page).toHaveURL(/\/supplier\/\d+/i, {
            timeout: 15000,
        });
        await expect(
            this.page.locator(".card").filter({ hasText: /total\s+purchase/i }).first()
        ).toBeVisible({ timeout: 15000 });
    }

    /**
     * Read Total Purchase, Total Amount, Total Paid, and Total Due from Supplier Details.
     */
    async readSupplierSummaryCards() {
        const readCardNumber = async (labelRegex) => {
            const card = this.page
                .locator(".card")
                .filter({ hasText: labelRegex })
                .first();
            await expect(card).toBeVisible({ timeout: 15000 });
            const text = (await card.innerText()).replace(/\s+/g, " ").trim();
            const match = text.match(/([\d,.]+)\s*$/);
            if (!match) {
                throw new Error(`Could not parse card value from: "${text}"`);
            }
            return parseMoney(match[1]);
        };

        return {
            totalPurchase: await readCardNumber(/total\s+purchase/i),
            totalAmountCents: toCents(await readCardNumber(/total\s+amount/i)),
            totalPaidCents: toCents(await readCardNumber(/total\s+paid/i)),
            totalDueCents: toCents(await readCardNumber(/total\s+due/i)),
        };
    }

    /**
     * Assert supplier summary cards match expected values.
     */
    async assertSupplierSummary({
        totalPurchase,
        totalAmountCents,
        totalPaidCents,
        totalDueCents,
    }) {
        const actual = await this.readSupplierSummaryCards();
        expect(actual.totalPurchase, "Supplier Total Purchase").toBe(totalPurchase);
        expect(actual.totalAmountCents, "Supplier Total Amount").toBe(
            totalAmountCents
        );
        expect(actual.totalPaidCents, "Supplier Total Paid").toBe(totalPaidCents);
        expect(actual.totalDueCents, "Supplier Total Due").toBe(totalDueCents);
        return actual;
    }

    /**
     * Navigate to Purchase -> Add Purchase and fill supplier, random warehouse,
     * random date, random reference number, and random PC attachment.
     */
    async openAndFillPurchaseHeader(supplierName, attachmentPath) {
        await this.page.getByRole("link", { name: /^add purchase$/i }).click();
        await this.page.waitForURL(/\/purchase\/add\/?$/i, { timeout: 15000 });
        await this.page.waitForTimeout(2000);

        const supplierInput = this.page
            .locator('input[id^="react-select-"]:visible')
            .nth(0);
        await this.purchaseHelper.selectReactOption(supplierInput, supplierName);

        const warehouseInput = this.page
            .locator('input[id^="react-select-"]:visible')
            .nth(1);
        const warehouses = await this.purchaseHelper.readOptions(warehouseInput);
        if (warehouses.length === 0) {
            throw new Error("No warehouses available in Add Purchase");
        }
        const chosenWarehouse = warehouses[randomInt(warehouses.length)];
        await this.purchaseHelper.selectReactOption(warehouseInput, chosenWarehouse);

        const dateInput = this.page.locator("#datepicker1");
        const dateObj = new Date();
        dateObj.setDate(dateObj.getDate() - randomInt(0, 5));
        await highlightFill(dateInput, formatDate(dateObj));

        const refInput = this.page.locator("#ref");
        await highlightFill(refInput, String(randomInt(100000, 10000000)));

        await this.purchaseHelper.uploadViaLabel(
            this.page.locator('label[for="files"]'),
            this.page.locator("#files"),
            attachmentPath
        );
    }

    /**
     * Search by SKU, press Space, click the matching product row, and fill purchase fields.
     */
    async addProductBySkuAndFillFields(sku) {
        await expect(this.productSearch).toBeVisible({ timeout: 10000 });
        await highlightFill(this.productSearch, sku);
        await this.productSearch.press("Space");

        const matchingRow = this.productPickerRows.filter({ hasText: sku }).first();
        await expect(matchingRow).toBeVisible({ timeout: 15000 });

        const previousCount = await this.purchaseRows.count();
        await highlightClick(matchingRow);
        await expect(this.purchaseRows).toHaveCount(previousCount + 1, {
            timeout: 15000,
        });

        const products = await this.purchaseHelper.fillProductRatesAndQuantities();
        const costs = await this.purchaseHelper.fillPurchaseLevelCosts();
        const calculation = await this.purchaseHelper.assertPurchaseCalculation(
            products,
            costs
        );

        let expectedStatus;
        if (calculation.currentPaidAmount === 0) {
            expectedStatus = "Due";
        } else if (calculation.currentPaidAmount < calculation.grandTotalCents) {
            expectedStatus = "Partial";
        } else {
            expectedStatus = "Paid";
        }

        await this.purchaseHelper.setCurrentPaidAmount(calculation.currentPaidAmount);
        await this.purchaseHelper.savePurchase();

        return {
            products,
            calculation,
            expectedStatus,
            paidCents: calculation.currentPaidAmount,
            dueCents: calculation.grandTotalCents - calculation.currentPaidAmount,
        };
    }

    /**
     * Assert the purchase row's payment status on /purchase.
     */
    async assertPurchaseStatus(supplierName, expectedStatus, expectedGrandTotalCents) {
        const purchaseRow = this.page
            .locator(".tbody > .row")
            .filter({ hasText: supplierName })
            .first();
        await expect(purchaseRow).toBeVisible({ timeout: 20000 });
        const statusCell = purchaseRow.locator(".cell").nth(6);
        const actualStatus = (await statusCell.innerText()).trim();
        const grandTotalCents = toCents(
            parseMoney(await purchaseRow.locator(".cell").nth(7).innerText())
        );

        expect(grandTotalCents).toBe(expectedGrandTotalCents);
        expect(actualStatus.toLowerCase()).toBe(expectedStatus.toLowerCase());
        return actualStatus;
    }

    /**
     * Click Payment Management status on the purchase row, add payment for total due
     * using Petty Cash, random date, random note & reference, and a PC image, then save.
     */
    async settleDueWithPcImage(supplierName, attachmentPath) {
        const purchaseRow = this.page
            .locator(".tbody > .row")
            .filter({ hasText: supplierName })
            .first();
        await expect(purchaseRow).toBeVisible({ timeout: 20000 });
        const statusCell = purchaseRow.locator(".cell").nth(6);
        const currentStatus = (await statusCell.innerText()).trim();

        if (/^paid$/i.test(currentStatus)) {
            return { settled: false, status: "Paid", paidDueCents: 0 };
        }

        const dueCents = toCents(
            parseMoney(await purchaseRow.locator(".cell").nth(8).innerText())
        );
        expect(dueCents).toBeGreaterThan(0);

        await highlightClick(
            statusCell.getByRole("button", { name: /^(partial|due)$/i })
        );
        const statusModal = this.page.locator("#paymentStatusModal");
        await expect(statusModal).toBeVisible({ timeout: 10000 });
        await highlightClick(
            statusModal.getByRole("button", { name: /add payment/i })
        );

        const paymentModal = this.page.locator("#add_payment");
        await expect(paymentModal).toBeVisible({ timeout: 10000 });

        // Read total due shown at the top of the payment modal if present; fallback to row dueCents
        const modalText = await paymentModal.innerText();
        const dueMatch = modalText.match(/total\s*due[^0-9]*([\d,.]+)/i);
        const modalDueCents = dueMatch ? toCents(parseMoney(dueMatch[1])) : dueCents;

        const paymentMethodInput = paymentModal.locator('input[id^="react-select-"]');
        await paymentMethodInput.click();
        const pettyCash = this.page.getByRole("option", { name: /^petty cash$/i });
        await expect(pettyCash).toBeVisible({ timeout: 10000 });
        await pettyCash.click();

        await highlightFill(
            paymentModal.locator('input[name="amount"]'),
            (modalDueCents / 100).toFixed(2)
        );

        const dateObj = new Date();
        dateObj.setDate(dateObj.getDate() - randomInt(0, 3));
        await paymentModal
            .locator('input[type="date"]')
            .first()
            .fill(formatDate(dateObj));

        await highlightFill(
            paymentModal.locator('input[name="note"]'),
            `Supplier due payment ${randomSuffix()}`
        );
        await highlightFill(
            paymentModal.locator('input[name="ref_no"]'),
            String(randomInt(100000, 1000000000))
        );

        await paymentModal.locator('input[type="file"]').last().setInputFiles(attachmentPath);
        await highlightClick(paymentModal.getByRole("button", { name: /^save$/i }));
        await expect(paymentModal).toBeHidden({ timeout: 20000 });

        const refreshedRow = this.page
            .locator(".tbody > .row")
            .filter({ hasText: supplierName })
            .first();
        await expect(refreshedRow.locator(".cell").nth(6)).toContainText(/Paid/i, {
            timeout: 20000,
        });

        return { settled: true, status: "Paid", paidDueCents: modalDueCents };
    }
}

module.exports = { SupplierPurchasePage };
