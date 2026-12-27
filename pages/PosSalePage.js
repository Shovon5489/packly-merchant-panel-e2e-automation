const { expect, chromium } = require("@playwright/test");
const { randomInt } = require("crypto");
const fs = require("fs");
const path = require("path");
const { env } = require("../config/env");

const RATE_OPTIONS = [2, 5, 10];

function shuffle(items) {
    const result = [...items];
    for (let index = result.length - 1; index > 0; index--) {
        const swapIndex = randomInt(index + 1);
        [result[index], result[swapIndex]] = [result[swapIndex], result[index]];
    }
    return result;
}

function uniqueProducts(products) {
    return [...new Map(products.map((product) => [product.sku, product])).values()];
}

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

class PosSalePage {
    constructor(page) {
        this.page = page;
        this.reactSelectInputs = page.locator('input[id^="react-select-"]:visible');
        this.productCards = page.locator("div.product");
        this.cartRows = page.locator(".tbody.pos-data > .row");
        this.cashDiscountInput = page.locator(
            ".pos-summary input[type='number']"
        );
        this.sellButton = page.getByRole("button", { name: /^sell$/i });
    }

    async selectOption(input, value) {
        await expect(input).toBeVisible({ timeout: 10000 });
        await input.click();
        const option = this.page.getByRole("option", {
            name: value,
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

    async readProductCards() {
        const cards = await this.productCards.evaluateAll((elements) =>
            elements.map((element) => {
                const values = [...element.querySelectorAll("figcaption p")].map(
                    (paragraph) => paragraph.innerText.trim()
                );
                return {
                    name: values[0] || "",
                    sku: (values[1] || "").replace(/^#/, ""),
                    price: values[2] || "",
                };
            })
        );
        return cards
            .filter((card) => card.name && card.sku && card.price)
            .map((card) => ({ ...card, price: parseMoney(card.price) }));
    }

    async addFiveRandomProducts() {
        await expect(this.page).toHaveURL(/\/pos\/?$/i);
        const categoryInput = this.reactSelectInputs.nth(0);
        const brandInput = this.reactSelectInputs.nth(1);
        const categories = shuffle(
            [...new Set(await this.readOptions(categoryInput))].filter(
                (category) => category.toLowerCase() !== "all"
            )
        );
        const selected = [];
        const selectedSkus = new Set();
        let pairCount = 0;

        for (const category of categories) {
            await this.selectOption(categoryInput, category);
            await this.page.waitForTimeout(500);

            const brandOptions = [...new Set(await this.readOptions(brandInput))];
            const allBrandOption = brandOptions.find(
                (brand) => brand.toLowerCase() === "all"
            );
            const specificBrands = shuffle(
                brandOptions.filter((brand) => brand.toLowerCase() !== "all")
            );

            // Check "All" brands first so empty categories are skipped immediately
            // instead of scanning every (category, brand) pair.
            if (allBrandOption) {
                await this.selectOption(brandInput, allBrandOption);
                await this.page.waitForTimeout(500);
                const availableInCategory = uniqueProducts(
                    await this.readProductCards()
                ).filter((product) => !selectedSkus.has(product.sku));
                if (availableInCategory.length === 0) continue;
            }

            const brandsToCheck = [
                ...specificBrands.slice(0, 3),
                ...(allBrandOption ? [allBrandOption] : []),
            ];

            for (const brand of brandsToCheck) {
                await this.selectOption(brandInput, brand);
                await this.page.waitForTimeout(600);
                const products = shuffle(
                    uniqueProducts(await this.readProductCards()).filter(
                        (product) => !selectedSkus.has(product.sku)
                    )
                ).slice(0, 5 - selected.length);
                if (products.length === 0) continue;

                pairCount++;
                for (const product of products) {
                    const card = this.productCards.filter({
                        hasText: product.sku,
                    }).first();
                    await expect(card).toBeVisible({ timeout: 10000 });
                    const previousCount = await this.cartRows.count();
                    await card.click();
                    await expect(this.cartRows).toHaveCount(previousCount + 1, {
                        timeout: 15000,
                    });

                    const row = this.cartRows.last();
                    const cells = row.locator(".cell");
                    const actualPrice = parseMoney(await cells.nth(2).innerText());
                    const quantityText = await cells.nth(1).innerText();
                    const quantity = Number(quantityText.match(/\d+/)?.[0]);
                    expect(actualPrice).toBeCloseTo(product.price, 2);
                    expect(quantity).toBe(1);
                    selectedSkus.add(product.sku);
                    selected.push({ ...product, quantity });
                }

                if (selected.length === 5) break;
            }

            if (selected.length === 5) break;
        }

        if (selected.length !== 5) {
            throw new Error(
                `Found only ${selected.length} unique products across category/brand filters; expected 5`
            );
        }

        await expect(this.cartRows).toHaveCount(5);
        return { products: selected, pairCount };
    }

    async readSummaryAmount(rowIndex) {
        const amount = this.page
            .locator(".pos-summary > .d-flex")
            .nth(rowIndex)
            .locator("h5, h6")
            .last();
        await expect(amount).toBeVisible({ timeout: 10000 });
        return parseMoney(await amount.innerText());
    }

    async applyRatesAndAssertCalculation() {
        const rates = [];
        let totalAmountCents = 0;
        let totalVatAmount = 0;
        let totalDiscountCents = 0;

        for (let index = 0; index < 5; index++) {
            const row = this.cartRows.nth(index);
            const cells = row.locator(".cell");
            const unitPriceCents = toCents(
                parseMoney(await cells.nth(2).innerText())
            );
            const quantity = Number(
                (await cells.nth(1).innerText()).match(/\d+/)?.[0]
            );
            const discountRate = RATE_OPTIONS[randomInt(RATE_OPTIONS.length)];
            const vatRate = RATE_OPTIONS[randomInt(RATE_OPTIONS.length)];
            const selects = row.locator('input[id^="react-select-"]');
            await expect(selects).toHaveCount(2, { timeout: 10000 });
            await this.selectOption(selects.nth(0), `${discountRate}%`);
            await this.selectOption(selects.nth(1), `${vatRate}%`);

            const grossCents = unitPriceCents * quantity;
            const discountCents = Math.round(
                (grossCents * discountRate) / 100
            );
            const vatAmount =
                ((grossCents - discountCents) / 100) * (vatRate / 100);
            totalAmountCents += grossCents;
            totalDiscountCents += discountCents;
            totalVatAmount += vatAmount;
            rates.push({ discountRate, vatRate });
        }

        const totalVatCents = toCents(Number(totalVatAmount.toFixed(2)));
        const beforeCashDiscountCents =
            totalAmountCents + totalVatCents - totalDiscountCents;
        const cashDiscount = randomInt(5, 101);
        const cashDiscountCents = cashDiscount * 100;
        if (cashDiscountCents >= beforeCashDiscountCents) {
            throw new Error("Generated cash discount exceeds the POS total");
        }
        await this.cashDiscountInput.fill(String(cashDiscount));
        await this.cashDiscountInput.press("Tab");
        await this.page.waitForTimeout(500);

        const expected = {
            totalAmountCents,
            totalVatCents,
            totalDiscountCents,
            grandTotalCents:
                totalAmountCents +
                totalVatCents -
                totalDiscountCents -
                cashDiscountCents,
        };
        const actual = {
            totalAmountCents: toCents(await this.readSummaryAmount(1)),
            totalVatCents: toCents(await this.readSummaryAmount(2)),
            totalDiscountCents: toCents(await this.readSummaryAmount(3)),
            grandTotalCents: toCents(
                parseMoney(
                    await this.page.locator(".grand-total h5").last().innerText()
                )
            ),
        };

        expect(actual.totalAmountCents).toBe(expected.totalAmountCents);
        expect(actual.totalVatCents).toBe(expected.totalVatCents);
        expect(actual.totalDiscountCents).toBe(expected.totalDiscountCents);
        expect(actual.grandTotalCents).toBe(expected.grandTotalCents);

        return {
            cashDiscount,
            rates,
            expectedGrandTotal: expected.grandTotalCents / 100,
            actualGrandTotal: actual.grandTotalCents / 100,
        };
    }

    async selectRandomCustomer() {
        const customerInput = this.reactSelectInputs.nth(2);
        await expect(customerInput).toBeVisible({ timeout: 10000 });
        await customerInput.click();
        const options = this.page.locator('[role="option"]:visible');
        await expect(options.first()).toBeVisible({ timeout: 10000 });
        const count = await options.count();
        const index = randomInt(count);
        const option = options.nth(index);
        const customer = (await option.innerText()).trim();
        await option.click();
        return customer;
    }

    async sellAndSavePdf(downloadDirectory) {
        fs.mkdirSync(downloadDirectory, { recursive: true });
        this.page.once("dialog", (dialog) => dialog.accept());
        await this.sellButton.click({ noWaitAfter: true });
        await this.page.waitForTimeout(1500);
        await this.page.goto("/sale", { waitUntil: "domcontentloaded" });

        const latestSale = this.page.locator(".tbody > .row").first();
        await expect(latestSale).toBeVisible({ timeout: 30000 });
        await latestSale.locator("a.dropdown-toggle").click();
        const saleDetailsLink = latestSale.getByRole("link", {
            name: "Sale Details",
            exact: true,
        });
        await expect(saleDetailsLink).toBeVisible();
        await saleDetailsLink.click();
        await expect(this.page).toHaveURL(/\/sale\/details\/\d+$/i, {
            timeout: 15000,
        });

        const heading = this.page.getByRole("heading", {
            name: /^Sale Details/,
        });
        await expect(heading).toBeVisible();
        const invoiceNumber = (await heading.innerText()).match(/\(([^)]+)\)/)?.[1];
        if (!invoiceNumber) {
            throw new Error("Could not read the invoice number from Sale Details");
        }

        const storageState = await this.page.context().storageState();
        const printBrowser = await chromium.launch({ headless: true });
        let filePath;
        try {
            const printContext = await printBrowser.newContext({
                storageState,
                httpCredentials: env.httpCredentials,
            });
            const printPage = await printContext.newPage();
            await printPage.goto(this.page.url(), {
                waitUntil: "domcontentloaded",
            });
            const printButton = printPage.getByRole("button", {
                name: "Print Invoice",
                exact: true,
            });
            await expect(printButton).toBeVisible();
            await printButton.click({ noWaitAfter: true });
            await printPage.emulateMedia({ media: "print" });

            filePath = path.join(
                downloadDirectory,
                `POS_Invoice_${invoiceNumber}-${Date.now()}.pdf`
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
}

module.exports = { PosSalePage };
