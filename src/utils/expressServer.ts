import express from "express";
import path from "path";
import { spawn } from "child_process";

const BLOCKED_STATIC_PATTERN =
  /(?:^|\/)(?:[^/]+\.sqlite(?:-wal|-shm|-journal)?|ortoni-shard-\d+-of-\d+\.json)$/i;

export function isBlockedReportAsset(requestPath: string): boolean {
  let decoded = requestPath;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return true;
  }
  return BLOCKED_STATIC_PATTERN.test(decoded);
}

export function startReportServer(
  reportFolder: string,
  reportFilename: string,
  port = 2004,
  open: string | undefined,
  retriesRemaining = 10,
  host = "127.0.0.1"
) {
  const app = express();

  app.use((req, res, next) => {
    if (isBlockedReportAsset(req.path)) {
      res.status(403).send("Forbidden");
      return;
    }
    next();
  });

  app.use(express.static(reportFolder, { index: false }));

  app.get("/", (_req, res) => {
    res.sendFile(path.resolve(reportFolder, reportFilename), (error) => {
      if (error && !res.headersSent) {
        console.error("Ortoni Report: Error sending report file:", error);
        res.status(500).send("Error loading report");
      }
    });
  });

  try {
    const server = app.listen(port, host, () => {
      const displayHost =
        host === "127.0.0.1" || host === "0.0.0.0" ? "localhost" : host;
      console.log(
        `Server is running at http://${displayHost}:${port} \nPress Ctrl+C to stop.`
      );

      if (open === "always" || open === "on-failure") {
        try {
          openBrowser(`http://${displayHost}:${port}`);
        } catch (error) {
          console.error("Ortoni Report: Error opening browser:", error);
        }
      }
    });

    server.on("error", (error: { code: string }) => {
      if (error.code === "EADDRINUSE" && retriesRemaining > 0) {
        const nextPort = port + 1;
        console.warn(
          `Ortoni Report: Port ${port} is already in use. Trying port ${nextPort}...`
        );
        startReportServer(
          reportFolder,
          reportFilename,
          nextPort,
          open,
          retriesRemaining - 1,
          host
        );
      } else {
        console.error("Ortoni Report: Server error:", error);
      }
    });
  } catch (error) {
    console.error("Ortoni Report: Error starting the server:", error);
  }
}

function openBrowser(url: string) {
  const platform = process.platform;
  let command: string;
  try {
    if (platform === "win32") {
      command = "cmd";
      spawn(command, ["/c", "start", url]);
    } else if (platform === "darwin") {
      command = "open";
      spawn(command, [url]);
    } else {
      command = "xdg-open";
      spawn(command, [url]);
    }
  } catch (error) {
    console.error("Ortoni Report: Error opening the browser:", error);
  }
}
