#!/usr/bin/env node

import { program } from "commander";
import * as fs from "fs";
import * as path from "path";
import { mergeAllData } from "./mergeData";
import { startReportServer } from "./utils/expressServer";

function getPackageVersion(): string {
  const candidates = [
    path.resolve(__dirname, "../package.json"),
    path.resolve(process.cwd(), "package.json"),
  ];
  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) {
        const pkg = JSON.parse(fs.readFileSync(candidate, "utf-8"));
        if (pkg?.version) return String(pkg.version);
      }
    } catch {
      // ignore and try next candidate
    }
  }
  return "4.10.2";
}

program.version(getPackageVersion()).description("Ortoni Report - CLI");

program
  .command("show-report")
  .description("Open Ortoni Report")
  .option(
    "-d, --dir <path>",
    "Path to the folder containing the report",
    "ortoni-report"
  )
  .option(
    "-f, --file <filename>",
    "Name of the report file",
    "ortoni-report.html"
  )
  .option("-p, --port <port>", "Port to run the server", "2004")
  .option(
    "-H, --host <host>",
    "Host interface to bind the server to",
    "127.0.0.1"
  )
  .action((options) => {
    const projectRoot = process.cwd();
    const folderPath = path.resolve(projectRoot, options.dir);
    const filePath = path.resolve(folderPath, options.file);
    const port = parseInt(options.port) || 2004;

    if (!fs.existsSync(filePath)) {
      console.error(
        `❌ Error: The file "${filePath}" does not exist in "${folderPath}".`
      );
      process.exit(1);
    }
    startReportServer(
      folderPath,
      path.basename(filePath),
      port,
      "always",
      10,
      options.host
    );
  });

program
  .command("merge-report")
  .description("Merge sharded reports into one final report")
  .option(
    "-d, --dir <path>",
    "Path to the folder containing shard files",
    "ortoni-report"
  )
  .option("-f, --file <filename>", "Output report file", "ortoni-report.html")
  .option("-s, --save-history", "Save report history", false)
  .action(async (options) => {
    await mergeAllData({
      dir: options.dir,
      file: options.file,
      saveHistory: options.saveHistory,
    });
  });

program.parse(process.argv);
