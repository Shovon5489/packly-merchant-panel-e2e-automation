const { test } = require("../../fixtures/pageFixtures");
const { TEST_DATA } = require("../../data/testData");
const { generateRandomFullName } = require("../../utils/passwordGenerator");
const { getRandomImageFromPc } = require("../../utils/productDataGenerator");
const { initWatch, printSummaryTable, step } = require("../../utils/watch");

test.describe("Test Case 4: Profile", () => {
    test("updates profile picture and name, then verifies email and phone change notices", async ({
        page,
        loginPage,
        dashboardPage,
        profilePage,
    }) => {
        test.setTimeout(120 * 1000);
        const caseName = "Test Case 4: Profile";
        initWatch(6, caseName);

        const { registeredPhone, registeredPassword } = TEST_DATA.getAuthData();
        const imagePath = getRandomImageFromPc();
        let previousImage;

        try {
            await step(page, "Log in with the registered merchant account", async () => {
                if (!registeredPassword) {
                    throw new Error(
                        "Missing password for login. Set TEST_PASSWORD in .env or run Test Case 3 first."
                    );
                }
                await loginPage.open();
                await loginPage.login(registeredPhone, registeredPassword);
                await loginPage.expectLoginSuccess();
            });

            await step(page, "Open Profile from the top-right profile menu", async () => {
                await dashboardPage.goToProfile();
                await profilePage.open();
            });

            await step(page, "Select a random PC image for the profile picture", async () => {
                previousImage = await profilePage.uploadProfileImage(imagePath);
            });

            await step(page, "Change profile name to a random name and verify it is saved", async () => {
                const currentName = await profilePage.profileNameInput.inputValue();
                let randomName = generateRandomFullName();
                while (randomName === currentName) {
                    randomName = generateRandomFullName();
                }
                await profilePage.updateProfileName(randomName, previousImage);
            });

            await step(page, "Assert the email change notice matches the expected message", async () => {
                await profilePage.expectEmailChangeNotice();
            });

            await step(page, "Assert the phone change notice matches the expected message", async () => {
                await profilePage.expectPhoneChangeNotice();
            });
        } finally {
            printSummaryTable(caseName);
        }
    });
});
