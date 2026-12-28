import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ErrorAnalysis } from "../ErrorAnalysis";
import type { TestResult, TestResultItem } from "@/lib/types/OrtoniReportData";

function makeFailedTest(key: string, title: string, error: string): TestResultItem {
  return {
    key,
    annotations: [],
    testTags: [],
    location: "cart.spec.ts:10:5",
    retryAttemptCount: 0,
    projectName: "chromium",
    suite: "Cart",
    suiteHierarchy: "Cart",
    title,
    status: "failed",
    flaky: "",
    duration: 120,
    errors: [error],
    steps: [],
    logs: "",
    filePath: "cart.spec.ts",
    filters: new Set(),
    base64Image: undefined,
    testId: `id-${key}`,
  };
}

describe("ErrorAnalysis", () => {
  it("groups errors, expands impacted tests, and navigates on click", async () => {
    const user = userEvent.setup();
    const testResult = {
      tests: {
        "cart.spec.ts": {
          Cart: [
            makeFailedTest("k1", "adds item 1", "Timeout 5000ms"),
            makeFailedTest("k2", "adds item 2", "Timeout 5000ms"),
          ],
        },
      },
      testHistories: [],
      allTags: [],
      set: [],
    } as unknown as TestResult;

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Routes>
          <Route
            path="/dashboard"
            element={<ErrorAnalysis testResult={testResult} />}
          />
          <Route path="/tests" element={<div>Tests Route</div>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByText("Top Error Patterns")).toBeInTheDocument();
    expect(screen.getByText("1 Unique Pattern")).toBeInTheDocument();

    await user.click(screen.getByText("Timeout 5000ms"));
    const impacted = await screen.findByText("adds item 1");
    await user.click(impacted);

    expect(screen.getByText("Tests Route")).toBeInTheDocument();
  });
});
