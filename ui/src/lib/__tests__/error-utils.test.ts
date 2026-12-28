import { describe, expect, it } from "vitest";
import { groupErrors, normalizeErrorMessage } from "../error-utils";
import type { TestResult, TestResultItem } from "../types/OrtoniReportData";

function makeTest(overrides: Partial<TestResultItem>): TestResultItem {
  return {
    key: "k1",
    annotations: [],
    testTags: [],
    location: "cart.spec.ts:10:5",
    retryAttemptCount: 0,
    projectName: "chromium",
    suite: "Cart",
    suiteHierarchy: "Cart",
    title: "adds item",
    status: "failed",
    flaky: "",
    duration: 100,
    errors: [],
    steps: [],
    logs: "",
    filePath: "cart.spec.ts",
    filters: new Set(),
    base64Image: undefined,
    testId: "id1",
    ...overrides,
  };
}

describe("normalizeErrorMessage", () => {
  it("returns Unknown Error for empty input", () => {
    expect(normalizeErrorMessage("")).toBe("Unknown Error");
  });

  it("strips HTML tags, decodes entities, and normalizes spec locations and line numbers", () => {
    const raw =
      '<span style="color:red">Expected &quot;foo&quot;</span>\n  12 | expect(a).toBe(&#039;b&#039;)\n    at tests/cart.spec.ts:12:5';
    expect(normalizeErrorMessage(raw)).toBe(
      'Expected "foo"\n  [line] | expect(a).toBe(\'b\')\n    at [location]',
    );
  });

  it("truncates messages longer than 5 lines to the first 3 lines", () => {
    const raw = ["line1", "line2", "line3", "line4", "line5", "line6"].join(
      "\n",
    );
    expect(normalizeErrorMessage(raw)).toBe("line1\nline2\nline3");
  });
});

describe("groupErrors", () => {
  it("groups failed, timedOut, and unexpected tests by normalized error and sorts by count", () => {
    const testResult = {
      tests: {
        "a.spec.ts": {
          suiteA: [
            makeTest({
              key: "1",
              testId: "t1",
              title: "t1",
              status: "failed",
              errors: ["<span>Timeout 5000ms</span>\n    at a.spec.ts:10:2"],
            }),
            makeTest({
              key: "2",
              testId: "t2",
              title: "t2",
              status: "timedOut",
              errors: ["<span>Timeout 5000ms</span>\n    at a.spec.ts:44:9"],
            }),
            makeTest({
              key: "3",
              testId: "t3",
              title: "t3",
              status: "passed",
              errors: ["should be ignored"],
            }),
          ],
        },
        "b.spec.ts": {
          suiteB: [
            makeTest({
              key: "4",
              testId: "t4",
              title: "t4",
              status: "unexpected",
              errors: ["Network error"],
            }),
          ],
        },
      },
      testHistories: [],
      allTags: [],
      set: [],
    } as unknown as TestResult;

    const groups = groupErrors(testResult);
    expect(groups).toHaveLength(2);
    expect(groups[0].count).toBe(2);
    expect(groups[0].message).toBe("Timeout 5000ms\n    at [location]");
    expect(groups[0].tests.map((t) => t.key)).toEqual(["1", "2"]);
    expect(groups[1].count).toBe(1);
    expect(groups[1].message).toBe("Network error");
  });

  it("falls back to Unknown Error when a failed test has no errors array entries", () => {
    const testResult = {
      tests: {
        "c.spec.ts": {
          suiteC: [makeTest({ key: "5", status: "failed", errors: [] })],
        },
      },
      testHistories: [],
      allTags: [],
      set: [],
    } as unknown as TestResult;

    const groups = groupErrors(testResult);
    expect(groups).toHaveLength(1);
    expect(groups[0].message).toBe("Unknown Error");
  });
});
