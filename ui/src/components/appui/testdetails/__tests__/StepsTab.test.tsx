import { beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Tabs } from "@/components/ui/tabs";
import { StepsTab } from "../StepsTab";
import { StepTimeline } from "../StepTimeline";
import type { Steps } from "@/lib/types/OrtoniReportData";

const sampleSteps: Steps[] = [
  {
    title: "Before Hooks",
    category: "hook",
    duration: 200,
    status: "passed",
    location: "",
    snippet: "",
    steps: [
      {
        title: "Create page",
        category: "pw:api",
        duration: 150,
        status: "passed",
        location: "",
        snippet: "",
        steps: [],
      },
    ],
  },
  {
    title: "Click Checkout",
    category: "pw:api",
    duration: 450,
    status: "failed",
    location: "tests/cart.spec.ts:15:5",
    snippet: "TimeoutError: waiting for selector",
    steps: [],
  },
];

describe("StepsTab & StepTimeline", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("defaults to List view and switches to Timeline while persisting in localStorage", async () => {
    const user = userEvent.setup();
    render(
      <Tabs defaultValue="steps">
        <StepsTab steps={sampleSteps} testStatus="failed" />
      </Tabs>,
    );

    const listBtn = screen.getByRole("button", { name: "List" });
    const timelineBtn = screen.getByRole("button", { name: "Timeline" });
    expect(listBtn).toHaveAttribute("aria-pressed", "true");
    expect(timelineBtn).toHaveAttribute("aria-pressed", "false");

    await user.click(timelineBtn);

    expect(timelineBtn).toHaveAttribute("aria-pressed", "true");
    expect(localStorage.getItem("ortoni-steps-view")).toBe("timeline");
    expect(screen.getByText("3 steps")).toBeInTheDocument();
  });

  it("expands/collapses nested steps and shows inline error details in StepTimeline", async () => {
    const user = userEvent.setup();
    render(<StepTimeline steps={sampleSteps} testStatus="failed" />);

    // Failed step's snippet is auto-selected for failed tests
    expect(
      screen.getByText("TimeoutError: waiting for selector"),
    ).toBeInTheDocument();
    expect(screen.getByText("tests/cart.spec.ts:15:5")).toBeInTheDocument();

    // Expand all shows nested "Create page"
    expect(screen.queryByText("Create page")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Expand all/i }));
    expect(screen.getByText("Create page")).toBeInTheDocument();

    // Collapse all hides nested "Create page"
    await user.click(screen.getByRole("button", { name: /Collapse all/i }));
    expect(screen.queryByText("Create page")).not.toBeInTheDocument();
  });
});
