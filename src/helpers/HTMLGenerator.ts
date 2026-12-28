import { TestResultData } from "../types/testResults";
import { groupResults } from "../utils/groupProjects";
import { OrtoniReportConfig } from "../types/reporterConfig";
import { formatDateLocal } from "../utils/utils";
import { DatabaseManager } from "./databaseManager";

export class HTMLGenerator {
  private ortoniConfig: OrtoniReportConfig;
  private dbManager?: DatabaseManager;

  constructor(ortoniConfig: OrtoniReportConfig, dbManager?: DatabaseManager) {
    this.ortoniConfig = ortoniConfig;
    this.dbManager = dbManager; // may be undefined in CI or when saveHistory=false
  }

  async generateFinalReport(
    filteredResults: TestResultData[],
    totalDuration: number,
    results: TestResultData[],
    projectSet: Set<string>
  ) {
    const data = await this.prepareReportData(
      filteredResults,
      totalDuration,
      results,
      projectSet
    );
    return data;
  }

  /**
   * Return safe analytics/report data.
   * If no dbManager is provided, return empty defaults and a note explaining why.
   */
  async getReportData() {
    const emptySummary = {
      totalRuns: 0,
      totalTests: 0,
      passed: 0,
      failed: 0,
      passRate: 0,
      avgDuration: 0,
    };

    if (!this.dbManager) {
      return {
        summary: emptySummary,
        trends: [],
        flakyTests: [],
        slowTests: [],
        note: "Test history/trends are unavailable (saveHistory disabled or DB not initialized).",
      };
    }

    try {
      const [summary, trends, flakyTests, slowTests] = await Promise.all([
        this.dbManager.getSummaryData
          ? this.dbManager.getSummaryData()
          : Promise.resolve(emptySummary),
        this.dbManager.getTrends
          ? this.dbManager.getTrends()
          : Promise.resolve([]),
        this.dbManager.getFlakyTests
          ? this.dbManager.getFlakyTests()
          : Promise.resolve([]),
        this.dbManager.getSlowTests
          ? this.dbManager.getSlowTests()
          : Promise.resolve([]),
      ]);

      return {
        summary: summary ?? emptySummary,
        trends: Array.isArray(trends) ? trends : [],
        flakyTests: flakyTests ?? [],
        slowTests: slowTests ?? [],
      };
    } catch (err) {
      console.warn(
        "HTMLGenerator: failed to read analytics from DB, continuing without history.",
        err
      );
      return {
        summary: emptySummary,
        trends: [],
        flakyTests: [],
        slowTests: [],
        note: "Test history/trends could not be loaded due to a DB error.",
      };
    }
  }

  private async prepareReportData(
    filteredResults: TestResultData[],
    totalDuration: number,
    results: TestResultData[],
    projectSet: Set<string>
  ) {
    // Deduplicate results by testId, keeping the one with the highest retry count (final outcome)
    const uniqueResults = new Map<string, TestResultData>();
    for (const result of filteredResults) {
      const existing = uniqueResults.get(result.key);
      if (!existing || result.retryAttemptCount > existing.retryAttemptCount) {
        uniqueResults.set(result.key, result);
      }
    }
    const finalResults = Array.from(uniqueResults.values());

    let totalTestsCount = 0;
    let passedTestsCount = 0;
    let flakyTestsCount = 0;
    let failedTestsCount = 0;
    let retryTestsCount = 0;

    for (const r of finalResults) {
      if (r.status !== "skipped") {
        totalTestsCount++;
      }
      if (r.status === "passed") {
        passedTestsCount++;
      } else if (r.status === "flaky") {
        flakyTestsCount++;
      } else if (r.status === "failed" || r.status === "timedOut") {
        failedTestsCount++;
      }
      retryTestsCount += r.retryAttemptCount || 0;
    }

    const successRate =
      totalTestsCount === 0
        ? "0.00"
        : (
            ((passedTestsCount + flakyTestsCount) / totalTestsCount) *
            100
          ).toFixed(2);

    const allTags = new Set<string>();
    let skippedTestsCount = 0;
    const uniqueTestIds = new Set<string>();
    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      if (result.status === "skipped") {
        skippedTestsCount++;
      }
      if (result.testTags) {
        for (const tag of result.testTags) {
          allTags.add(tag);
        }
      }
      uniqueTestIds.add(`${result.filePath}:${result.projectName}:${result.title}`);
    }
    const testIds = Array.from(uniqueTestIds);

    const projectResults = this.calculateProjectResults(
      finalResults,
      projectSet
    );
    const lastRunDate = formatDateLocal(new Date());

    // Fetch per-test histories in a single batched query when supported
    let testHistories: { testId: string; history: any[] }[];
    if (!this.dbManager) {
      testHistories = testIds.map((testId) => ({ testId, history: [] }));
    } else if (typeof this.dbManager.getTestHistories === "function") {
      try {
        const historyMap = await this.dbManager.getTestHistories(testIds);
        testHistories = testIds.map((testId) => ({
          testId,
          history: historyMap.get(testId) ?? [],
        }));
      } catch (err) {
        console.warn("HTMLGenerator: failed to read batched test histories", err);
        testHistories = testIds.map((testId) => ({ testId, history: [] }));
      }
    } else if (typeof this.dbManager.getTestHistory === "function") {
      testHistories = await Promise.all(
        testIds.map(async (testId) => {
          try {
            const history = await this.dbManager!.getTestHistory(testId);
            return { testId, history: history ?? [] };
          } catch (err) {
            console.warn(
              `HTMLGenerator: failed to read history for ${testId}`,
              err
            );
            return { testId, history: [] };
          }
        })
      );
    } else {
      testHistories = testIds.map((testId) => ({ testId, history: [] }));
    }

    // Fetch analytics/reportData using the safe getter (this will handle missing DB)
    const reportData = await this.getReportData();

    return {
      summary: {
        overAllResult: {
          pass: passedTestsCount,
          fail: failedTestsCount,
          skip: skippedTestsCount,
          retry: retryTestsCount,
          flaky: flakyTestsCount,
          total: passedTestsCount + failedTestsCount,
        },
        successRate,
        lastRunDate,
        totalDuration,
        stats: this.extractProjectStats(projectResults),
      },
      testResult: {
        tests: groupResults(this.ortoniConfig, results),
        testHistories,
        allTags: Array.from(allTags),
        set: Array.from(projectSet),
      },
      userConfig: {
        projectName: this.ortoniConfig.projectName,
        authorName: this.ortoniConfig.authorName,
        type: this.ortoniConfig.testType,
        title: this.ortoniConfig.title,
      },
      userMeta: {
        meta: this.ortoniConfig.meta,
      },
      preferences: {
        logo: this.ortoniConfig.logo || undefined,
      },
      analytics: {
        reportData: reportData,
      },
    };
  }

  private calculateProjectResults(
    results: TestResultData[],
    projectSet: Set<string>
  ) {
    const projectMap = new Map<
      string,
      {
        passedTests: number;
        failedTests: number;
        skippedTests: number;
        retryTests: number;
        flakyTests: number;
      }
    >();

    for (const projectName of projectSet) {
      projectMap.set(projectName, {
        passedTests: 0,
        failedTests: 0,
        skippedTests: 0,
        retryTests: 0,
        flakyTests: 0,
      });
    }

    for (const r of results) {
      let stats = projectMap.get(r.projectName);
      if (!stats) {
        stats = {
          passedTests: 0,
          failedTests: 0,
          skippedTests: 0,
          retryTests: 0,
          flakyTests: 0,
        };
        projectMap.set(r.projectName, stats);
      }
      if (r.status === "passed") stats.passedTests++;
      else if (r.status === "failed" || r.status === "timedOut")
        stats.failedTests++;
      else if (r.status === "skipped") stats.skippedTests++;
      else if (r.status === "flaky") stats.flakyTests++;
      stats.retryTests += r.retryAttemptCount || 0;
    }

    return Array.from(projectSet).map((projectName) => {
      const stats = projectMap.get(projectName)!;
      return {
        projectName,
        passedTests: stats.passedTests,
        failedTests: stats.failedTests,
        skippedTests: stats.skippedTests,
        retryTests: stats.retryTests,
        flakyTests: stats.flakyTests,
        totalTests: stats.passedTests + stats.failedTests,
      };
    });
  }

  private extractProjectStats(
    projectResults: ReturnType<HTMLGenerator["calculateProjectResults"]>
  ) {
    return {
      projectNames: projectResults.map((result) => result.projectName),
      totalTests: projectResults.map((result) => result.totalTests),
      passedTests: projectResults.map((result) => result.passedTests),
      failedTests: projectResults.map((result) => result.failedTests),
      skippedTests: projectResults.map((result) => result.skippedTests),
      retryTests: projectResults.map((result) => result.retryTests),
      flakyTests: projectResults.map((result) => result.flakyTests),
    };
  }
}
