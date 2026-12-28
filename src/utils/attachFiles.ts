import { TestResult } from "@playwright/test/reporter";
import path from "path";
import fs from "fs";
import { marked } from "marked";
import { TestResultData } from "../types/testResults";
import { OrtoniReportConfig } from "../types/reporterConfig";

export async function attachFiles(
  subFolder: string,
  result: TestResult,
  testResult: TestResultData,
  config: OrtoniReportConfig
): Promise<void> {
  testResult.screenshots = [];
  testResult.videoPath = [];

  if (!result.attachments || result.attachments.length === 0) return;

  const folderPath = config.folderPath || "ortoni-report";
  const attachmentsFolder = path.join(
    folderPath,
    "ortoni-data",
    "attachments",
    subFolder
  );

  const { base64Image } = config;
  let dirCreated = false;
  const ensureAttachmentsDir = async () => {
    if (!dirCreated) {
      await fs.promises.mkdir(attachmentsFolder, { recursive: true });
      dirCreated = true;
    }
  };

  const tasks = result.attachments.map(async (attachment) => {
    const { contentType, name, path: attachmentPath, body } = attachment;
    if (!attachmentPath && !body) return;

    const fileName = attachmentPath
      ? path.basename(attachmentPath)
      : `${name}.${getFileExtension(contentType)}`;
    const relativePath = path.join(
      "ortoni-data",
      "attachments",
      subFolder,
      fileName
    );
    const fullPath = path.join(attachmentsFolder, fileName);

    if (contentType === "image/png") {
      await handleImage(
        attachmentPath,
        body,
        base64Image,
        fullPath,
        relativePath,
        testResult,
        ensureAttachmentsDir
      );
    } else if (name === "video") {
      await handleBinaryAttachment(
        attachmentPath,
        fullPath,
        relativePath,
        "videoPath",
        testResult,
        ensureAttachmentsDir
      );
    } else if (name === "trace") {
      await handleBinaryAttachment(
        attachmentPath,
        fullPath,
        relativePath,
        "tracePath",
        testResult,
        ensureAttachmentsDir
      );
    } else if (name === "error-context") {
      await handleMarkdownAttachment(
        attachmentPath,
        body,
        fullPath,
        relativePath,
        testResult,
        ensureAttachmentsDir
      );
    }
  });

  await Promise.all(tasks);
}

async function handleImage(
  attachmentPath: string | undefined,
  body: Buffer | undefined,
  base64Image: boolean | undefined,
  fullPath: string,
  relativePath: string,
  testResult: TestResultData,
  ensureAttachmentsDir: () => Promise<void>
): Promise<void> {
  let screenshotPath = "";
  if (attachmentPath) {
    try {
      if (base64Image) {
        const content = await fs.promises.readFile(attachmentPath, "base64");
        screenshotPath = `data:image/png;base64,${content}`;
      } else {
        await ensureAttachmentsDir();
        await fs.promises.copyFile(attachmentPath, fullPath);
        screenshotPath = relativePath;
      }
    } catch (error) {
      console.error(
        `OrtoniReport: Failed to read/copy screenshot file: ${attachmentPath}`,
        error
      );
    }
  } else if (body) {
    screenshotPath = `data:image/png;base64,${body.toString("base64")}`;
  }
  if (screenshotPath) {
    testResult.screenshots?.push(screenshotPath);
  }
}

async function handleBinaryAttachment(
  attachmentPath: string | undefined,
  fullPath: string,
  relativePath: string,
  resultKey: "videoPath" | "tracePath",
  testResult: TestResultData,
  ensureAttachmentsDir: () => Promise<void>
): Promise<void> {
  if (!attachmentPath) return;
  try {
    await ensureAttachmentsDir();
    await fs.promises.copyFile(attachmentPath, fullPath);
    if (resultKey === "videoPath") {
      testResult.videoPath?.push(relativePath);
    } else {
      testResult.tracePath = relativePath;
    }
  } catch (error) {
    console.error(
      `OrtoniReport: Failed to copy ${resultKey} attachment: ${attachmentPath}`,
      error
    );
  }
}

async function handleMarkdownAttachment(
  attachmentPath: string | undefined,
  body: Buffer | undefined,
  fullPath: string,
  relativePath: string,
  testResult: TestResultData,
  ensureAttachmentsDir: () => Promise<void>
): Promise<void> {
  try {
    let markdownContent = "";
    if (attachmentPath) {
      markdownContent = await fs.promises.readFile(attachmentPath, "utf-8");
    } else if (body) {
      markdownContent = body.toString("utf-8");
    } else {
      return;
    }

    const htmlPath = fullPath.replace(/\.md$/, ".html");
    const htmlRelativePath = relativePath.replace(/\.md$/, ".html");
    const rendered = await marked(markdownContent);
    await ensureAttachmentsDir();
    await fs.promises.writeFile(htmlPath, String(rendered || "").trim(), "utf-8");
    testResult.markdownPath = htmlRelativePath;
  } catch (error) {
    console.error("OrtoniReport: Failed to process error-context markdown:", error);
  }
}

function getFileExtension(contentType: string): string {
  const extensions: { [key: string]: string } = {
    "image/png": "png",
    "video/webm": "webm",
    "application/zip": "zip",
    "text/markdown": "md",
  };
  return extensions[contentType] || "unknown";
}
