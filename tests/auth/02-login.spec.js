const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 2: Merchant Login", () => {
    test("if sign up fails with already registered phone, goes back and logs in", async ({
        page,
        signUpPage,
        loginPage,
    }) => {
        test.setTimeout(90 * 1000);
        const caseName = "Test Case 2: Merchant Login";
        initWatch(5, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();

        try {
            await step(page, "Open Merchant Panel and click Create a new account", async () => {
                await signUpPage.open();
                await signUpPage.clickCreateNewAccount();
            });

            await step(page, `Enter phone (${registeredPhone}) and click Continue`, async () => {
                await signUpPage.enterPhoneNumber(registeredPhone);
                await signUpPage.clickContinue();
            });

            await step(page, "Assert 'Phone number is already registered' message", async () => {
                await signUpPage.expectAlreadyRegisteredMessage(
                    TEST_DATA.messages.alreadyRegisteredPhone
                );
            });

            await step(page, "Click back button (Login to your Account)", async () => {
                await signUpPage.clickBackToLogin();
            });

            await step(page, "Enter phone and password, click Submit, and stay 3 seconds", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or run Test Case 1 first."
                    );
                }
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
                await page.waitForTimeout(3000);
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
