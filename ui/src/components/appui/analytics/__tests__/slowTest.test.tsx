import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { SlowTests } from "../slowTest";

describe("SlowTests", () => {
  it("renders empty state when no slow or flaky tests are provided", () => {
    render(<SlowTests slowTest={[]} title="Slow Tests" />);
    expect(
      screen.getByText("Not enough data to display slow tests"),
    ).toBeInTheDocument();
  });

  it("renders rows with formatted duration", () => {
    render(
      <SlowTests
        slowTest={[
          { test_id: "checkout.spec.ts > pays", avg_duration: 2500 },
        ]}
        title="Slow Tests"
      />,
    );

    expect(screen.getByText("Slow Tests")).toBeInTheDocument();
    expect(screen.getByText("checkout.spec.ts > pays")).toBeInTheDocument();
    expect(screen.getByText("02s:500ms")).toBeInTheDocument();
  });
});
