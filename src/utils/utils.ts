import path from "path";

export function normalizeFilePath(filePath: string): string {
  // Normalize the path to handle different separators
  const normalizedPath = path.normalize(filePath);
  // Get the base name of the file (removes any leading directories)
  return path.basename(normalizedPath);
}
export function ensureHtmlExtension(filename: string) {
  const ext = path.extname(filename);
  if (ext && ext.toLowerCase() === ".html") {
    return filename;
  }
  return `${filename}.html`;
}
export function escapeHtml(unsafe: string): string {
  if (typeof unsafe !== "string") {
    return String(unsafe);
  }
  return unsafe.replace(/[&<>"']/g, function (match: string): string {
    const escapeMap: { [key: string]: string } = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return escapeMap[match] || match;
  });
}
export function formatDateLocal(dateInput: Date | string | undefined | null): string {
  if (!dateInput) return "N/A";
  try {
    const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
    if (isNaN(date.getTime())) {
      return "N/A";
    }
    const options: Intl.DateTimeFormatOptions = {
      year: "numeric",
      month: "short",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    };
    return new Intl.DateTimeFormat("en-US", options).format(date);
  } catch (e) {
    return "N/A";
  }
}

type SuiteAndTitle = {
  hierarchy: string; // full path joined
  topLevelSuite: string; // first suite
  parentSuite: string; // last suite before title
};

export function extractSuites(titlePath: string[]): SuiteAndTitle {
  const tagPattern = /@[\w]+/g;
  const suiteParts =
    titlePath.length > 4
      ? titlePath
          .slice(3, titlePath.length - 1)
          .map((p) => (p ?? "").replace(tagPattern, "").trim())
      : [];
  return {
    hierarchy: suiteParts.join(" > "), // full hierarchy
    topLevelSuite: suiteParts[0] ?? "", // first suite
    parentSuite: suiteParts[suiteParts.length - 1] ?? "", // last suite
  };
}
