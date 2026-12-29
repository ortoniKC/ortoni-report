import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

const repoRoot = process.cwd();
const compiledDir = fs.mkdtempSync(path.join(os.tmpdir(), "ortoni-unit-"));

function loadTsModule(relPath) {
  const entry = path.join(repoRoot, relPath);
  const outFile = path.join(
    compiledDir,
    relPath.replace(/[/\\]/g, "_").replace(/\.ts$/, ".cjs")
  );
  if (!fs.existsSync(outFile)) {
    buildSync({
      entryPoints: [entry],
      outfile: outFile,
      bundle: true,
      platform: "node",
      format: "cjs",
      target: "node20",
      external: [
        "@playwright/test",
        "playwright-core",
        "sqlite",
        "sqlite3",
        "express",
        "ansi-to-html",
        "commander",
        "marked",
      ],
    });
  }
  const req = createRequire(path.join(repoRoot, "package.json"));
  return req(outFile);
}

test.after(() => {
  fs.rmSync(compiledDir, { recursive: true, force: true });
});

test("escapeHtml escapes all five HTML special characters including '>'", () => {
  const { escapeHtml } = loadTsModule("src/utils/utils.ts");
  assert.equal(
    escapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#039;y&#039;)&lt;/script&gt;"
  );
  assert.equal(escapeHtml(123), "123");
});

test("ensureHtmlExtension and extractSuites handle edge cases", () => {
  const { ensureHtmlExtension, extractSuites } = loadTsModule("src/utils/utils.ts");
  assert.equal(ensureHtmlExtension("report"), "report.html");
  assert.equal(ensureHtmlExtension("report.HTML"), "report.HTML");
  assert.deepEqual(extractSuites(["", "chromium", "a.spec.ts", "test title"]), {
    hierarchy: "",
    topLevelSuite: "",
    parentSuite: "",
  });
  assert.deepEqual(
    extractSuites(["", "chromium", "a.spec.ts", "Suite A @smoke", "Sub B", "test"]),
    {
      hierarchy: "Suite A > Sub B",
      topLevelSuite: "Suite A",
      parentSuite: "Sub B",
    }
  );
});

test("TestResultProcessor guards missing suite level and processes attachments", async () => {
  const { TestResultProcessor } = loadTsModule("src/helpers/resultProcessor.ts");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ortoni-proc-"));
  try {
    const processor = new TestResultProcessor(tmpDir);
    const projectSet = new Set();
    const pending = [];
    const fakeTest = {
      id: "test-1",
      title: "my test @fast",
      titlePath: () => ["", "chromium", "tests/sample.spec.ts", "my test @fast"],
      location: { file: "tests/sample.spec.ts", line: 10, column: 3 },
      annotations: [],
      tags: ["@fast"],
      outcome: () => "expected",
    };
    const fakeResult = {
      status: "passed",
      retry: 0,
      duration: 42,
      errors: [],
      steps: [],
      stdout: ["hello <world> $&"],
      stderr: [],
      attachments: [
        {
          name: "error-context",
          contentType: "text/markdown",
          body: Buffer.from("# Context\nDetails"),
        },
      ],
    };
    const data = processor.processTestResult(
      fakeTest,
      fakeResult,
      projectSet,
      { folderPath: tmpDir },
      pending
    );
    await Promise.all(pending);

    assert.equal(data.title, "my test");
    assert.equal(data.projectName, "chromium");
    assert.equal(data.filePath, "sample.spec.ts");
    assert.ok(data.markdownPath?.endsWith(".html"));
    assert.ok(fs.existsSync(path.join(tmpDir, data.markdownPath)));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("FileManager.writeReportFile prevents </script> breakout and $ pattern corruption", async () => {
  const { FileManager } = loadTsModule("src/helpers/fileManager.ts");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ortoni-fm-"));
  const origCwd = process.cwd();
  try {
    fs.mkdirSync(path.join(tmpDir, "dist"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "dist", "index.html"),
      "<html><script>window.__DATA__ = __ORTONI_TEST_REPORTDATA__;</script></html>",
      "utf-8"
    );
    process.chdir(tmpDir);
    const fm = new FileManager("report-out");
    const payload = { logs: "</script><script>alert(1)</script> $& $1 $'" };
    const outPath = await fm.writeReportFile("out.html", payload);
    const html = fs.readFileSync(outPath, "utf-8");

    assert.ok(!html.includes("</script><script>alert(1)</script>"));
    assert.ok(html.includes("\\u003c/script>"));
    assert.ok(html.includes("$& $1 $'"));
  } finally {
    process.chdir(origCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("DatabaseManager batched getTestHistories matches getTestHistory", async () => {
  const { DatabaseManager } = loadTsModule("src/helpers/databaseManager.ts");
  const db = new DatabaseManager();
  await db.initialize(":memory:");
  try {
    for (let i = 0; i < 3; i++) {
      const runId = await db.saveTestRun();
      await db.saveTestResults(runId, [
        {
          filePath: "a.spec.ts",
          projectName: "chromium",
          title: "test one",
          status: i === 1 ? "failed" : "passed",
          duration: 100 + i,
        },
        {
          filePath: "b.spec.ts",
          projectName: "firefox",
          title: "test two",
          status: "flaky",
          duration: 200 + i,
        },
      ]);
    }

    const id1 = "a.spec.ts:chromium:test one";
    const id2 = "b.spec.ts:firefox:test two";
    const batched = await db.getTestHistories([id1, id2, "missing:id"], 2);
    const single1 = await db.getTestHistory(id1, 2);
    const single2 = await db.getTestHistory(id2, 2);

    assert.deepEqual(batched.get(id1), single1);
    assert.deepEqual(batched.get(id2), single2);
    assert.equal(batched.get("missing:id"), undefined);
  } finally {
    await db.close();
  }
});

test("HTMLGenerator aggregates counts, deduplicates retries, and fetches batched histories", async () => {
  const { HTMLGenerator } = loadTsModule("src/helpers/HTMLGenerator.ts");
  const { DatabaseManager } = loadTsModule("src/helpers/databaseManager.ts");
  const db = new DatabaseManager();
  await db.initialize(":memory:");
  try {
    const runId = await db.saveTestRun();
    const results = [
      {
        key: "k1",
        filePath: "a.spec.ts",
        projectName: "chromium",
        suite: "Suite",
        title: "t1",
        status: "failed",
        retryAttemptCount: 0,
        duration: 50,
        testTags: ["@smoke"],
      },
      {
        key: "k1",
        filePath: "a.spec.ts",
        projectName: "chromium",
        suite: "Suite",
        title: "t1",
        status: "flaky",
        retryAttemptCount: 1,
        duration: 60,
        testTags: ["@smoke"],
      },
      {
        key: "k2",
        filePath: "a.spec.ts",
        projectName: "firefox",
        suite: "Suite",
        title: "t2",
        status: "skipped",
        retryAttemptCount: 0,
        duration: 0,
        testTags: [],
      },
    ];
    await db.saveTestResults(runId, results);

    const gen = new HTMLGenerator({ projectName: "Demo", testType: "E2E" }, db);
    const report = await gen.generateFinalReport(
      results.filter((r) => r.status !== "skipped"),
      110,
      results,
      new Set(["chromium", "firefox"])
    );

    assert.equal(report.summary.overAllResult.flaky, 1);
    assert.equal(report.summary.overAllResult.fail, 0);
    assert.equal(report.summary.overAllResult.skip, 1);
    assert.equal(report.summary.overAllResult.retry, 1);
    assert.equal(report.summary.successRate, "100.00");
    assert.equal(report.testResult.testHistories.length, 2);
    assert.equal(report.testResult.testHistories[0].history.length, 2);
  } finally {
    await db.close();
  }
});

test("mergeAllData preserves testType, normalizes .html, and closes DB", async () => {
  const { mergeAllData } = loadTsModule("src/mergeData.ts");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ortoni-merge-"));
  const origCwd = process.cwd();
  try {
    fs.mkdirSync(path.join(tmpDir, "dist"), { recursive: true });
    fs.writeFileSync(
      path.join(tmpDir, "dist", "index.html"),
      "<html><script>window.__DATA__ = __ORTONI_TEST_REPORTDATA__;</script></html>",
      "utf-8"
    );
    const shardDir = path.join(tmpDir, "shards");
    fs.mkdirSync(shardDir, { recursive: true });
    fs.writeFileSync(
      path.join(shardDir, "ortoni-shard-1-of-2.json"),
      JSON.stringify({
        totalDuration: 100,
        projectSet: ["chromium"],
        userConfig: { projectName: "App", type: "Regression", title: "Merged" },
        userMeta: { meta: { Env: "CI" } },
        results: [
          {
            key: "k1",
            filePath: "a.spec.ts",
            projectName: "chromium",
            suite: "S1",
            title: "t1",
            status: "passed",
            retryAttemptCount: 0,
            duration: 100,
            testTags: [],
          },
        ],
      })
    );
    fs.writeFileSync(
      path.join(shardDir, "ortoni-shard-2-of-2.json"),
      JSON.stringify({
        totalDuration: 150,
        projectSet: ["firefox"],
        results: [
          {
            key: "k2",
            filePath: "b.spec.ts",
            projectName: "firefox",
            suite: "S2",
            title: "t2",
            status: "failed",
            retryAttemptCount: 0,
            duration: 150,
            testTags: [],
          },
        ],
      })
    );

    process.chdir(tmpDir);
    await mergeAllData({ dir: "shards", file: "final-report", saveHistory: true });

    const outHtmlPath = path.join(tmpDir, "shards", "final-report.html");
    assert.ok(fs.existsSync(outHtmlPath));
    const html = fs.readFileSync(outHtmlPath, "utf-8");
    assert.ok(html.includes('"type":"Regression"'));
    assert.ok(html.includes('"totalDuration":250'));
  } finally {
    process.chdir(origCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test("isBlockedReportAsset blocks internal sqlite and shard files", () => {
  const { isBlockedReportAsset } = loadTsModule("src/utils/expressServer.ts");
  assert.equal(isBlockedReportAsset("/ortoni-data-history.sqlite"), true);
  assert.equal(isBlockedReportAsset("/ortoni-data-history.sqlite-wal"), true);
  assert.equal(isBlockedReportAsset("/ortoni-data-history.sqlite-shm"), true);
  assert.equal(isBlockedReportAsset("/ortoni-data-history.sqlite-journal"), true);
  assert.equal(isBlockedReportAsset("/ortoni-shard-1-of-4.json"), true);
  assert.equal(isBlockedReportAsset("/nested/my%20db.sqlite"), true);
  assert.equal(isBlockedReportAsset("/ortoni-report.html"), false);
  assert.equal(isBlockedReportAsset("/ortoni-data/attachments/test.png"), false);
  assert.equal(isBlockedReportAsset("/trace/index.html"), false);
});

test("HTMLGenerator deduplicates testHistories entries across retries", async () => {
  const { HTMLGenerator } = loadTsModule("src/helpers/HTMLGenerator.ts");
  let requestedIds = [];
  const fakeDb = {
    async getTestHistories(ids) {
      requestedIds = ids;
      const map = new Map();
      for (const id of ids) {
        map.set(id, [{ status: "passed", duration: 10, run_date: "2026-01-01T00:00:00.000Z" }]);
      }
      return map;
    },
  };
  const generator = new HTMLGenerator({ title: "Dedup" }, fakeDb);
  const attempts = [
    {
      key: "k1",
      filePath: "login.spec.ts",
      projectName: "chromium",
      suite: "Auth",
      title: "logs in",
      status: "failed",
      retryAttemptCount: 0,
      duration: 50,
      testTags: [],
    },
    {
      key: "k1",
      filePath: "login.spec.ts",
      projectName: "chromium",
      suite: "Auth",
      title: "logs in",
      status: "flaky",
      retryAttemptCount: 1,
      duration: 40,
      testTags: [],
    },
  ];
  const report = await generator.generateFinalReport(
    attempts,
    90,
    attempts,
    new Set(["chromium"])
  );
  assert.deepEqual(requestedIds, ["login.spec.ts:chromium:logs in"]);
  assert.equal(report.testResult.testHistories.length, 1);
  assert.equal(report.testResult.testHistories[0].testId, "login.spec.ts:chromium:logs in");
});

test("DatabaseManager.pruneHistory enforces maxRuns while staying unlimited by default", async () => {
  const { DatabaseManager } = loadTsModule("src/helpers/databaseManager.ts");
  const db = new DatabaseManager();
  await db.initialize(":memory:");
  try {
    for (let i = 0; i < 4; i++) {
      const runId = await db.saveTestRun();
      await db.saveTestResults(runId, [
        {
          filePath: "a.spec.ts",
          projectName: "chromium",
          title: "test 1",
          status: "passed",
          duration: 100 + i,
        },
      ]);
    }
    assert.equal(await db.pruneHistory(undefined), 0);
    assert.equal(await db.pruneHistory({ maxAgeDays: 0.5 }), 0);
    assert.equal((await db.getSummaryData()).totalRuns, 4);

    const deleted = await db.pruneHistory({ maxRuns: 2 });
    assert.equal(deleted, 2);
    const summary = await db.getSummaryData();
    assert.equal(summary.totalRuns, 2);
    assert.equal(summary.totalTests, 2);
  } finally {
    await db.close();
  }
});

