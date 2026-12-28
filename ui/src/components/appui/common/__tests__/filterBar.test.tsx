import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FilterBar } from "../filterBar";
import type { TestResultItem } from "@/lib/types/OrtoniReportData";

function makeFlatTest(
  overrides: Partial<TestResultItem> & { filePath: string; suite: string },
): TestResultItem & { filePath: string; suite: string } {
  return {
    key: "k1",
    annotations: [],
    testTags: [],
    location: "a.spec.ts:1:1",
    retryAttemptCount: 0,
    projectName: "chromium",
    suiteHierarchy: "Suite",
    title: "test title",
    status: "passed",
    flaky: "",
    duration: 100,
    errors: [],
    steps: [],
    logs: "",
    filters: new Set<string>(),
    base64Image: undefined,
    testId: "t1",
    ...overrides,
  };
}

describe("FilterBar", () => {
  const items = [
    makeFlatTest({
      key: "1",
      title: "adds item to cart",
      status: "passed",
      filePath: "cart.spec.ts",
      suite: "Cart",
      testTags: ["@smoke"],
    }),
    makeFlatTest({
      key: "2",
      title: "fails checkout",
      status: "failed",
      filePath: "checkout.spec.ts",
      suite: "Checkout",
      testTags: ["@regression"],
    }),
    makeFlatTest({
      key: "3",
      title: "flaky login",
      status: "flaky",
      filePath: "auth.spec.ts",
      suite: "Auth",
      testTags: ["@smoke"],
    }),
  ];

  it("renders status segmented tabs with live counts", () => {
    const onFilter = vi.fn();
    render(<FilterBar flattened={items} onFilter={onFilter} />);

    expect(screen.getByRole("button", { name: /All\s*3/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /failed\s*1/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /flaky\s*1/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /passed\s*1/i })).toBeInTheDocument();
  });

  it("filters by status chip and notifies onFilterActiveChange", async () => {
    const user = userEvent.setup();
    const onFilter = vi.fn();
    const onFilterActiveChange = vi.fn();

    render(
      <FilterBar
        flattened={items}
        onFilter={onFilter}
        onFilterActiveChange={onFilterActiveChange}
      />,
    );

    await user.click(screen.getByRole("button", { name: /failed\s*1/i }));

    await waitFor(() => {
      const lastCall = onFilter.mock.calls.at(-1)?.[0];
      expect(lastCall).toHaveLength(1);
      expect(lastCall[0].key).toBe("2");
    });
    expect(onFilterActiveChange).toHaveBeenLastCalledWith(true);

    // Reset Filters restores all items
    await user.click(screen.getByRole("button", { name: /Reset Filters/i }));
    await waitFor(() => {
      const lastCall = onFilter.mock.calls.at(-1)?.[0];
      expect(lastCall).toHaveLength(3);
    });
    expect(onFilterActiveChange).toHaveBeenLastCalledWith(false);
  });

  it("filters by search query across title, suite, and filePath", async () => {
    const user = userEvent.setup();
    const onFilter = vi.fn();

    render(<FilterBar flattened={items} onFilter={onFilter} />);

    const input = screen.getByPlaceholderText("Search test, suite, or file...");
    await user.type(input, "checkout");

    await waitFor(() => {
      const lastCall = onFilter.mock.calls.at(-1)?.[0];
      expect(lastCall).toHaveLength(1);
      expect(lastCall[0].key).toBe("2");
    });
  });
});
