export type ReproMode = "default" | "headed" | "debug" | "ui";

export interface ReproTestTarget {
  title?: string;
  location?: string;
  filePath?: string;
  projectName?: string;
}

/**
 * Generate a ready-to-run Playwright CLI command to reproduce a test.
 */
export function generatePlaywrightCommand(
  test: ReproTestTarget,
  mode: ReproMode = "default",
  preferLine = true
): string {
  const parts = ["npx", "playwright", "test"];

  // 1. Target: Prefer location line (e.g. tests/login.spec.ts:15) if available
  let targetAdded = false;
  if (preferLine && test.location) {
    // location is typically "path/file.spec.ts:line:col" or "file.spec.ts:line:col"
    const locMatch = test.location.match(/^(.+?):(\d+)(?::\d+)?$/);
    if (locMatch) {
      let file = locMatch[1];
      const line = locMatch[2];
      // If filePath has more directory depth than file, prefer filePath's directory
      if (test.filePath && test.filePath.endsWith(file)) {
        file = test.filePath;
      }
      parts.push(`${file}:${line}`);
      targetAdded = true;
    }
  }

  // If no location line target, but filePath exists and title exists
  if (!targetAdded) {
    if (test.filePath) {
      parts.push(test.filePath);
    }
    if (test.title) {
      // Escape quotes for bash/zsh
      const escapedTitle = test.title.replace(/"/g, '\\"');
      parts.push(`-g "${escapedTitle}"`);
    }
  }

  // 2. Project flag
  if (test.projectName && test.projectName.toLowerCase() !== "default") {
    parts.push(`--project=${test.projectName}`);
  }

  // 3. Execution mode flags
  if (mode === "headed") parts.push("--headed");
  else if (mode === "debug") parts.push("--debug");
  else if (mode === "ui") parts.push("--ui");

  return parts.join(" ");
}

export interface ResolvedLocation {
  filePath?: string;
  line?: number;
  column: number;
  isAbsolute: boolean;
}

/**
 * Resolves the full file path and line number for a test item.
 * Searches:
 * 1. test.annotations for location.file (Playwright's full absolute path)
 * 2. test.errors for stack trace frames containing absolute paths
 * 3. Fallbacks using test.location or test.filePath
 */
export function resolveTestLocation(test: {
  location?: string;
  filePath?: string;
  annotations?: Array<{
    type?: string;
    location?: { file?: string; line?: number; column?: number };
  }>;
  errors?: string[];
}): ResolvedLocation {
  let file: string | undefined;
  let line: number | undefined;
  let column = 1;

  // 1. Check annotations (often contains the exact absolute path from runner)
  if (test.annotations?.length) {
    for (const ann of test.annotations) {
      if (ann.location?.file) {
        file = ann.location.file;
        if (ann.location.line) line = ann.location.line;
        if (ann.location.column) column = ann.location.column;
        break;
      }
    }
  }

  // 2. Check errors for absolute path in stack trace lines
  if (test.errors?.length) {
    for (const rawErr of test.errors) {
      const cleaned = rawErr.replace(/<[^>]*>?/gm, "");
      const match = cleaned.match(
        /(?:at\s+|\()((?:\/|[a-zA-Z]:[\\/])[^:()\s]+\.(?:spec\.[tj]sx?|[tj]sx?|mjs|cjs)):(\d+):?(\d+)?/
      );
      if (match) {
        if (!file || (!file.startsWith("/") && !/^[a-zA-Z]:[\\/]/.test(file))) {
          file = match[1];
        }
        if (!line && match[2]) {
          line = parseInt(match[2], 10);
        }
        if (column === 1 && match[3]) {
          column = parseInt(match[3], 10);
        }
        break;
      }
    }
  }

  // 3. Fallback to location string
  if (test.location) {
    const locMatch = test.location.match(/^(.+?):(\d+)(?::(\d+))?$/);
    if (locMatch) {
      if (!file) file = locMatch[1];
      if (!line) line = parseInt(locMatch[2], 10);
      if (locMatch[3] && column === 1) column = parseInt(locMatch[3], 10);
    }
  }

  if (!file && test.filePath) {
    file = test.filePath;
  }

  const isAbsolute = !!file && (file.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(file));

  return {
    filePath: file,
    line,
    column,
    isAbsolute,
  };
}

export function getIdeLinks(filePath?: string, line?: number, column = 1) {
  if (!filePath) return { vscodeUrl: null, cursorUrl: null, isAbsolute: false };

  const isAbsolute = filePath.startsWith("/") || /^[a-zA-Z]:[\\/]/.test(filePath);
  if (!isAbsolute) {
    // Relative paths cannot be opened by VS Code / Cursor OS URL schemes directly
    return { vscodeUrl: null, cursorUrl: null, isAbsolute: false };
  }

  const cleanPath = filePath.replace(/\\/g, "/");
  const prefix = cleanPath.startsWith("/") ? "vscode://file" : "vscode://file/";
  const cursorPrefix = cleanPath.startsWith("/") ? "cursor://file" : "cursor://file/";
  const lineSuffix = line ? `:${line}${column ? `:${column}` : ""}` : "";

  return {
    vscodeUrl: `${prefix}${cleanPath}${lineSuffix}`,
    cursorUrl: `${cursorPrefix}${cleanPath}${lineSuffix}`,
    isAbsolute: true,
  };
}
