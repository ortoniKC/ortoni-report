import { createRoot } from "react-dom/client";
import "./index.css";
import { App } from "./App";
import { HashRouter } from "react-router-dom";
import type { ReportResponse } from "./lib/types/OrtoniReportData";

const debug = import.meta.env.VITE_DEBUG === "true";

async function bootstrap() {
  let reportData: ReportResponse;

  if (debug) {
    console.log("Debug mode is enabled");
    const mockModule = await import("../mockdata/noProject.json");
    reportData = mockModule.default as unknown as ReportResponse;
  } else {
    const dataTag = document.getElementById("__ORTONI_REPORT_DATA__");
    reportData = dataTag
      ? (JSON.parse(dataTag.textContent || "{}") as ReportResponse)
      : ({} as ReportResponse);
  }

  const title = reportData?.data?.userConfig?.title;
  if (title) {
    document.title = `Ortoni Report | ${title}`;
  }

  createRoot(document.getElementById("root")!).render(
    <HashRouter>
      <App reportData={reportData} />
    </HashRouter>
  );
}

bootstrap();
