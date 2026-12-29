/**
 * Configuration options for OrtoniReport.
 */
export interface OrtoniReportConfig {
  /**
   * Open the report in local host (Trace viewer is accessible only in localhost)
   * @example "always"| "never"| "on-failure";
   * @default "never"
   */
  open?: "always" | "never" | "on-failure";
  /**
   * The title of the HTML report.
   * @example "Ortoni Playwright Test Report"
   */
  title?: string;
  /**
   * The name of the project.
   * @example "Ortoni Project"
   */
  projectName?: string;
  /**
   * The name of the author.
   * @example "Koushik Chatterjee"
   */
  authorName?: string;
  /**
   * The type of tests being run.
   * @example "Regression"
   */
  testType?: string;
  /**
   * If true, images will be encoded in base64.
   * Not recommended to use if many screenshots are present.
   * @default false
   * @example true
   */
  base64Image?: boolean;
  /**
   * The local relative of the logo image.
   * Recommended to keep within the report genrated folder.
   * @default "ortoni-report/logo.png"
   * @example "logo.png"
   */
  logo?: string;
  /**
   * The filename to the html report.
   * @example "index.html"
   * @default "ortoni-report.html"
   */
  filename?: string;
  /**
   * The folder name.
   * @example "report"
   * @default "ortoni-report"
   */
  folderPath?: string;
  /**
   * Port to connect
   * @example 3600
   */
  port?: number;
  /**
   * Display console logs?
   * @example boolean
   * @default true
   */
  stdIO?: boolean;

  /**
   * Metadata for the report. ['Test Cycle': 'Cycle 1', 'Test Environment':'QA', etc]
   * @example { "key": "value" } as string
   */
  meta?: Record<string, string>;

  /**
   * Save the history of the reports in a SQL file to be used in future reports.
   * The history file will be saved in the report folder.
   * @default true
   * @example false (to disable)
   */
  saveHistory?: boolean;

  /**
   * Group test results by project name inside each suite.
   * @default false
   */
  showProject?: boolean;

  /**
   * Optional retention policy for pruning old SQLite history runs.
   * Unlimited by default when omitted.
   */
  historyRetention?: {
    maxRuns?: number;
    maxAgeDays?: number;
  };
}
