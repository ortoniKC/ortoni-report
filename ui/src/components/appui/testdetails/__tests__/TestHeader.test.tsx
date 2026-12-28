import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TestHeader } from "../header/TestHeader";
import type { TestResultItem } from "@/lib/types/OrtoniReportData";

const mockTest: TestResultItem = {
  key: "k1",
  annotations: [
    {
      type: "test",
      location: { file: "/repo/tests/cart.spec.ts", line: 10, column: 5 },
    },
  ],
  testTags: [],
  location: "cart.spec.ts:10:5",
  retryAttemptCount: 0,
  projectName: "chromium",
  suite: "Cart",
  suiteHierarchy: "Cart Suite",
  title: "adds product to cart",
  status: "passed",
  flaky: "",
  duration: 1200,
  errors: [],
  steps: [],
  logs: "",
  filePath: "tests/cart.spec.ts",
  filters: new Set(),
  base64Image: undefined,
  testId: "t1",
};

describe("TestHeader", () => {
  it("renders title, location pill, and Open in IDE without Playwright CLI bar", () => {
    render(<TestHeader test={mockTest} />);

    expect(screen.getByText("adds product to cart")).toBeInTheDocument();
    expect(screen.getByText("cart.spec.ts:10:5")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Open in IDE/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/npx playwright test/i)).not.toBeInTheDocument();
  });

  it("opens IDE dropdown menu with VS Code and Cursor links", async () => {
    const user = userEvent.setup();
    render(<TestHeader test={mockTest} />);

    await user.click(screen.getByRole("button", { name: /Open in IDE/i }));

    expect(screen.getByText("Open in VS Code")).toBeInTheDocument();
    expect(screen.getByText("Open in Cursor")).toBeInTheDocument();
    expect(screen.getByText("Copy Path & Line")).toBeInTheDocument();
  });
});
