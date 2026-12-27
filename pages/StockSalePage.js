const { expect, chromium } = require("@playwright/test");
const { randomInt } = require("crypto");
const fs = require("fs");
const path = require("path");
const { env } = require("../config/env");
const { BasePage } = require("./BasePage");
const { highlightClick, highlightFill } = require("../utils/watch");

const RATE_OPTIONS = [2, 5, 10];

function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
        const swapIndex = randomInt(index + 1);
        [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
}

function parseNumber(value) {
    const parsed = Number(String(value).replace(/[^\d.-]/g, ""));
    if (!Number.isFinite(parsed)) {
        throw new Error(`Could not parse numeric value: "${value}"`);
    }
    return parsed;
}

function formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

class StockSalePage extends BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        super(page);

        // Sidebar locators
        this.sidebar = page.getByRole("region", { name: "scrollable content" });
        this.stockMenu = this.sidebar.getByText(/^Stock$/i).first();
        this.stockReportLink = page.locator('a[href="/stock"]:visible').first();
        this.salesMenu = this.sidebar.getByText(/^Sales$/i).first();
        this.addSalesLink = page.locator('a[href="/sale/add"]:visible').first();

        // Stock Report locators
        this.stockRows = page.locator(".table .tbody > .row");
        this.stockSearchInput = page.locator('input[name="search"]:visible').first();
        this.paginationLinks = page.locator("ul.pagination li.page-item:not(.disabled) a.page-link");

        // Add Sale locators
        this.customerSelectInput = page.locator('input[id^="react-select-"]:visible').first();
        this.dateInputs = page.locator('input[type="date"]:visible');
        this.fileLabel = page.locator('label[for="files"]');
        this.fileInput = page.locator("#files");
        this.productSearchInput = page.getByPlaceholder("Enter Product Name or SKU");
        this.productPickerRows = page
            .locator(".tbody > .row")
            .filter({ hasText: /Stock Summary\s*:/i });
        this.saleTable = page
            .locator(".table")
            .filter({ hasText: "Product Name" })
            .filter({ hasText: "QTY" });
        this.saleRows = this.saleTable
            .locator(".tbody > .row")
            .filter({ hasNotText: /No data found/i });
        this.saleSummary = page.locator(".sale-summary");
        this.addSaleButton = page.locator('button[type="submit"]').filter({ hasText: /^Add$/i });
    }

    /**
     * Navigate to Stock -> Stock report from the left sidebar.
     */
    async goToStockReport() {
        await expect(this.stockMenu).toBeVisible({ timeout: 15000 });
        if (!(await this.stockReportLink.isVisible())) {
            await highlightClick(this.stockMenu);
        }
        await expect(this.stockReportLink).toBeVisible({ timeout: 10000 });
        await highlightClick(this.stockReportLink);
        await expect(this.page).toHaveURL(/\/stock\/?$/i, { timeout: 15000 });
        await expect(this.stockRows.first()).toBeVisible({ timeout: 15000 });
    }

    /**
     * Read all product rows on the currently visible Stock Report page.
     * @returns {Promise<Array<{name: string, sku: string, stockQuantity: number}>>}
     */
    async readCurrentStockPageRows() {
        await expect(this.stockRows.first()).toBeVisible({ timeout: 15000 });
        const rows = await this.stockRows.evaluateAll((elements) =>
            elements
                .map((row) => {
                    const cells = [...row.querySelectorAll(".cell")];
                    if (cells.length < 5) return null;
                    const name = (cells[2]?.innerText || "").trim();
                    const sku = (cells[3]?.innerText || "").trim();
                    const qtyText = (cells[7]?.innerText || cells[4]?.innerText || "").trim();
                    return { name, sku, qtyText };
                })
                .filter(Boolean)
        );

        return rows
            .filter((item) => item.name && item.sku && item.qtyText !== "")
            .map((item) => ({
                name: item.name,
                sku: item.sku,
                stockQuantity: parseNumber(item.qtyText),
            }));
    }

    /**
     * Pick a random page in Stock Report and read 3 distinct products with stockQuantity >= 1.
     * @param {number} count
     */
    async pickRandomProductsFromStockReport(count = 3) {
        const pageNumbers = await this.paginationLinks.evaluateAll((links) =>
            links
                .map((link) => link.innerText.trim())
                .filter((text) => /^\d+$/.test(text))
        );

        const candidatePages = pageNumbers.length > 0 ? shuffle(pageNumbers) : ["1"];
        const collected = new Map();

        for (const pageNum of candidatePages) {
            if (pageNumbers.length > 0) {
                const pageLink = this.paginationLinks.filter({ hasText: new RegExp(`^${pageNum}$`) }).first();
                if (await pageLink.isVisible()) {
                    await highlightClick(pageLink);
                    await this.page.waitForTimeout(1500);
                }
            }

            const rows = shuffle(await this.readCurrentStockPageRows());
            for (const product of rows) {
                if (product.stockQuantity >= 1 && !collected.has(product.sku)) {
                    collected.set(product.sku, product);
                    if (collected.size === count) {
                        return [...collected.values()];
                    }
                }
            }
        }

        throw new Error(
            `Could not find ${count} products with stockQuantity >= 1 in Stock Report (found ${collected.size})`
        );
    }

    /**
     * Navigate to Sales -> Add Sales (/sale/add) from the left sidebar.
     */
    async goToAddSale() {
        await expect(this.salesMenu).toBeVisible({ timeout: 15000 });
        if (!(await this.addSalesLink.isVisible())) {
            await highlightClick(this.salesMenu);
        }
        if (await this.addSalesLink.isVisible()) {
            await highlightClick(this.addSalesLink);
        } else {
            const salesListLink = this.page.locator('a[href="/sale"]:visible').first();
            await expect(salesListLink).toBeVisible({ timeout: 10000 });
            await highlightClick(salesListLink);
            const addSaleBtn = this.page.locator('a[href="/sale/add"]:visible').first();
            await expect(addSaleBtn).toBeVisible({ timeout: 10000 });
            await highlightClick(addSaleBtn);
        }
        await expect(this.page).toHaveURL(/\/sale\/add\/?$/i, { timeout: 15000 });
        await this.page.waitForTimeout(1500);
    }

    /**
     * Select an option from a react-select input.
     */
    async selectReactOption(input, value) {
        await expect(input).toBeVisible({ timeout: 10000 });
        await input.click();
        const option = this.page.getByRole("option", { name: value, exact: true }).first();
        await expect(option).toBeVisible({ timeout: 10000 });
        await option.click();
    }

    /**
     * Select a random customer in the Customer* react-select field.
     */
    async selectRandomCustomer() {
        await expect(this.customerSelectInput).toBeVisible({ timeout: 10000 });
        await highlightClick(this.customerSelectInput);
        const options = this.page.locator('[role="option"]:visible');
        await expect(options.first()).toBeVisible({ timeout: 10000 });
        const count = await options.count();
        const chosen = options.nth(randomInt(count));
        const customerName = (await chosen.innerText()).trim();
        await chosen.click();
        return customerName;
    }

    /**
     * Fill random Sale Date and Due Date (Due Date >= Sale Date).
     */
    async selectRandomSaleAndDueDates() {
        await expect(this.dateInputs).toHaveCount(2, { timeout: 10000 });
        const today = new Date();
        const saleOffsetDays = randomInt(0, 5);
        const saleDateObj = new Date(today);
        saleDateObj.setDate(today.getDate() - saleOffsetDays);

        const dueOffsetDays = randomInt(0, 15);
        const dueDateObj = new Date(saleDateObj);
        dueDateObj.setDate(saleDateObj.getDate() + dueOffsetDays);

        const saleDate = formatDate(saleDateObj);
        const dueDate = formatDate(dueDateObj);

        await highlightFill(this.dateInputs.nth(0), saleDate);
        await highlightFill(this.dateInputs.nth(1), dueDate);
        return { saleDate, dueDate };
    }

    /**
     * Click Choose file and upload an image from the PC.
     */
    async uploadAttachment(imagePath) {
        await expect(this.fileLabel).toBeVisible({ timeout: 10000 });
        const [fileChooser] = await Promise.all([
            this.page.waitForEvent("filechooser", { timeout: 1500 }).catch(() => null),
            highlightClick(this.fileLabel, 0),
        ]);
        if (fileChooser) {
            await fileChooser.setFiles(imagePath);
        } else {
            await this.fileInput.setInputFiles(imagePath);
        }
    }

    /**
     * Search each product by SKU one by one and select it from the picker.
     * @param {Array<{name: string, sku: string, stockQuantity: number}>} products
     */
    async searchAndSelectProductsBySku(products) {
        for (const product of products) {
            await expect(this.productSearchInput).toBeVisible({ timeout: 10000 });
            await highlightFill(this.productSearchInput, product.sku);
            await this.page.waitForTimeout(1000);

            const matchingPickerRow = this.productPickerRows
                .filter({ hasText: product.sku })
                .first();
            await expect(matchingPickerRow).toBeVisible({ timeout: 15000 });

            const previousCount = await this.saleRows.count();
            await highlightClick(matchingPickerRow);
            await expect(this.saleRows).toHaveCount(previousCount + 1, { timeout: 15000 });
        }
    }

    /**
     * Fill quantity (<= 10 and <= stockQuantity), discount, VAT for each row,
     * plus sale-level summary fields. Returns products enriched with soldQuantity.
     * @param {Array<{name: string, sku: string, stockQuantity: number}>} products
     */
    async fillSaleFields(products) {
        const rowCount = await this.saleRows.count();
        expect(rowCount).toBe(products.length);

        const enriched = [];
        for (let i = 0; i < rowCount; i++) {
            const product = products[i];
            const row = this.saleRows.nth(i);
            const cells = row.locator(".cell");

            const maxSellable = Math.min(10, product.stockQuantity);
            const soldQuantity = randomInt(1, maxSellable + 1);

            const qtyInput = cells.nth(2).locator("input").first();
            await expect(qtyInput).toBeVisible({ timeout: 10000 });
            await highlightFill(qtyInput, String(soldQuantity));

            const discountRate = RATE_OPTIONS[randomInt(RATE_OPTIONS.length)];
            const discountInput = cells.nth(4).locator("input").first();
            await expect(discountInput).toBeVisible({ timeout: 10000 });
            await highlightFill(discountInput, String(discountRate));

            const vatInput = cells.nth(5).locator('input[id^="react-select-"]').first();
            await expect(vatInput).toBeVisible({ timeout: 10000 });
            await vatInput.click();
            const vatOptions = this.page.locator('[role="option"]:visible');
            await expect(vatOptions.first()).toBeVisible({ timeout: 10000 });
            const vatCount = await vatOptions.count();
            const chosenVat = vatOptions.nth(randomInt(vatCount));
            await chosenVat.click();

            enriched.push({
                ...product,
                soldQuantity,
                discountRate,
            });
        }

        await expect(this.saleSummary).toBeVisible({ timeout: 10000 });
        const summaryTextInputs = this.saleSummary.locator(
            'input[type="text"]:not([id^="react-select-"])'
        );
        // Order in .sale-summary: [0]=Discount, [1]=Sale VAT, [2]=Shipping, [3]=Adjustment, [4]=Current Paid Amount
        await highlightFill(summaryTextInputs.nth(0), String(randomInt(1, 6)));
        await highlightFill(summaryTextInputs.nth(1), String(randomInt(1, 6)));
        await highlightFill(summaryTextInputs.nth(2), String(randomInt(10, 51)));
        await highlightFill(summaryTextInputs.nth(3), String(randomInt(1, 10)));

        const paymentSelect = this.saleSummary.locator('input[id^="react-select-"]').first();
        await expect(paymentSelect).toBeVisible({ timeout: 10000 });
        await paymentSelect.click();
        const paymentOptions = this.page.locator('[role="option"]:visible');
        await expect(paymentOptions.first()).toBeVisible({ timeout: 10000 });
        const payCount = await paymentOptions.count();
        await paymentOptions.nth(randomInt(payCount)).click();

        const grandTotalLine = await this.saleSummary
            .locator(".summary")
            .innerText();
        const grandTotalMatch = grandTotalLine.match(/Grand Total\s*([\d,.]+)/i);
        const grandTotal = grandTotalMatch ? parseNumber(grandTotalMatch[1]) : 100;
        const paidAmount = Math.max(1, Math.floor(grandTotal));
        await highlightFill(summaryTextInputs.nth(4), String(paidAmount));

        return enriched;
    }

    /**
     * Click the bottom-right Add button, open Sale Details, and save the invoice PDF to Downloads.
     */
    async submitSaleAndSavePdf(downloadDirectory) {
        fs.mkdirSync(downloadDirectory, { recursive: true });
        this.page.once("dialog", (dialog) => dialog.accept());
        await this.page.evaluate(() => {
            window.print = () => {};
        });
        await expect(this.addSaleButton).toBeVisible({ timeout: 10000 });
        await this.addSaleButton.scrollIntoViewIfNeeded();
        await this.addSaleButton.click({ noWaitAfter: true });
        await this.page.waitForTimeout(3000);
        console.log("URL after clicking Add:", this.page.url());

        if (!/\/sale\/details\/\d+$/i.test(this.page.url())) {
            if (!/\/sale\/?$/i.test(this.page.url())) {
                await this.page.goto("/sale", { waitUntil: "domcontentloaded" });
            }
            const latestSale = this.page.locator(".tbody > .row").first();
            await expect(latestSale).toBeVisible({ timeout: 30000 });
            await latestSale.locator("a.dropdown-toggle").click();
            const saleDetailsLink = latestSale.getByRole("link", {
                name: "Sale Details",
                exact: true,
            });
            await expect(saleDetailsLink).toBeVisible({ timeout: 10000 });
            await highlightClick(saleDetailsLink);
            await expect(this.page).toHaveURL(/\/sale\/details\/\d+$/i, {
                timeout: 15000,
            });
        }

        const heading = this.page.getByRole("heading", { name: /^Sale Details/ });
        await expect(heading).toBeVisible({ timeout: 15000 });
        const invoiceNumber = (await heading.innerText()).match(/\(([^)]+)\)/)?.[1] || "Sale";

        const storageState = await this.page.context().storageState();
        const printBrowser = await chromium.launch({ headless: true });
        let filePath;
        try {
            const printContext = await printBrowser.newContext({
                storageState,
                httpCredentials: env.httpCredentials,
            });
            const printPage = await printContext.newPage();
            await printPage.goto(this.page.url(), { waitUntil: "domcontentloaded" });

            const printButton = printPage.getByRole("button", {
                name: "Print Invoice",
                exact: true,
            });
            await expect(printButton).toBeVisible({ timeout: 15000 });
            await printButton.click({ noWaitAfter: true });
            await printPage.emulateMedia({ media: "print" });

            filePath = path.join(
                downloadDirectory,
                `Sale_Invoice_${invoiceNumber}-${Date.now()}.pdf`
            );
            const pdf = await printPage.pdf({
                path: filePath,
                format: "A4",
                printBackground: true,
            });
            if (!pdf.subarray(0, 5).equals(Buffer.from("%PDF-"))) {
                throw new Error(`Invoice PDF is invalid: ${filePath}`);
            }
        } finally {
            await printBrowser.close();
        }

        const stats = fs.statSync(filePath);
        if (stats.size === 0) {
            throw new Error(`Saved invoice PDF is empty: ${filePath}`);
        }
        return filePath;
    }

    /**
     * Search each product by SKU in Stock Report and verify:
     * currentStock === initialStock - soldQuantity.
     * @param {Array<{name: string, sku: string, stockQuantity: number, soldQuantity: number}>} soldProducts
     */
    async verifyUpdatedStockInReport(soldProducts) {
        const results = [];
        for (const product of soldProducts) {
            await expect(this.stockSearchInput).toBeVisible({ timeout: 10000 });
            await highlightFill(this.stockSearchInput, product.sku);
            await this.page.waitForTimeout(1500);

            const matchingRow = this.stockRows.filter({ hasText: product.sku }).first();
            await expect(matchingRow).toBeVisible({ timeout: 15000 });
            const closingStockText = await matchingRow.locator(".cell").nth(7).innerText();
            const actualStock = parseNumber(closingStockText);
            const expectedStock = product.stockQuantity - product.soldQuantity;
            const status = actualStock === expectedStock ? "PASS" : "FAIL";

            console.log(
                `[${status}] ${product.name} (${product.sku}): initial=${product.stockQuantity}, sold=${product.soldQuantity}, expected=${expectedStock}, actual=${actualStock}`
            );

            results.push({
                ...product,
                expectedStock,
                actualStock,
                status,
            });
        }

        const failures = results.filter((item) => item.status === "FAIL");
        expect(
            failures,
            failures
                .map(
                    (f) =>
                        `Stock mismatch for ${f.name} (${f.sku}): expected ${f.expectedStock}, got ${f.actualStock}`
                )
                .join("; ")
        ).toHaveLength(0);

        return results;
    }
}

module.exports = { StockSalePage };
