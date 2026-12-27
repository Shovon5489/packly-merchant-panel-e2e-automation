const { clearAllureResults, writeAllureResult } = require("./allureReporter");

const BANNER_ID = "__packly_watch_banner__";

clearAllureResults();

let state = {
    caseName: "",
    totalSteps: 0,
    currentStep: 0,
    startedAt: Date.now(),
    results: [],
};

function formatTime(date = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function formatDuration(ms) {
    if (ms < 1000) return `${ms}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
}

function initWatch(totalSteps = 0, caseName = "") {
    state = {
        caseName,
        totalSteps,
        currentStep: 0,
        startedAt: Date.now(),
        results: [],
    };
    if (caseName) {
        const maxBoxWidth = Math.max(24, (process.stdout.columns || 80) - 3);
        let title = caseName || "Test Case";
        const width = Math.min(Math.max(40, title.length + 2), maxBoxWidth);
        if (title.length > width - 2) {
            title = title.slice(0, width - 3) + "…";
        }
        console.log(`\n┌${"─".repeat(width)}┐`);
        console.log(`│ ${title.padEnd(width - 1)}│`);
        console.log(`└${"─".repeat(width)}┘`);
    }
}

function formatStepLabel(stepNum, totalSteps, name) {
    const stepPart = totalSteps > 0 ? `Step ${stepNum}/${totalSteps}` : `Step ${stepNum}`;
    return `[${formatTime()}] ${stepPart}: ${name}`;
}

/**
 * Inject or update a fixed dark banner at the top of the browser page.
 */
async function updateBanner(page, text, isError = false) {
    if (!page || page.isClosed()) return;
    try {
        await page.evaluate(
            ({ id, msg, err }) => {
                if (!document.body) return;
                let banner = document.getElementById(id);
                if (!banner) {
                    banner = document.createElement("div");
                    banner.id = id;
                    Object.assign(banner.style, {
                        position: "fixed",
                        top: "0",
                        left: "0",
                        right: "0",
                        zIndex: "2147483647",
                        padding: "8px 14px",
                        fontFamily: "Consolas, Monaco, monospace",
                        fontSize: "13px",
                        fontWeight: "600",
                        color: "#ffffff",
                        textAlign: "left",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.35)",
                        pointerEvents: "none",
                        transition: "background-color 0.2s ease",
                    });
                    document.body.appendChild(banner);
                }
                banner.style.backgroundColor = err ? "#991b1b" : "#111827";
                banner.textContent = msg;
            },
            { id: BANNER_ID, msg: text, err: isError }
        );
    } catch {
        // Ignore if page is navigating or closing
    }
}

/**
 * Run a named step, logging progress to terminal and updating the browser banner.
 */
async function step(page, name, action) {
    state.currentStep += 1;
    const stepNum = state.currentStep;
    const label = formatStepLabel(stepNum, state.totalSteps, name);

    console.log(label);
    await updateBanner(page, label, false);

    const start = Date.now();
    try {
        const result = await action();
        const finishedAt = Date.now();
        const durationMs = finishedAt - start;
        console.log(`  -> done (${formatDuration(durationMs)})`);
        state.results.push({
            name,
            status: "pass",
            durationMs,
            startedAt: start,
            finishedAt,
        });
        return result;
    } catch (err) {
        const finishedAt = Date.now();
        const durationMs = finishedAt - start;
        const safeErr = err && err.message ? err.message.split("\n")[0] : String(err);
        console.error(`  -> FAILED (${formatDuration(durationMs)}): ${safeErr}`);
        await updateBanner(page, `${label} — FAILED`, true);
        state.results.push({
            name,
            status: "fail",
            durationMs,
            startedAt: start,
            finishedAt,
            error: {
                message: safeErr,
                trace: err && err.stack ? err.stack : safeErr,
            },
        });
        throw err;
    }
}

/**
 * Put a red border on the element before clicking or typing.
 */
async function highlight(locator, durationMs = 400) {
    try {
        await locator.evaluate((el, ms) => {
            const prevOutline = el.style.outline;
            const prevOffset = el.style.outlineOffset;
            el.style.outline = "3px solid #ef4444";
            el.style.outlineOffset = "2px";
            setTimeout(() => {
                el.style.outline = prevOutline;
                el.style.outlineOffset = prevOffset;
            }, ms);
        }, durationMs);
        await locator.page().waitForTimeout(durationMs);
    } catch {
        // Ignore if element detaches during transition
    }
}

/**
 * Highlight element with a red border, click it, and wait 3 seconds.
 */
async function highlightClick(locator, waitAfterMs = 3000) {
    await highlight(locator, 400);
    await locator.click();
    await locator.page().waitForTimeout(waitAfterMs).catch(() => {});
}

/**
 * Highlight element with a red border and fill it with a value.
 */
async function highlightFill(locator, value) {
    await highlight(locator, 400);
    await locator.fill(value);
}

/**
 * Print an organized box summary of the test case and each step's status and time.
 */
function printSummaryTable(title = "Run Summary") {
    if (state.results.length === 0) return;

    const caseLabel = state.caseName || title;
    const totalMs = Date.now() - state.startedAt;
    const passedCount = state.results.filter((r) => r.status === "pass").length;
    const overallStatus = passedCount === state.results.length ? "PASS" : "FAIL";

    const statusWidth = 6;
    const timeWidth = 8;
    const overhead = statusWidth + timeWidth + 10;
    const maxNameWidth = Math.max(20, (process.stdout.columns || 80) - overhead - 1);
    const desiredNameWidth = Math.max(
        16,
        caseLabel.length + 11,
        ...state.results.map((r) => r.name.length)
    );
    const nameWidth = Math.min(desiredNameWidth, maxNameWidth);

    const fit = (text) =>
        text.length > nameWidth
            ? text.slice(0, nameWidth - 1) + "…"
            : text.padEnd(nameWidth);
    const top = `┌─${"─".repeat(nameWidth)}─┬─${"─".repeat(statusWidth)}─┬─${"─".repeat(timeWidth)}─┐`;
    const mid = `├─${"─".repeat(nameWidth)}─┼─${"─".repeat(statusWidth)}─┼─${"─".repeat(timeWidth)}─┤`;
    const bot = `└─${"─".repeat(nameWidth)}─┴─${"─".repeat(statusWidth)}─┴─${"─".repeat(timeWidth)}─┘`;
    const row = (n, s, t) =>
        `│ ${fit(n)} │ ${s.padEnd(statusWidth)} │ ${t.padStart(timeWidth)} │`;

    console.log(`\n${top}`);
    console.log(row(`Result: ${caseLabel}`, overallStatus, formatDuration(totalMs)));
    console.log(mid);
    console.log(row("Step Name", "Status", "Time"));
    console.log(mid);
    for (const r of state.results) {
        console.log(row(r.name, r.status, formatDuration(r.durationMs)));
    }
    console.log(bot);

    writeAllureResult({
        caseName: caseLabel,
        startedAt: state.startedAt,
        finishedAt: Date.now(),
        steps: state.results,
    });
}

module.exports = {
    formatTime,
    highlight,
    highlightClick,
    highlightFill,
    initWatch,
    printSummaryTable,
    step,
    updateBanner,
};
