import { afterEach, describe, expect, it, vi } from "vitest";
import { getAdjustedBaseUrl, isLocalFile, toFileUrl } from "../utils";

describe("common/utils", () => {
  const originalLocation = window.location;

  afterEach(() => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
    vi.restoreAllMocks();
  });

  it("toFileUrl returns input URL", () => {
    expect(toFileUrl("https://example.com/a.png")).toBe("https://example.com/a.png");
    expect(toFileUrl("assets/a.png")).toBe("assets/a.png");
  });

  it("isLocalFile detects file: protocol", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { protocol: "file:", origin: "null", pathname: "/tmp/index.html" },
    });
    expect(isLocalFile()).toBe(true);

    Object.defineProperty(window, "location", {
      configurable: true,
      value: { protocol: "https:", origin: "https://example.com", pathname: "/" },
    });
    expect(isLocalFile()).toBe(false);
  });

  it("getAdjustedBaseUrl handles .html paths, trailing slashes, and plain paths", () => {
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { origin: "https://example.com", pathname: "/reports/index.html" },
    });
    expect(getAdjustedBaseUrl()).toBe("https://example.com/reports");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: { origin: "https://example.com", pathname: "/reports/" },
    });
    expect(getAdjustedBaseUrl()).toBe("https://example.com/reports");

    Object.defineProperty(window, "location", {
      configurable: true,
      value: { origin: "https://example.com", pathname: "/reports" },
    });
    expect(getAdjustedBaseUrl()).toBe("https://example.com/reports");
  });
});
