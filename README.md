# Packly Merchant Panel E2E Full Flow Automation

End-to-end QA automation suite for **Packly Merchant Panel** (`https://qa-merchant.packlybd.com/`) built with **Playwright (`@playwright/test`)**, **Node.js**, **Page Object Model (POM)**, a local **Express MacroDroid SMS OTP Server**, and **Playwright HTML / Allure** reporting.

---

## Table of Contents

- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Installation & Environment Setup](#installation--environment-setup)
- [MacroDroid SMS OTP Server Setup](#macrodroid-sms-otp-server-setup)
- [Test Cases Covered](#test-cases-covered)
- [Running Tests](#running-tests)
- [Reports & Artifacts](#reports--artifacts)
- [Key Features & Design Notes](#key-features--design-notes)

---

## Tech Stack

- **Test Runner:** `@playwright/test` (`Chromium`)
- **Runtime:** Node.js (CommonJS)
- **Architecture:** Page Object Model (POM) + Custom Playwright Fixtures
- **OTP Receiver:** Express 5 (`server.js`) receiving SMS webhooks from MacroDroid
- **Configuration:** `dotenv` (`.env`)
- **Reporting:** Playwright HTML Report, Allure-compatible results, and console step-by-step summary tables (`utils/watch.js`)

---

## Project Structure

```text
├── config/
│   └── env.js                                  # Centralized .env configuration loader
├── data/
│   ├── testData.js                             # Auth credentials & message assertions
│   └── test-data.json                          # Persisted merchant credentials & product data
├── fixtures/
│   └── pageFixtures.js                         # Playwright fixtures injecting Page Objects
├── pages/
│   ├── BasePage.js                             # Shared navigation & CAPTCHA guard
│   ├── LoginPage.js                            # Merchant login
│   ├── SignUpPage.js                           # Sign up, OTP verification & onboarding
│   ├── ForgotPasswordPage.js                   # Forgot password & OTP reset
│   ├── DashboardPage.js                        # Sidebar navigation & profile logout
│   ├── ProfilePage.js                          # Merchant profile & image update
│   ├── AddProductPage.js                       # Single & variant product creation
│   ├── ProductListPage.js                      # Product list assertions
│   ├── CatalogSetupPage.js                     # Random unit & attribute creation
│   ├── ManageVariationPage.js                  # Product variation configuration
│   ├── PosSalePage.js                          # POS sale calculations & invoice PDF
│   ├── PurchasePage.js                         # Supplier, warehouse, purchase & payment settlement
│   ├── StockSalePage.js                        # Stock Report + Add Sale + stock deduction check
│   └── SupplierPurchasePage.js                 # Supplier purchase + due settlement + details check
├── tests/
│   ├── auth/
│   │   ├── 01-signup.spec.js                   # TC 1: Merchant Sign Up (MacroDroid OTP)
│   │   ├── 02-login.spec.js                    # TC 2: Merchant Login
│   │   ├── 03-forgot-password.spec.js          # TC 3: Logout & Forgot Password (MacroDroid OTP)
│   │   └── 04-profile.spec.js                  # TC 4: Profile Update & Contact Restrictions
│   ├── products/
│   │   ├── 04-add-single-product.spec.js       # TC 5: Add Single Product
│   │   ├── 05-verify-product-list.spec.js      # TC 6: Verify Added Product in List
│   │   ├── 06-add-variant-product.spec.js      # TC 7: Add Variant Product & Variations
│   │   └── 07-create-unit-attribute-variant.spec.js # TC 8: Create Unit, Attribute & Variant
│   ├── pos/
│   │   └── 09-pos-sale-calculation.spec.js     # TC 9: POS Sale Calculation & Invoice PDF
│   ├── purchase/
│   │   ├── 10-purchase-calculation-and-payment.spec.js # TC 10: Purchase Calculation & Cash Reconciliation
│   │   └── 12-supplier-purchase-due-settlement.spec.js # TC 12: Supplier Purchase & Due Settlement
│   └── stock/
│       └── 11-stock-sale-verification.spec.js  # TC 11: Stock Report & Add Sale Stock Verification
├── utils/
│   ├── allureReporter.js                       # Allure JSON result writer
│   ├── otpHelper.js                            # MacroDroid OTP server client
│   ├── passwordGenerator.js                    # Random auth/business data generators
│   ├── productDataGenerator.js                 # Random product data & PC image picker
│   └── watch.js                                # Red-border highlight & step summary table
├── server.js                                   # Local Express OTP receiver for MacroDroid
├── playwright.config.js                        # Playwright configuration (1 worker, sequential)
├── .env.example                                # Environment variable template
└── package.json
```

---

## Prerequisites

- **Node.js** (v18+ recommended)
- **npm**
- **Android phone with MacroDroid** (only required for OTP-based tests: `01-signup` and `03-forgot-password`) on the same Wi-Fi/LAN as your PC

---

## Installation & Environment Setup

1. **Clone the repository:**
   ```powershell
   git clone https://github.com/Shovon5489/packly-merchant-panel-e2e-automation.git
   cd packly-merchant-panel-e2e-automation
   ```

2. **Install dependencies and Playwright Chromium:**
   ```powershell
   npm install
   npx playwright install chromium
   ```

3. **Create `.env` from `.env.example`:**
   ```powershell
   Copy-Item .env.example .env
   ```
   Update the values in `.env`:
   - `BASE_URL=https://qa-merchant.packlybd.com/`
   - `HEADLESS=false` (set `true` for headless execution)
   - `SLOW_MO=400`
   - `TEST_REGISTERED_PHONE=<merchant_phone>`
   - `TEST_PASSWORD=<optional_override_password>` (leave empty to use the latest password saved in `data/test-data.json`)
   - `PORT=3000`
   - `OTP_SERVER_URL=http://127.0.0.1:3000`
   - `API_KEY=<same_api_key_as_macrodroid_header>`
   - `ALLOWED_SMS_SENDER=Packly`

---

## MacroDroid SMS OTP Server Setup

Required for **Test Case 1 (Sign Up)** and **Test Case 3 (Forgot Password)**.

1. Start the local OTP server:
   ```powershell
   npm run server
   ```
   The server automatically detects and prints your current LAN IPv4 MacroDroid URLs, for example:
   ```text
   OTP API running on port 3000
   MacroDroid URL (Ethernet): http://<PC_LAN_IP>:3000/sms
   ```

2. In **MacroDroid** on your Android device (connected to the same Wi-Fi/LAN):
   - **URL:** `http://<PC_LAN_IP>:3000/sms`
   - **Method:** `POST`
   - **Content Type:** `application/json`
   - **Header:** `x-api-key` = same value as `API_KEY` in `.env`
   - **Body:**
     ```json
     {
       "sender": "[sms_number]",
       "message": "[sms_message]"
     }
     ```
   - Do **not** use Basic Authorization; authentication uses the `x-api-key` header.

3. Verify phone-to-PC connectivity by opening `http://<PC_LAN_IP>:3000/health` in your phone's browser (`ok` should appear). Note that if your router uses DHCP, your PC's LAN IP may change after reboots—check the URL printed by `npm run server`.

> **Note:** When `OTP_SERVER_URL` points to `127.0.0.1` or `localhost`, `playwright.config.js` automatically starts `server.js` during `npm test`.

---

## Test Cases Covered

| # | Spec File | Description |
|---|-----------|-------------|
| 1 | `tests/auth/01-signup.spec.js` | New merchant Sign Up via MacroDroid OTP & onboarding |
| 2 | `tests/auth/02-login.spec.js` | Merchant Login (including already-registered redirect flow) |
| 3 | `tests/auth/03-forgot-password.spec.js` | Logout, Forgot Password via MacroDroid OTP & credential persistence |
| 4 | `tests/auth/04-profile.spec.js` | Update merchant profile picture & name, verify email/phone notices |
| 5 | `tests/products/04-add-single-product.spec.js` | Add a Single product with random data & PC images |
| 6 | `tests/products/05-verify-product-list.spec.js` | Verify newly added product name & stock summary in Product List |
| 7 | `tests/products/06-add-variant-product.spec.js` | Create a Variant product, configure random variations & update |
| 8 | `tests/products/07-create-unit-attribute-variant.spec.js` | Create random Unit & Attribute, then use them in a Variant product |
| 9 | `tests/pos/09-pos-sale-calculation.spec.js` | POS Sale with 5 random products, discount/VAT math & invoice PDF download |
| 10 | `tests/purchase/10-purchase-calculation-and-payment.spec.js` | Create Supplier & Warehouse, Purchase calculation, due settlement & Cash in Hand reconciliation |
| 11 | `tests/stock/11-stock-sale-verification.spec.js` | Read 3 random SKUs from Stock Report, create Add Sale (`qty <= 10`), save PDF & verify deducted Closing Stock |
| 12 | `tests/purchase/12-supplier-purchase-due-settlement.spec.js` | Create Supplier (`0` totals check), purchase random SKU with random payment mode (`Due`/`Partial`/`Paid`), verify Supplier Details, settle due via Petty Cash & re-verify (`Total Due = 0`) |

---

## Running Tests

### Run Full Suite
```powershell
npm test                  # Uses HEADLESS setting from .env
npm run test:headed       # Always opens visible browser
npm run test:ui           # Opens Playwright Test UI
```

### Run Individual Test Cases
```powershell
npm run test:signup:headed
npm run test:login:headed
npm run test:forgot-password:headed
npm run test:profile:headed
npm run test:add-product:headed
npm run test:verify-product:headed
npm run test:add-variant:headed
npm run test:create-unit-attribute-variant:headed
npm run test:pos-sale:headed
npm run test:purchase:headed
npm run test:stock-sale:headed
npm run test:supplier-purchase:headed
```
*(Omit `:headed` on any script above to use the `.env` `HEADLESS` value.)*

---

## Reports & Artifacts

- **View Playwright HTML Report:**
  ```powershell
  npm run report
  ```
- **Console Step Table:** Every test prints a live step-by-step PASS/FAIL timing table via `utils/watch.js`.
- **Invoices:** POS and Add Sale tests save generated PDF invoices directly to your PC's `Downloads` folder.

---

## Key Features & Design Notes

- **Sequential Execution:** Configured with `workers: 1` and `fullyParallel: false` in `playwright.config.js` so stateful flows (credentials, stock, cash balance) execute cleanly in order.
- **Credential Persistence:** Sign Up and Forgot Password tests automatically persist the latest phone and password to `data/test-data.json`.
- **PC File Uploads:** Product, supplier, purchase, and payment attachments are picked dynamically from your PC's `Pictures` folder via `utils/productDataGenerator.js` (with a tiny fallback PNG if none exist).
- **CAPTCHA Guard:** `BasePage.assertNoCaptcha()` checks for CAPTCHA/anti-bot frames on navigation.
