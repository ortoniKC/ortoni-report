import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ReportProvider, useReport } from "../use-report-context";
import type { ReportResponse } from "@/lib/types/OrtoniReportData";

function Consumer() {
  const { reportData } = useReport();
  return <div>{reportData?.data.userConfig.title}</div>;
}

describe("useReport", () => {
  it("provides reportData inside ReportProvider", () => {
    const mockReport = {
      data: {
        userConfig: {
          projectName: "demo",
          authorName: "QA",
          type: "e2e",
          title: "My Report",
        },
      },
    } as ReportResponse;

    render(
      <ReportProvider reportData={mockReport}>
        <Consumer />
      </ReportProvider>,
    );

    expect(screen.getByText("My Report")).toBeInTheDocument();
  });

  it("throws when used outside ReportProvider", () => {
    expect(() => render(<Consumer />)).toThrow(
      "useReport must be used within a ReportProvider",
    );
  });
});
