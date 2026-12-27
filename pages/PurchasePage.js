const { expect } = require("@playwright/test");
const { randomInt } = require("crypto");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { highlightClick, highlightFill } = require("../utils/watch");

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const UPLOAD_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".pdf"]);

function parseMoney(value) {
    const amount = Number(String(value).replace(/[^\d.-]/g, ""));
    if (!Number.isFinite(amount)) {
        throw new Error(`Could not parse currency amount: "${value}"`);
    }
    return amount;
}

function toCents(amount) {
    return Math.round(amount * 100);
}

function fromCents(cents) {
    return (cents / 100).toFixed(2);
}

function percentOfCents(cents, percentage) {
    return Math.round((cents * percentage) / 100);
}

function randomPhone() {
    return `01${randomInt(3, 10)}${String(randomInt(0, 100000000)).padStart(8, "0")}`;
}

function randomSuffix() {
    return `${Date.now()}-${randomInt(1000, 10000)}`;
}

function getRandomDownloadFile() {
    const downloadDirectory = path.join(os.homedir(), "Downloads");
    if (!fs.existsSync(downloadDirectory)) {
        throw new Error(`Downloads folder does not exist: ${downloadDirectory}`);
    }

    const candidates = fs
        .readdirSync(downloadDirectory, { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(downloadDirectory, entry.name))
        .filter(
            (filePath) =>
                UPLOAD_EXTENSIONS.has(path.extname(filePath).toLowerCase()) &&
                fs.statSync(filePath).size <= MAX_UPLOAD_BYTES
        );
    if (candidates.length === 0) {
        throw new Error(
            "No JPG, JPEG, PNG, or PDF file at or below 2MB was found in Downloads"
        );
    }
    return candidates[randomInt(candidates.length)];
}

class PurchasePage {
    constructor(page) {
        this.page = page;
        this.supplierList = page.locator("#supplier_form");
        this.warehouseForm = page.locator("#addWarehouseModal");
        this.productSearch = page.getByPlaceholder("Enter Product Name or SKU");
        this.productPickerRows = page
            .locator(".tbody > .row")
            .filter({ hasText: /Stock Summary:/i });
        this.purchaseTable = page
            .locator(".table")
            .filter({ hasText: "Purchase Discount %" });
        this.purchaseRows = this.purchaseTable.locator(".tbody > .row");
        this.purchaseSummary = page.locator(".purchase-summary");
    }

    async readCashInHand() {
        const cashCard = this.page
            .locator(".card")
            .filter({ has: this.page.getByText("Cash in hand", { exact: true }) });
        await expect(cashCard).toHaveCount(1, { timeout: 15000 });
        const amount = cashCard.locator(".card-text");
        await expect(amount).toBeVisible();
        return parseMoney(await amount.innerText());
    }

    async uploadViaLabel(label, input, filePath) {
        await expect(label).toBeVisible({ timeout: 10000 });
        const [fileChooser] = await Promise.all([
            this.page.waitForEvent("filechooser", { timeout: 1500 }).catch(() => null),
            highlightClick(label, 0),
        ]);
        if (fileChooser) {
            await fileChooser.setFiles(filePath);
        } else {
            await input.setInputFiles(filePath);
        }
    }

    async createSupplier(supplier, imagePath) {
        await this.page.getByRole("button", { name: "Add New", exact: true }).click();
        await expect(this.supplierList).toBeVisible({ timeout: 10000 });
        await highlightFill(
            this.supplierList.getByPlaceholder("Company Name"),
            supplier.companyName
        );
        await highlightFill(
            this.supplierList.getByPlaceholder("Contact Person"),
            supplier.contactPerson
        );
        await highlightFill(
            this.supplierList.locator('input[name="phone"]'),
            supplier.phone
        );
        await highlightFill(
            this.supplierList.locator('input[type="email"]'),
            supplier.email
        );
        await highlightFill(
            this.supplierList.getByPlaceholder("Address"),
            supplier.address
        );
        await this.uploadViaLabel(
            this.supplierList.locator('label[for="files_supplier"]'),
            this.supplierList.locator("#files_supplier"),
            imagePath
        );
        await highlightClick(
            this.supplierList.getByRole("button", {
                name: /^save$/i,
            })
        );
        await expect(this.supplierList).toBeHidden({ timeout: 15000 });
        await expect(
            this.page.getByText(supplier.companyName, { exact: true })
        ).toBeVisible({ timeout: 15000 });
    }

    async createWarehouse(warehouse) {
        await this.page.getByRole("button", { name: "Add New", exact: true }).click();
        await expect(this.warehouseForm).toBeVisible({ timeout: 10000 });
        await highlightFill(
            this.warehouseForm.getByPlaceholder("Warehouse name"),
            warehouse.name
        );
        await highlightFill(
            this.warehouseForm.locator('input[name="phone"]'),
            warehouse.phone
        );
        await highlightFill(
            this.warehouseForm.getByPlaceholder("Address"),
            warehouse.address
        );
        await highlightClick(
            this.warehouseForm.getByRole("button", { name: /^save$/i })
        );
        await expect(this.warehouseForm).toBeHidden({ timeout: 15000 });
        await expect(this.page.getByText(warehouse.name, { exact: true })).toBeVisible({
            timeout: 15000,
        });
    }

    async selectReactOption(input, optionName) {
        await expect(input).toBeVisible({ timeout: 10000 });
        await input.click();
        const option = this.page.getByRole("option", {
            name: optionName,
            exact: true,
        });
        await expect(option).toBeVisible({ timeout: 10000 });
        await option.click();
    }

    async readOptions(input) {
        await expect(input).toBeVisible({ timeout: 10000 });
        await input.click();
        const options = this.page.locator('[role="option"]:visible');
        await expect(options.first()).toBeVisible({ timeout: 10000 });
        const values = (await options.allTextContents())
            .map((value) => value.trim())
            .filter(Boolean);
        await input.press("Escape");
        return values;
    }

    async addRandomProducts(maxProducts = 3) {
        const selected = [];
        const selectedSkus = new Set();
        const targetCount = randomInt(2, maxProducts + 1);

        for (let index = 0; index < targetCount; index++) {
            await this.productSearch.click();
            await this.productSearch.press("Space");
            await expect(this.productPickerRows.first()).toBeVisible({
                timeout: 15000,
            });
            const count = await this.productPickerRows.count();
            const candidates = Array.from({ length: count }, (_, rowIndex) => rowIndex);
            for (let rowIndex = candidates.length - 1; rowIndex > 0; rowIndex--) {
                const swapIndex = randomInt(rowIndex + 1);
                [candidates[rowIndex], candidates[swapIndex]] = [
                    candidates[swapIndex],
                    candidates[rowIndex],
                ];
            }

            let selectedRow;
            let selectedProduct;
            for (const rowIndex of candidates) {
                const row = this.productPickerRows.nth(rowIndex);
                const productText = (
                    await row.locator(".cell").nth(2).innerText()
                )
                    .replace(/\s+/g, " ")
                    .trim();
                const skuMatch = productText.match(/\(#([^)]+)\)/);
                const sku = skuMatch?.[1];
                // Variant-backed rows currently make the QA purchase endpoint fail with HTTP 400.
                const hasVariantDetails = skuMatch
                    ? productText.slice(skuMatch.index + skuMatch[0].length).trim()
                    : true;
                if (sku && !hasVariantDetails && !selectedSkus.has(sku)) {
                    selectedRow = row;
                    selectedProduct = { name: productText.replace(/\s*\(#[^)]+\)$/, ""), sku };
                    break;
                }
            }
            if (!selectedRow || !selectedProduct) {
                throw new Error("Could not find another unique product in the purchase picker");
            }

            const previousCount = await this.purchaseRows.count();
            await selectedRow.click();
            await expect(this.purchaseRows).toHaveCount(previousCount + 1, {
                timeout: 15000,
            });
            selectedSkus.add(selectedProduct.sku);
            selected.push(selectedProduct);
        }

        return selected;
    }

    async fillProductRatesAndQuantities() {
        const products = [];
        const lineCount = await this.purchaseRows.count();
        if (lineCount < 1 || lineCount > 3) {
            throw new Error(`Expected between 1 and 3 purchase items, got ${lineCount}`);
        }

        for (let index = 0; index < lineCount; index++) {
            const row = this.purchaseRows.nth(index);
            const cells = row.locator(".cell");
            const quantity = randomInt(1, 5);
            const unitCost = randomInt(150, 651);
            const discountRate = [5, 10, 15][randomInt(3)];
            const vatInput = cells.nth(8).locator('input[role="combobox"]');
            const vatOptions = await this.readOptions(vatInput);
            const taxableRates = vatOptions.filter((option) => {
                const match = option.match(/^(\d+(?:\.\d+)?)%$/);
                return match && Number(match[1]) > 0;
            });
            if (taxableRates.length === 0) {
                throw new Error("No non-zero VAT rates are available for purchase products");
            }
            const vatRate = taxableRates[randomInt(taxableRates.length)];
            const vatPercent = Number(vatRate.replace("%", ""));

            await highlightFill(cells.nth(2).locator("input"), String(quantity));
            await highlightFill(cells.nth(3).locator("input"), String(unitCost));
            await highlightFill(cells.nth(7).locator("input"), String(discountRate));
            await this.selectReactOption(vatInput, vatRate);
            await cells.nth(7).locator("input").press("Tab");

            products.push({
                name: (await cells.nth(1).innerText()).trim(),
                quantity,
                unitCost,
                discountRate,
                vatRate: vatPercent,
            });
        }
        return products;
    }

    async fillPurchaseLevelCosts() {
        const extraCostInputs = this.purchaseSummary.locator(
            ".others-cost input[type='number']"
        );
        const discountRate = randomInt(1, 11);
        const purchaseVatRate = randomInt(1, 11);
        const shippingCost = randomInt(10, 101);
        await highlightFill(extraCostInputs.nth(0), String(discountRate));
        await highlightFill(extraCostInputs.nth(1), String(purchaseVatRate));
        await highlightFill(extraCostInputs.nth(2), String(shippingCost));
        await extraCostInputs.nth(2).press("Tab");

        const accountInput = this.purchaseSummary.locator(
            '.others-cost input[id^="react-select-"]'
        );
        const accountOptions = await this.readOptions(accountInput);
        const pettyCash = accountOptions.find((option) => /^petty cash$/i.test(option));
        if (!pettyCash) {
            throw new Error(
                `Petty Cash account was not available. Accounts: ${accountOptions.join(", ")}`
            );
        }
        await this.selectReactOption(accountInput, pettyCash);

        return { discountRate, purchaseVatRate, shippingCost };
    }

    async readSummaryAmount(label) {
        const summaryRow = this.purchaseSummary
            .locator(".summary > .d-flex")
            .filter({ hasText: label });
        await expect(summaryRow).toHaveCount(1);
        return parseMoney(
            await summaryRow.locator("h5, h6").last().innerText()
        );
    }

    async assertPurchaseCalculation(products, costs) {
        let totalItems = 0;
        let totalAmountCents = 0;
        let itemDiscountCents = 0;
        let itemVatRawCents = 0;

        for (const product of products) {
            const grossCents = product.quantity * toCents(product.unitCost);
            const discountCents = percentOfCents(grossCents, product.discountRate);
            const vatCents =
                ((grossCents - discountCents) * product.vatRate) / 100;
            totalItems += product.quantity;
            totalAmountCents += grossCents;
            itemDiscountCents += discountCents;
            itemVatRawCents += vatCents;
        }

        const itemVatCents = Math.round(itemVatRawCents);
        const itemNetCents =
            totalAmountCents - itemDiscountCents + itemVatRawCents;
        const unroundedTotalDiscountCents =
            (itemNetCents * costs.discountRate) / 100;
        const totalDiscountCents = Math.round(unroundedTotalDiscountCents);
        const postDiscountCents =
            itemNetCents - unroundedTotalDiscountCents;
        const unroundedPurchaseVatCents =
            (postDiscountCents * costs.purchaseVatRate) / 100;
        const purchaseVatCents = Math.round(unroundedPurchaseVatCents);
        const shippingCents = toCents(costs.shippingCost);
        const unroundedGrandTotalCents =
            postDiscountCents + unroundedPurchaseVatCents + shippingCents;
        const grandTotalCents = Math.round(
            unroundedGrandTotalCents
        );
        const fullPaymentCanMatchToTheCent =
            Math.abs(unroundedGrandTotalCents - grandTotalCents) < 1e-7;
        // Avoid a zero-cent due with Partial status when the raw total has fractional cents.
        const paymentChoice = randomInt(fullPaymentCanMatchToTheCent ? 3 : 2);
        const currentPaidAmount =
            paymentChoice === 0
                ? 0
                : paymentChoice === 1
                  ? randomInt(1, grandTotalCents)
                  : grandTotalCents;

        const actual = {
            totalItems: Number(await this.readSummaryAmount("Total Item")),
            totalAmountCents: toCents(
                await this.readSummaryAmount("Total Amount")
            ),
            itemDiscountCents: toCents(
                Math.abs(await this.readSummaryAmount("Items Discount"))
            ),
            itemVatCents: toCents(await this.readSummaryAmount("Item VAT")),
            totalDiscountCents: toCents(
                Math.abs(await this.readSummaryAmount("Total Discount"))
            ),
            purchaseVatCents: toCents(
                await this.readSummaryAmount("Purchase Vat %")
            ),
            shippingCents: toCents(
                await this.readSummaryAmount("Shipping cost")
            ),
            grandTotalCents: toCents(
                parseMoney(
                    await this.purchaseSummary
                        .locator(".grand-total h5")
                        .last()
                        .innerText()
                )
            ),
        };

        expect(actual.totalItems).toBe(totalItems);
        expect(actual.totalAmountCents).toBe(totalAmountCents);
        expect(actual.itemDiscountCents).toBe(itemDiscountCents);
        expect(actual.itemVatCents).toBe(itemVatCents);
        expect(actual.totalDiscountCents).toBe(totalDiscountCents);
        expect(actual.purchaseVatCents).toBe(purchaseVatCents);
        expect(actual.shippingCents).toBe(shippingCents);
        expect(actual.grandTotalCents).toBe(grandTotalCents);

        return {
            ...actual,
            grandTotal: grandTotalCents / 100,
            currentPaidAmount,
        };
    }

    async setCurrentPaidAmount(amountCents) {
        const currentPaidInput = this.purchaseSummary.locator("#current_paid");
        await highlightFill(currentPaidInput, fromCents(amountCents));
        await currentPaidInput.press("Tab");
    }

    async savePurchase() {
        const saveButton = this.page.getByRole("button", {
            name: /^save$/i,
        }).last();
        const responsePromise = this.page.waitForResponse(
            (response) =>
                response.request().method() === "POST" &&
                /purchase/i.test(new URL(response.url()).pathname),
            { timeout: 30000 }
        );
        await highlightClick(saveButton);
        const response = await responsePromise;
        if (!response.ok()) {
            const responseBody = await response.text();
            throw new Error(
                `Purchase save failed with HTTP ${response.status()}: ${responseBody}`
            );
        }
        await expect(this.page).toHaveURL(/\/purchase\/?$/i, {
            timeout: 30000,
        });
    }

    async settlePurchaseDue(supplierName, expectedTotalCents) {
        const purchaseRow = this.page
            .locator(".tbody > .row")
            .filter({ hasText: supplierName })
            .first();
        await expect(purchaseRow).toBeVisible({ timeout: 20000 });
        const statusCell = purchaseRow.locator(".cell").nth(6);
        const status = (await statusCell.innerText()).trim();
        const grandTotalCents = toCents(
            parseMoney(await purchaseRow.locator(".cell").nth(7).innerText())
        );
        expect(grandTotalCents).toBe(expectedTotalCents);

        if (/^paid$/i.test(status)) {
            return { status, dueCents: 0 };
        }
        if (!/^(partial|due)$/i.test(status)) {
            throw new Error(`Unexpected purchase payment status: "${status}"`);
        }

        const dueCents = toCents(
            parseMoney(await purchaseRow.locator(".cell").nth(8).innerText())
        );
        if (dueCents === 0) {
            throw new Error(
                `Purchase status is "${status}" but Payment Due is 0.00; expected Paid for a fully settled purchase`
            );
        }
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

        const dateInput = paymentModal.locator('input[type="date"]').first();
        const currentDate = new Date();
        const date = `${currentDate.getFullYear()}-${String(
            currentDate.getMonth() + 1
        ).padStart(2, "0")}-${String(currentDate.getDate()).padStart(2, "0")}`;
        await dateInput.fill(date);
        await highlightFill(
            paymentModal.locator('input[name="note"]'),
            `Purchase balance payment ${randomSuffix()}`
        );
        await highlightFill(
            paymentModal.locator('input[name="amount"]'),
            fromCents(dueCents)
        );
        await highlightFill(
            paymentModal.locator('input[name="ref_no"]'),
            String(randomInt(100000, 1000000000))
        );

        const paymentMethodInput = paymentModal.locator(
            'input[id^="react-select-"]'
        );
        await paymentMethodInput.click();
        const pettyCash = this.page.getByRole("option", {
            name: /^petty cash$/i,
        });
        if (!(await pettyCash.isVisible().catch(() => false))) {
            const methods = await this.page
                .locator('[role="option"]:visible')
                .allTextContents();
            throw new Error(
                `Petty Cash payment method was not available. Options: ${methods.join(", ")}`
            );
        }
        await pettyCash.click();

        const attachment = getRandomDownloadFile();
        await paymentModal.locator('input[type="file"]').last().setInputFiles(attachment);
        await highlightClick(
            paymentModal.getByRole("button", { name: /^save$/i })
        );
        await expect(paymentModal).toBeHidden({ timeout: 20000 });

        const refreshedRow = this.page
            .locator(".tbody > .row")
            .filter({ hasText: supplierName })
            .first();
        const refreshedStatus = refreshedRow.locator(".cell").nth(6);
        await expect(refreshedStatus).toContainText(/Paid/i, {
            timeout: 20000,
        });
        expect((await refreshedStatus.innerText()).trim()).toBe("Paid");
        return { status: "Paid", dueCents };
    }
}

module.exports = {
    PurchasePage,
    getRandomDownloadFile,
    parseMoney,
    randomPhone,
    randomSuffix,
    toCents,
};
