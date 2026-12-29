import {
  Reporter,
  FullConfig,
  Suite,
  TestCase,
  TestResult,
  FullResult,
  TestError,
} from "@playwright/test/reporter";
import { FileManager } from "./helpers/fileManager";
import { HTMLGenerator } from "./helpers/HTMLGenerator";
import { TestResultProcessor } from "./helpers/resultProcessor";
import { ServerManager } from "./helpers/serverManager";
import { OrtoniReportConfig } from "./types/reporterConfig";
import { TestResultData } from "./types/testResults";
import { ensureHtmlExtension } from "./utils/utils";
import { DatabaseManager } from "./helpers/databaseManager";
import path from "path";
import { TraceMode } from "playwright/types/test";

export default class OrtoniReport implements Reporter {
  private testResultProcessor: TestResultProcessor;
  private fileManager: FileManager;
  private serverManager: ServerManager;
  private results: TestResultData[] = [];
  private projectSet = new Set<string>();
  private overAllStatus:
    | "failed"
    | "passed"
    | "interrupted"
    | "timedout"
    | undefined;
  private folderPath: string;
  private outputFilename: string;
  private outputPath: string | undefined;
  private dbManager: DatabaseManager;
  private shouldGenerateReport: boolean = true;
  private showConsoleLogs: boolean | undefined = true;
  private skipTraceViewer: boolean = false;
  private hasAnyTrace: boolean = false;
  private pendingAttachments: Promise<void>[] = [];
  private shardConfig:
    | {
        total: number;
        current: number;
      }
    | null
    | undefined;

  constructor(private ortoniConfig: OrtoniReportConfig = {}) {
    this.folderPath = ortoniConfig.folderPath || "ortoni-report";
    this.outputFilename = ensureHtmlExtension(
      ortoniConfig.filename || "ortoni-report.html"
    );
    this.dbManager = new DatabaseManager();
    this.fileManager = new FileManager(this.folderPath);
    this.serverManager = new ServerManager(ortoniConfig);
    this.testResultProcessor = new TestResultProcessor("");
    this.showConsoleLogs = ortoniConfig.stdIO !== false;
  }

  private reportsCount: number = 0;

  async onBegin(config: FullConfig, _suite: Suite) {
    this.skipTraceViewer = config.projects.every((project) => {
      const trace = project.use?.trace as TraceMode | undefined;
      return trace === undefined || trace === "off";
    });
    this.reportsCount = config.reporter.length;
    this.results = [];
    this.pendingAttachments = [];
    this.hasAnyTrace = false;
    this.testResultProcessor = new TestResultProcessor(config.rootDir);
    this.fileManager.ensureReportDirectory();
    if (this.ortoniConfig.saveHistory !== false) {
      await this.dbManager.initialize(
        path.join(this.folderPath, "ortoni-data-history.sqlite")
      );
    }
    this.shardConfig = config?.shard;
  }

  onStdOut(
    chunk: string | Buffer,
    _test: void | TestCase,
    _result: void | TestResult
  ): void {
    if (this.reportsCount == 1 && this.showConsoleLogs) {
      console.log(chunk.toString().trim());
    }
  }
  onTestEnd(test: TestCase, result: TestResult) {
    try {
      if (
        !this.hasAnyTrace &&
        result.attachments?.some((a) => a.name === "trace" && (a.path || a.body))
      ) {
        this.hasAnyTrace = true;
      }
      const testResult = this.testResultProcessor.processTestResult(
        test,
        result,
        this.projectSet,
        this.ortoniConfig,
        this.pendingAttachments
      );
      this.results.push(testResult);
    } catch (error) {
      console.error("Ortoni Report: Error processing test end:", error);
    }
  }

  printsToStdio(): boolean {
    return true;
  }

  onError(error: TestError): void {
    if (error.location === undefined) {
      this.shouldGenerateReport = false;
    }
  }

  async onEnd(result: FullResult) {
    try {
      this.overAllStatus = result.status;
      if (this.shouldGenerateReport || this.results.length > 0) {
        this.shouldGenerateReport = true;
        if (this.pendingAttachments.length > 0) {
          await Promise.allSettled(this.pendingAttachments);
        }
        const filteredResults = this.results.filter(
          (r) => r.status !== "skipped"
        );
        const totalDuration = result.duration;
        // ✅ If running in shard mode, write shard JSON instead of full HTML
        if (this.shardConfig && this.shardConfig.total > 1) {
          const shard = this.shardConfig;
          const shardFile = `ortoni-shard-${shard.current}-of-${shard.total}.json`;
          const shardData = {
            // status: result.status,
            totalDuration,
            results: this.results,
            projectSet: Array.from(this.projectSet),
            userConfig: {
              projectName: this.ortoniConfig.projectName,
              authorName: this.ortoniConfig.authorName,
              testType: this.ortoniConfig.testType,
              type: this.ortoniConfig.testType,
              title: this.ortoniConfig.title,
              saveHistory: this.ortoniConfig.saveHistory,
              showProject: this.ortoniConfig.showProject,
              logo: this.ortoniConfig.logo,
              base64Image: this.ortoniConfig.base64Image,
            },
            userMeta: {
              meta: this.ortoniConfig.meta,
            },
          };

          const shardFilePath = this.fileManager.writeRawFile(
            shardFile,
            shardData
          );
          console.info(`Ortoni Report: Shard data written to ${shardFilePath}`);
          this.shouldGenerateReport = false;
          return;
        }
        if (this.ortoniConfig.saveHistory !== false) {
          const runId = await this.dbManager.saveTestRun();
          if (runId !== null) {
            await this.dbManager.saveTestResults(runId, this.results);
            if (this.ortoniConfig.historyRetention) {
              await this.dbManager.pruneHistory(
                this.ortoniConfig.historyRetention
              );
            }
          } else {
            console.error("Ortoni Report: Error saving test run to database");
          }
        }
        const generator = new HTMLGenerator(
          this.ortoniConfig,
          this.ortoniConfig.saveHistory !== false ? this.dbManager : undefined
        );
        const finalReportData = await generator.generateFinalReport(
          filteredResults,
          totalDuration,
          this.results,
          this.projectSet
        );
        this.outputPath = await this.fileManager.writeReportFile(
          this.outputFilename,
          finalReportData
        );
      } else {
        console.error(
          "Ortoni Report: Report generation skipped due to error in Playwright worker!"
        );
      }
    } catch (error) {
      this.shouldGenerateReport = false;
      console.error("Ortoni Report: Error generating report:", error);
    }
  }

  async onExit() {
    try {
      await this.dbManager.close();
      if (this.shouldGenerateReport) {
        this.fileManager.copyTraceViewerAssets(
          this.skipTraceViewer || !this.hasAnyTrace
        );
        console.info(`Ortoni Report generated at ${this.outputPath}`);
        await this.serverManager.startServer(
          this.folderPath,
          this.outputFilename,
          this.overAllStatus
        );
      }
    } catch (error) {
      console.error("Ortoni Report: Error in onExit:", error);
    }
  }
}

export { OrtoniReport };
export { OrtoniReportConfig };
