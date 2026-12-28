import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TestAttachments } from "../attachment/TestAttachments";
import { TestAnnotations } from "../TestAnnotations";
import type { TestResultItem } from "@/lib/types/OrtoniReportData";

const baseTest: TestResultItem = {
  key: "k1",
  annotations: [
    { type: "issue", description: "JIRA-123" },
  ],
  testTags: [],
  location: "cart.spec.ts:10:5",
  retryAttemptCount: 0,
  projectName: "chromium",
  suite: "Cart",
  suiteHierarchy: "Cart",
  title: "adds item",
  status: "failed",
  flaky: "",
  duration: 500,
  errors: [],
  steps: [],
  logs: "",
  screenshotPath: "data:image/png;base64,iVBORw0KGgo=",
  videoPath: ["video.webm"],
  filePath: "cart.spec.ts",
  filters: new Set(),
  base64Image: undefined,
  testId: "t1",
};

describe("TestAttachments & TestAnnotations", () => {
  it("renders attachments without the Test Attachments section heading", () => {
    render(<TestAttachments test={baseTest} toFileUrl={(p) => p} />);

    expect(screen.queryByText("Test Attachments")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Screenshot" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Video 1" }),
    ).toBeInTheDocument();
  });

  it("renders annotations without the Annotations section heading", () => {
    render(<TestAnnotations annotations={baseTest.annotations} />);

    expect(screen.queryByText("Annotations")).not.toBeInTheDocument();
    expect(screen.getByText("issue")).toBeInTheDocument();
    expect(screen.getByText("JIRA-123")).toBeInTheDocument();
  });

  it("opens Screenshot dialog and closes it on Escape", async () => {
    const user = userEvent.setup();
    render(<TestAttachments test={baseTest} toFileUrl={(p) => p} />);

    await user.click(screen.getByRole("button", { name: "Screenshot" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
