const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { checkHealth, clearOtp, getOtp } = require("../../utils/otpHelper");
const {
    generateRandomPassword,
    saveMerchantCredentials,
} = require("../../utils/passwordGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 3: Logout & Forgot Password", () => {
    test("logs out from profile, resets password via MacroDroid OTP, and saves new password", async ({
        page,
        loginPage,
        forgotPasswordPage,
        dashboardPage,
    }) => {
        test.setTimeout(180 * 1000);
        const caseName = "Test Case 3: Logout & Forgot Password";
        initWatch(8, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const newPassword = generateRandomPassword(12);

        try {
            await step(page, "Log in with registered phone and password", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or run Test Case 1 first."
                    );
                }
                await loginPage.open();
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
                await page.waitForTimeout(3000);
            });

            await step(page, "Click Profile and Logout", async () => {
                await dashboardPage.logout();
            });

            await step(page, "Click Forgot password?", async () => {
                await forgotPasswordPage.openFromLogin();
            });

            await step(page, `Enter registered phone (${registeredPhone}) and click Send OTP`, async () => {
                await checkHealth();
                await clearOtp();
                await forgotPasswordPage.requestOtp(registeredPhone);
            });

            let otp;
            await step(page, "Wait for SMS OTP from MacroDroid server", async () => {
                otp = await getOtp({ timeoutMs: 120000, intervalMs: 2000 });
                await page.waitForTimeout(3000);
            });

            await step(page, "Enter OTP into OTP field and verify", async () => {
                await forgotPasswordPage.verifyOtp(otp);
            });

            await step(page, "Set random New Password & Confirm Password and click Submit", async () => {
                await forgotPasswordPage.resetPasswordAndSubmit(newPassword);
                await page.waitForTimeout(3000);
            });

            await step(page, `Log in with registered phone (${registeredPhone}) and newly set password`, async () => {
                await loginPage.login(registeredPhone, newPassword);
                await loginPage.expectLoginSuccess();
                saveMerchantCredentials({
                    phone: registeredPhone,
                    password: newPassword,
                });
                await page.waitForTimeout(3000);
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
