import { OrtoniReportConfig } from "../types/reporterConfig";
import { TestResultData } from "../types/testResults";

export function groupResults(
  _config: OrtoniReportConfig,
  results: TestResultData[]
) {
  // Group by filePath and suite
  const groupedResults = results.reduce((acc: any, result, index) => {
    const testId = `${result.filePath}:${result.projectName}:${result.title}`;
    const key = `${testId}-${result.key}-${result.retryAttemptCount}`;
    const { filePath, suite } = result;
    acc[filePath] = acc[filePath] || {};
    acc[filePath][suite] = acc[filePath][suite] || [];
    acc[filePath][suite].push({ ...result, index, testId, key });
    return acc;
  }, {});
  return groupedResults;
}
