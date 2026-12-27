class BasePage {
    /**
     * @param {import("@playwright/test").Page} page
     */
    constructor(page) {
        this.page = page;
    }

    /**
     * Navigate to a path relative to baseURL and guard against CAPTCHA gates.
     * @param {string} [path="/"]
     */
    async navigate(path = "/") {
        await this.page.goto(path, { waitUntil: "domcontentloaded" });
        await this.assertNoCaptcha();
    }

    /**
     * Fail fast if a CAPTCHA or anti-bot challenge iframe is present.
     */
    async assertNoCaptcha() {
        const hasCaptcha = await this.page.locator("iframe").evaluateAll((frames) =>
            frames.some((frame) =>
                /captcha|turnstile|recaptcha|hcaptcha/i.test(
                    `${frame.getAttribute("src") || ""} ${frame.getAttribute("title") || ""}`
                )
            )
        );
        if (hasCaptcha) {
            throw new Error("CAPTCHA or bot check detected. Stopping without bypassing.");
        }
    }
}

module.exports = { BasePage };
