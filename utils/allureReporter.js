const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const RESULTS_DIR = path.resolve(__dirname, "..", "allure-results");

function ensureResultsDir() {
    if (!fs.existsSync(RESULTS_DIR)) {
        fs.mkdirSync(RESULTS_DIR, { recursive: true });
    }
}

function clearAllureResults() {
    fs.rmSync(RESULTS_DIR, { recursive: true, force: true });
    ensureResultsDir();
}

/**
 * Write an Allure 2 test result JSON file for a completed test case.
 */
function writeAllureResult({ caseName, startedAt, finishedAt, steps }) {
    if (!caseName || !Array.isArray(steps) || steps.length === 0) return;

    try {
        ensureResultsDir();

        const hasFailure = steps.some((s) => s.status === "fail");
        const failedStep = steps.find((s) => s.status === "fail");

        const result = {
            uuid: crypto.randomUUID(),
            historyId: crypto.createHash("md5").update(caseName).digest("hex"),
            name: caseName,
            fullName: caseName,
            status: hasFailure ? "failed" : "passed",
            statusDetails:
                failedStep && failedStep.error
                    ? {
                          message: failedStep.error.message,
                          trace: failedStep.error.trace,
                      }
                    : undefined,
            stage: "finished",
            start: startedAt,
            stop: finishedAt,
            labels: [
                { name: "suite", value: "Packly Merchant QA Automation" },
                { name: "framework", value: "playwright" },
                { name: "language", value: "javascript" },
            ],
            steps: steps.map((s) => ({
                name: s.name,
                status: s.status === "pass" ? "passed" : "failed",
                statusDetails: s.error
                    ? { message: s.error.message, trace: s.error.trace }
                    : undefined,
                stage: "finished",
                start: s.startedAt,
                stop: s.finishedAt,
            })),
        };

        const filePath = path.join(RESULTS_DIR, `${result.uuid}-result.json`);
        fs.writeFileSync(filePath, JSON.stringify(result, null, 2), "utf8");
    } catch {
        // Never disrupt test execution or terminal output
    }
}

module.exports = { clearAllureResults, writeAllureResult };
