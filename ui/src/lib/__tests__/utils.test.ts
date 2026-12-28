import { describe, expect, it, vi } from "vitest";
import {
  cn,
  copyToClipboard,
  decodeHtmlEntities,
  ensureArray,
  escapeHtml,
  formatDuration,
  formatIfJson,
  formatRichTextHtml,
  renderSuiteWithoutProjects,
} from "../utils";
import type { TestResultItem } from "../types/OrtoniReportData";

describe("cn", () => {
  it("merges class names and resolves Tailwind conflicts", () => {
    expect(cn("px-2 py-1", "px-4", undefined, false && "hidden")).toBe(
      "py-1 px-4",
    );
  });
});

describe("formatDuration", () => {
  it("formats sub-second durations in ms", () => {
    expect(formatDuration(450)).toBe("450ms");
    expect(formatDuration(450.6)).toBe("451ms");
  });

  it("formats seconds, minutes, and hours with zero-padded components", () => {
    expect(formatDuration(5000)).toBe("05s");
    expect(formatDuration(5123)).toBe("05s:123ms");
    expect(formatDuration(65042)).toBe("01m:05s:042ms");
    expect(formatDuration(3661000)).toBe("1h:01m:01s");
  });

  it("returns empty string for 0ms", () => {
    expect(formatDuration(0)).toBe("");
  });
});

describe("ensureArray", () => {
  it("returns arrays as-is", () => {
    const items = [{ key: "1" }] as TestResultItem[];
    expect(ensureArray(items)).toBe(items);
  });

  it("flattens object values that are arrays", () => {
    const a = { key: "a" } as TestResultItem;
    const b = { key: "b" } as TestResultItem;
    expect(ensureArray({ chromium: [a], firefox: [b], meta: "ignore" })).toEqual([
      a,
      b,
    ]);
  });

  it("returns empty array for nullish or primitive values", () => {
    expect(ensureArray(null)).toEqual([]);
    expect(ensureArray(undefined)).toEqual([]);
    expect(ensureArray("invalid")).toEqual([]);
  });
});

describe("renderSuiteWithoutProjects", () => {
  it("wraps normalized tests into a single suite entry", () => {
    const item = { key: "t1" } as TestResultItem;
    expect(renderSuiteWithoutProjects("Auth Suite", { proj: [item] })).toEqual([
      { name: "Auth Suite", tests: [item] },
    ]);
  });
});

describe("decodeHtmlEntities", () => {
  it("decodes common HTML entities from Playwright output", () => {
    expect(
      decodeHtmlEntities(
        "&lt;div class=&quot;a&quot;&gt;Tom &amp; Jerry&#039;s&lt;/div&gt;",
      ),
    ).toBe('<div class="a">Tom & Jerry\'s</div>');
    expect(decodeHtmlEntities("")).toBe("");
  });
});

describe("formatIfJson", () => {
  it("pretty-prints valid JSON objects and arrays", () => {
    expect(formatIfJson('{"a":1,"b":[2,3]}')).toBe(
      JSON.stringify({ a: 1, b: [2, 3] }, null, 2),
    );
  });

  it("returns non-JSON or primitive JSON strings unchanged", () => {
    expect(formatIfJson("plain error text")).toBe("plain error text");
    expect(formatIfJson("123")).toBe("123");
    expect(formatIfJson("")).toBe("");
  });
});

describe("copyToClipboard", () => {
  it("writes text to navigator.clipboard when available", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });

    copyToClipboard("npx playwright test");
    expect(writeText).toHaveBeenCalledWith("npx playwright test");
  });
});

describe("escapeHtml", () => {
  it("escapes all five HTML special characters", () => {
    expect(escapeHtml(`<div a="1" b='2'>&</div>`)).toBe(
      "&lt;div a=&quot;1&quot; b=&#039;2&#039;&gt;&amp;&lt;/div&gt;",
    );
  });
});

describe("formatRichTextHtml", () => {
  it("keeps backend-escaped HTML tags and ANSI spans intact for non-JSON text", () => {
    const input =
      '<span style="color:#A00">Expected</span> &lt;div&gt;$&amp; $$&lt;/div&gt;&lt;/script&gt;&lt;script&gt;alert(1)&lt;/script&gt;';
    expect(formatRichTextHtml(input)).toBe(input);
  });

  it("pretty-prints HTML-escaped JSON objects while re-escaping HTML tags", () => {
    const input =
      "{&quot;msg&quot;:&quot;&lt;script&gt;alert(1)&lt;/script&gt;&quot;,&quot;n&quot;:1}";
    expect(formatRichTextHtml(input)).toBe(
      escapeHtml(
        JSON.stringify({ msg: "<script>alert(1)</script>", n: 1 }, null, 2),
      ),
    );
  });

  it("returns empty string for empty input", () => {
    expect(formatRichTextHtml("")).toBe("");
  });
});
