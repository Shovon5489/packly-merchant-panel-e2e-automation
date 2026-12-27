const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { checkHealth, clearOtp, getOtp } = require("../../utils/otpHelper");
const {
    generateRandomAddress,
    generateRandomEmail,
    generateRandomFullName,
    generateRandomPassword,
    generateRandomShopName,
    generateRandomWebsiteUrl,
    saveMerchantCredentials,
} = require("../../utils/passwordGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 1: Codebase", () => {
    test("registers a new merchant via MacroDroid OTP and onboarding forms", async ({
        page,
        signUpPage,
    }) => {
        test.setTimeout(180 * 1000);
        const caseName = "Test Case 1: Codebase";
        initWatch(0, caseName);

        const { registeredPhone: phone } = TEST_DATA.getAuthData();

        try {
            // Clear any stale OTP before triggering a new SMS (if OTP server is running)
            await checkHealth()
                .then(() => clearOtp())
                .catch(() => {});

            await step(page, "Open Merchant Panel and click Create a new account", async () => {
                await signUpPage.open();
                await signUpPage.clickCreateNewAccount();
            });

            let outcome;
            await step(page, `Enter phone number (${phone}) and click Continue`, async () => {
                await signUpPage.enterPhoneNumber(phone);
                await signUpPage.clickContinue();
                outcome = await signUpPage.waitForSignupContinueOutcome();
            });

            if (outcome === "already_registered") {
                await step(page, "Phone already registered — assert message", async () => {
                    await signUpPage.expectAlreadyRegisteredMessage(
                        TEST_DATA.messages.alreadyRegisteredPhone
                    );
                });
                return;
            }

            const randomPassword = generateRandomPassword(12);
            const randomFullName = generateRandomFullName();
            const randomEmail = generateRandomEmail();
            const randomShopName = generateRandomShopName();
            const randomWebsiteUrl = generateRandomWebsiteUrl();
            const randomAddress = generateRandomAddress();

            await step(page, "Verify MacroDroid OTP server health", async () => {
                await checkHealth();
            });

            let otp;
            await step(page, "Wait for SMS OTP from MacroDroid server", async () => {
                otp = await getOtp({ timeoutMs: 120000, intervalMs: 2000 });
            });

            await step(page, "Enter OTP and verify", async () => {
                await signUpPage.verifyWithOtp(otp);
            });

            await step(page, "Set random Create Password & Confirm Password and Submit", async () => {
                await signUpPage.setPasswordAndSubmit(randomPassword);
                saveMerchantCredentials({ phone, password: randomPassword });
            });

            await step(page, `Enter random full name (${randomFullName}) & email (${randomEmail}) and click Next`, async () => {
                await signUpPage.fillProfileAndClickNext(
                    randomFullName,
                    randomEmail
                );
                saveMerchantCredentials({
                    phone,
                    password: randomPassword,
                    fullName: randomFullName,
                    email: randomEmail,
                });
            });

            await step(page, `Enter shop (${randomShopName}), link, & address and click Submit`, async () => {
                await signUpPage.fillBusinessDetailsAndSubmit(
                    randomShopName,
                    randomWebsiteUrl,
                    randomAddress
                );
                saveMerchantCredentials({
                    phone,
                    password: randomPassword,
                    fullName: randomFullName,
                    email: randomEmail,
                    shopName: randomShopName,
                    websiteUrl: randomWebsiteUrl,
                    address: randomAddress,
                });
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
