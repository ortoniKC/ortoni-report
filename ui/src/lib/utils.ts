import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { TestResultItem } from "./types/OrtoniReportData";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(duration: number): string {
  // round to nearest ms
  const totalMs = Math.round(duration);

  const ms = totalMs % 1000;
  const totalSeconds = Math.floor(totalMs / 1000);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const hours = Math.floor(totalSeconds / 3600);

  const parts: string[] = [];

  if (hours) parts.push(`${hours}h`);
  if (minutes || hours) parts.push(`${minutes.toString().padStart(2, "0")}m`);
  if (seconds || minutes || hours)
    parts.push(`${seconds.toString().padStart(2, "0")}s`);
  if (ms && !(hours || minutes || seconds)) {
    parts.push(`${ms}ms`);
  } else if (ms) {
    parts.push(`${ms.toString().padStart(3, "0")}ms`);
  }

  return parts.join(":");
}

export function ensureArray(value: unknown): TestResultItem[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const arrays = Object.values(value as Record<string, unknown>).filter(
      Array.isArray,
    ) as TestResultItem[][];
    return arrays.flat();
  }
  return [];
}

interface SuiteData {
  name: string;
  tests: TestResultItem[];
}

export const renderSuiteWithoutProjects = (
  suiteName: string,
  suiteData: unknown,
): SuiteData[] => {
  const testArray = ensureArray(suiteData) as TestResultItem[];
  return [
    {
      name: suiteName,
      tests: testArray ?? [],
    },
  ];
};

export function copyToClipboard(text: string) {
  navigator.clipboard?.writeText(text).catch(() => {});
}

/**
 * Decode a few common HTML entities that appear in logs/snippets.
 * We manually handle only the ones we expect from Playwright output
 * so we don't need a full DOM parser.
 */
export function decodeHtmlEntities(input: string): string {
  if (!input) return "";
  return input
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/**
 * Try to parse a string as JSON and return pretty-printed JSON if successful.
 * Otherwise, return the original string.
 */
export function formatIfJson(input: string): string {
  if (!input) return "";
  try {
    const parsed = JSON.parse(input);
    if (typeof parsed === "object" && parsed !== null) {
      return JSON.stringify(parsed, null, 2);
    }
  } catch (e) {
    // Not a valid JSON or not a single JSON object, keep original
  }
  return input;
}

/**
 * Safely prepare backend-escaped HTML/ANSI strings for dangerouslySetInnerHTML.
 * Pretty-prints valid JSON payloads (re-escaping HTML), and leaves non-JSON
 * strings as-is so escaped HTML tags stay literal while ANSI spans keep working.
 */
export function formatRichTextHtml(input: string): string {
  if (!input) return "";
  const decoded = decodeHtmlEntities(input);
  try {
    const parsed = JSON.parse(decoded);
    if (typeof parsed === "object" && parsed !== null) {
      return escapeHtml(JSON.stringify(parsed, null, 2));
    }
  } catch {
    // Not JSON: preserve original backend-escaped HTML / ANSI markup
  }
  return input;
}
