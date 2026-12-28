import fs from "fs";
import path from "path";
import { readBundledTemplate } from "./templateLoader";

export class FileManager {
  constructor(private folderPath: string) {}

  ensureReportDirectory() {
    const ortoniDataFolder = path.join(this.folderPath, "ortoni-data");
    if (!fs.existsSync(this.folderPath)) {
      fs.mkdirSync(this.folderPath, { recursive: true });
    } else {
      if (fs.existsSync(ortoniDataFolder)) {
        fs.rmSync(ortoniDataFolder, { recursive: true, force: true });
      }
    }
  }

  async writeReportFile(filename: string, data: unknown): Promise<string> {
    let html = await readBundledTemplate();
    const reportJSON = JSON.stringify({ data })
      .replace(/</g, "\\u003c")
      .replace(/\u2028/g, "\\u2028")
      .replace(/\u2029/g, "\\u2029");
    html = html.replace("__ORTONI_TEST_REPORTDATA__", () => reportJSON);
    const outputDir = path.resolve(process.cwd(), this.folderPath);
    await fs.promises.mkdir(outputDir, { recursive: true });
    const outputPath = path.join(outputDir, filename);
    await fs.promises.writeFile(outputPath, html, "utf-8");
    return outputPath;
  }

  writeRawFile(filename: string, data: unknown): string {
    const outputPath = path.join(process.cwd(), this.folderPath, filename);
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });

    const content =
      typeof data === "string" ? data : JSON.stringify(data, null, 2);

    fs.writeFileSync(outputPath, content, "utf-8");
    return outputPath;
  }

  copyTraceViewerAssets(skip: boolean) {
    if (skip) return;
    try {
      const traceViewerTargetFolder = path.join(this.folderPath, "trace");
      const traceViewerAssetsTargetFolder = path.join(
        traceViewerTargetFolder,
        "assets"
      );

      // Skip copying if trace viewer assets are already present
      if (fs.existsSync(path.join(traceViewerTargetFolder, "index.html"))) {
        return;
      }

      const traceViewerFolder = path.join(
        require.resolve("playwright-core"),
        "..",
        "lib",
        "vite",
        "traceViewer"
      );

      fs.mkdirSync(traceViewerAssetsTargetFolder, { recursive: true });

      // Copy main trace viewer files
      for (const file of fs.readdirSync(traceViewerFolder)) {
        if (
          file.endsWith(".map") ||
          file.includes("watch") ||
          file.includes("assets")
        )
          continue;
        fs.copyFileSync(
          path.join(traceViewerFolder, file),
          path.join(traceViewerTargetFolder, file)
        );
      }

      // Copy assets
      const assetsFolder = path.join(traceViewerFolder, "assets");
      for (const file of fs.readdirSync(assetsFolder)) {
        if (file.endsWith(".map") || file.includes("xtermModule")) continue;
        fs.copyFileSync(
          path.join(assetsFolder, file),
          path.join(traceViewerAssetsTargetFolder, file)
        );
      }
    } catch (error) {
      console.warn("Ortoni Report: Failed to copy trace viewer assets:", error);
    }
  }
}
