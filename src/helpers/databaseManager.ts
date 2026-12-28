import { Database, open } from "sqlite";
import sqlite3 from "sqlite3";
import { TestResultData } from "../types/testResults";

export class DatabaseManager {
  private db: Database | null = null;

  async initialize(dbPath: string): Promise<void> {
    try {
      this.db = await open({
        filename: dbPath,
        driver: sqlite3.Database,
      });

      await this.configurePragmas(dbPath);
      await this.createTables();
      await this.createIndexes();
    } catch (error) {
      console.error("OrtoniReport: Error initializing database:", error);
    }
  }

  private async configurePragmas(dbPath: string): Promise<void> {
    if (!this.db) return;
    try {
      const isMemory = dbPath === ":memory:";
      await this.db.exec(`
        ${isMemory ? "" : "PRAGMA journal_mode = WAL;"}
        PRAGMA synchronous = NORMAL;
        PRAGMA temp_store = MEMORY;
        PRAGMA cache_size = -16000;
      `);
    } catch (error) {
      console.warn("OrtoniReport: Failed to apply SQLite PRAGMAs:", error);
    }
  }

  private async createTables(): Promise<void> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return;
    }

    try {
      await this.db.exec(`
        CREATE TABLE IF NOT EXISTS test_runs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          run_date TEXT
        );

        CREATE TABLE IF NOT EXISTS test_results (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          run_id INTEGER,
          test_id TEXT,
          status TEXT,
          duration INTEGER, -- store duration as raw ms
          FOREIGN KEY (run_id) REFERENCES test_runs (id)
        );
      `);
    } catch (error) {
      console.error("OrtoniReport: Error creating tables:", error);
    }
  }

  private async createIndexes(): Promise<void> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return;
    }

    try {
      await this.db.exec(`
        CREATE INDEX IF NOT EXISTS idx_test_id ON test_results (test_id);
        CREATE INDEX IF NOT EXISTS idx_run_id ON test_results (run_id);
        CREATE INDEX IF NOT EXISTS idx_test_id_id ON test_results (test_id, id DESC);
        CREATE INDEX IF NOT EXISTS idx_status_duration ON test_results (status, duration);
        CREATE INDEX IF NOT EXISTS idx_test_id_status ON test_results (test_id, status);
      `);
    } catch (error) {
      console.error("OrtoniReport: Error creating indexes:", error);
    }
  }

  async saveTestRun(): Promise<number | null> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return null;
    }

    try {
      const runDate = new Date().toISOString();
      const { lastID } = await this.db.run(
        `
        INSERT INTO test_runs (run_date)
        VALUES (?)
      `,
        [runDate]
      );

      return lastID!;
    } catch (error) {
      console.error("OrtoniReport: Error saving test run:", error);
      return null;
    }
  }

  async saveTestResults(
    runId: number,
    results: TestResultData[]
  ): Promise<void> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return;
    }

    let stmt: Awaited<ReturnType<Database["prepare"]>> | undefined;
    try {
      await this.db.exec("BEGIN TRANSACTION;");

      stmt = await this.db.prepare(`
        INSERT INTO test_results (run_id, test_id, status, duration)
        VALUES (?, ?, ?, ?)
      `);

      for (const result of results) {
        await stmt.run([
          runId,
          `${result.filePath}:${result.projectName}:${result.title}`,
          result.status,
          result.duration, // store raw ms
        ]);
      }

      await stmt.finalize();
      stmt = undefined;
      await this.db.exec("COMMIT;");
    } catch (error) {
      if (stmt) {
        try {
          await stmt.finalize();
        } catch {
          // ignore finalize error during rollback
        }
      }
      try {
        await this.db.exec("ROLLBACK;");
      } catch {
        // ignore rollback error if transaction wasn't active
      }
      console.error("OrtoniReport: Error saving test results:", error);
    }
  }

  async getTestHistories(
    testIds: string[],
    limit: number = 25
  ): Promise<Map<string, { status: string; duration: number; run_date: string }[]>> {
    const historyMap = new Map<
      string,
      { status: string; duration: number; run_date: string }[]
    >();
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return historyMap;
    }

    const uniqueIds = Array.from(new Set(testIds));
    if (uniqueIds.length === 0) return historyMap;

    const CHUNK_SIZE = 400;
    try {
      for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
        const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
        const placeholders = chunk.map(() => "?").join(",");
        const rows = await this.db.all<
          {
            test_id: string;
            status: string;
            duration: number;
            run_date: string;
          }[]
        >(
          `
          SELECT test_id, status, duration, run_date
          FROM (
            SELECT
              tr.test_id,
              tr.status,
              tr.duration,
              trun.run_date,
              ROW_NUMBER() OVER (
                PARTITION BY tr.test_id
                ORDER BY datetime(trun.run_date) DESC, tr.id DESC
              ) AS rn
            FROM test_results tr
            JOIN test_runs trun ON tr.run_id = trun.id
            WHERE tr.test_id IN (${placeholders})
          )
          WHERE rn <= ?
          ORDER BY test_id, rn DESC
        `,
          [...chunk, limit]
        );

        for (const row of rows) {
          let list = historyMap.get(row.test_id);
          if (!list) {
            list = [];
            historyMap.set(row.test_id, list);
          }
          list.push({
            status: row.status,
            duration: row.duration,
            run_date: row.run_date,
          });
        }
      }
      return historyMap;
    } catch (error) {
      console.error("OrtoniReport: Error getting batched test histories:", error);
      return historyMap;
    }
  }

  async getTestHistory(testId: string, limit: number = 25): Promise<any[]> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return [];
    }

    try {
      const rows = await this.db.all(
        `
        SELECT tr.status, tr.duration, trun.run_date
        FROM test_results tr
        JOIN test_runs trun ON tr.run_id = trun.id
        WHERE tr.test_id = ?
        ORDER BY datetime(trun.run_date) DESC, tr.id DESC
        LIMIT ?
      `,
        [testId, limit]
      );

      return rows.reverse().map((result) => ({
        ...result,
        run_date: result.run_date, // Return raw ISO string to avoid parsing issues in browser
      }));
    } catch (error) {
      console.error("OrtoniReport: Error getting test history:", error);
      return [];
    }
  }

  async pruneHistory(retention?: {
    maxRuns?: number;
    maxAgeDays?: number;
  }): Promise<number> {
    if (!this.db || !retention) return 0;

    const { maxRuns, maxAgeDays } = retention;
    const hasMaxRuns =
      typeof maxRuns === "number" && Number.isFinite(maxRuns) && maxRuns > 0;
    const hasMaxAgeDays =
      typeof maxAgeDays === "number" &&
      Number.isFinite(maxAgeDays) &&
      maxAgeDays > 0;

    if (!hasMaxRuns && !hasMaxAgeDays) return 0;

    let deletedRuns = 0;
    try {
      await this.db.exec("BEGIN TRANSACTION;");

      if (hasMaxAgeDays) {
        const cutoffIso = new Date(
          Date.now() - Math.floor(maxAgeDays) * 24 * 60 * 60 * 1000
        ).toISOString();
        const ageResult = await this.db.run(
          `DELETE FROM test_runs WHERE run_date < ?`,
          [cutoffIso]
        );
        deletedRuns += ageResult.changes ?? 0;
      }

      if (hasMaxRuns) {
        const keepCount = Math.floor(maxRuns);
        const countResult = await this.db.run(
          `
          DELETE FROM test_runs
          WHERE id NOT IN (
            SELECT id FROM test_runs
            ORDER BY id DESC
            LIMIT ?
          )
        `,
          [keepCount]
        );
        deletedRuns += countResult.changes ?? 0;
      }

      if (deletedRuns > 0) {
        await this.db.run(
          `DELETE FROM test_results WHERE run_id NOT IN (SELECT id FROM test_runs)`
        );
      }

      await this.db.exec("COMMIT;");
      return deletedRuns;
    } catch (error) {
      try {
        await this.db.exec("ROLLBACK;");
      } catch {
        // ignore rollback error if transaction wasn't active
      }
      console.error("OrtoniReport: Error pruning test history:", error);
      return 0;
    }
  }

  async close(): Promise<void> {
    if (this.db) {
      try {
        await this.db.close();
      } catch (error) {
        console.error("OrtoniReport: Error closing database:", error);
      } finally {
        this.db = null;
      }
    }
  }

  async getSummaryData(): Promise<{
    totalRuns: number;
    totalTests: number;
    passed: number;
    failed: number;
    passRate: number;
    avgDuration: number;
  }> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return {
        totalRuns: 0,
        totalTests: 0,
        passed: 0,
        failed: 0,
        passRate: 0,
        avgDuration: 0,
      };
    }

    try {
      const summary = await this.db.get(`
      SELECT
        (SELECT COUNT(*) FROM test_runs) as totalRuns,
        (SELECT COUNT(*) FROM test_results) as totalTests,
        (SELECT COUNT(*) FROM test_results WHERE status = 'passed') as passed,
        (SELECT COUNT(*) FROM test_results WHERE status = 'failed') as failed,
        (SELECT AVG(duration) FROM test_results) as avgDuration
    `);

      const passRate = summary.totalTests
        ? ((summary.passed / summary.totalTests) * 100).toFixed(2)
        : 0;

      return {
        totalRuns: summary.totalRuns,
        totalTests: summary.totalTests,
        passed: summary.passed,
        failed: summary.failed,
        passRate: parseFloat(passRate.toString()),
        avgDuration: Math.round(summary.avgDuration || 0), // raw ms avg
      };
    } catch (error) {
      console.error("OrtoniReport: Error getting summary data:", error);
      return {
        totalRuns: 0,
        totalTests: 0,
        passed: 0,
        failed: 0,
        passRate: 0,
        avgDuration: 0,
      };
    }
  }

  async getTrends(
    limit = 100
  ): Promise<
    { run_date: string; passed: number; failed: number; avg_duration: number }[]
  > {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return [];
    }

    try {
      const rows = await this.db.all(
        `
      SELECT trun.run_date,
        SUM(CASE WHEN tr.status = 'passed' THEN 1 ELSE 0 END) AS passed,
        SUM(CASE WHEN tr.status = 'failed' THEN 1 ELSE 0 END) AS failed,
        AVG(tr.duration) AS avg_duration
      FROM test_results tr
      JOIN test_runs trun ON tr.run_id = trun.id
      GROUP BY trun.run_date
      ORDER BY trun.run_date DESC
      LIMIT ?
    `,
        [limit]
      );

      return rows.reverse().map((row) => ({
        ...row,
        run_date: row.run_date, // Return raw ISO string for chart compatibility
        avg_duration: Math.round(row.avg_duration || 0), // raw ms avg
      }));
    } catch (error) {
      console.error("OrtoniReport: Error getting trends data:", error);
      return [];
    }
  }

  async getFlakyTests(
    limit = 10
  ): Promise<
    { test_id: string; total: number; flaky: number; avg_duration: number }[]
  > {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return [];
    }

    try {
      return await this.db.all(
        `
      SELECT
        test_id,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'flaky' THEN 1 ELSE 0 END) AS flaky,
        AVG(duration) AS avg_duration
      FROM test_results
      GROUP BY test_id
      HAVING flaky > 0
      ORDER BY flaky DESC
      LIMIT ?
    `,
        [limit]
      );
    } catch (error) {
      console.error("OrtoniReport: Error getting flaky tests:", error);
      return [];
    }
  }

  async getSlowTests(
    limit = 10
  ): Promise<{ test_id: string; avg_duration: number }[]> {
    if (!this.db) {
      console.error("OrtoniReport: Database not initialized");
      return [];
    }

    try {
      const rows = await this.db.all(
        `
      SELECT
        test_id,
        AVG(duration) AS avg_duration
      FROM test_results
      GROUP BY test_id
      ORDER BY avg_duration DESC
      LIMIT ?
    `,
        [limit]
      );

      return rows.map((row) => ({
        test_id: row.test_id,
        avg_duration: Math.round(row.avg_duration || 0), // raw ms avg
      }));
    } catch (error) {
      console.error("OrtoniReport: Error getting slow tests:", error);
      return [];
    }
  }
}
