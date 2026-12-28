import { describe, expect, it } from "vitest";
import {
  generatePlaywrightCommand,
  getIdeLinks,
  resolveTestLocation,
} from "../repro-utils";

describe("generatePlaywrightCommand", () => {
  it("uses location with line number and skips default project", () => {
    expect(
      generatePlaywrightCommand({
        location: "cart.spec.ts:10:5",
        filePath: "tests/cart.spec.ts",
        projectName: "default",
      }),
    ).toBe("npx playwright test tests/cart.spec.ts:10");
  });

  it("appends project and execution mode flags", () => {
    expect(
      generatePlaywrightCommand(
        {
          location: "tests/login.spec.ts:22:3",
          projectName: "chromium",
        },
        "debug",
      ),
    ).toBe("npx playwright test tests/login.spec.ts:22 --project=chromium --debug");

    expect(
      generatePlaywrightCommand(
        {
          location: "tests/login.spec.ts:22:3",
          projectName: "firefox",
        },
        "headed",
      ),
    ).toBe("npx playwright test tests/login.spec.ts:22 --project=firefox --headed");

    expect(
      generatePlaywrightCommand(
        {
          location: "tests/login.spec.ts:22:3",
        },
        "ui",
      ),
    ).toBe("npx playwright test tests/login.spec.ts:22 --ui");
  });

  it("falls back to filePath and escaped title when preferLine is false or location lacks line", () => {
    expect(
      generatePlaywrightCommand(
        {
          filePath: "tests/auth.spec.ts",
          title: 'logs in as "admin"',
        },
        "default",
        false,
      ),
    ).toBe('npx playwright test tests/auth.spec.ts -g "logs in as \\"admin\\""');
  });
});

describe("resolveTestLocation", () => {
  it("prioritizes annotations with absolute path", () => {
    const resolved = resolveTestLocation({
      location: "cart.spec.ts:10:5",
      annotations: [
        {
          type: "test",
          location: { file: "/repo/tests/cart.spec.ts", line: 10, column: 5 },
        },
      ],
    });
    expect(resolved).toEqual({
      filePath: "/repo/tests/cart.spec.ts",
      line: 10,
      column: 5,
      isAbsolute: true,
    });
  });

  it("extracts absolute path from stack trace errors when annotations are absent", () => {
    const resolved = resolveTestLocation({
      location: "cart.spec.ts:10:5",
      errors: ["Error: boom\n    at /Users/dev/app/tests/cart.spec.ts:42:9"],
    });
    expect(resolved).toEqual({
      filePath: "/Users/dev/app/tests/cart.spec.ts",
      line: 42,
      column: 9,
      isAbsolute: true,
    });
  });

  it("falls back to relative location string and marks isAbsolute false", () => {
    const resolved = resolveTestLocation({
      location: "tests/cart.spec.ts:18:3",
    });
    expect(resolved).toEqual({
      filePath: "tests/cart.spec.ts",
      line: 18,
      column: 3,
      isAbsolute: false,
    });
  });
});

describe("getIdeLinks", () => {
  it("returns null links for missing or relative paths", () => {
    expect(getIdeLinks(undefined)).toEqual({
      vscodeUrl: null,
      cursorUrl: null,
      isAbsolute: false,
    });
    expect(getIdeLinks("tests/cart.spec.ts", 10, 5)).toEqual({
      vscodeUrl: null,
      cursorUrl: null,
      isAbsolute: false,
    });
  });

  it("builds vscode:// and cursor:// URLs for POSIX and Windows paths", () => {
    expect(getIdeLinks("/repo/tests/cart.spec.ts", 10, 5)).toEqual({
      vscodeUrl: "vscode://file/repo/tests/cart.spec.ts:10:5",
      cursorUrl: "cursor://file/repo/tests/cart.spec.ts:10:5",
      isAbsolute: true,
    });
    expect(getIdeLinks("C:\\repo\\cart.spec.ts", 12, 1)).toEqual({
      vscodeUrl: "vscode://file/C:/repo/cart.spec.ts:12:1",
      cursorUrl: "cursor://file/C:/repo/cart.spec.ts:12:1",
      isAbsolute: true,
    });
  });
});
