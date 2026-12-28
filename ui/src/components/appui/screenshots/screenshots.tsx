import { useMemo } from "react";
import MasonryGallery from "@/components/mvpblocks/masonry-grid-1";
import type { TestResultItem } from "@/lib/types/OrtoniReportData";

interface ScreenshotsProps {
  tests: Record<string, Record<string, TestResultItem[]>>;
}

export default function Screenshots({ tests }: ScreenshotsProps) {
  // Flatten the nested test structure with memoization
  const flattenedTests = useMemo<TestResultItem[]>(() => {
    const results: TestResultItem[] = [];
    if (tests && typeof tests === "object") {
      Object.values(tests).forEach((fileTests) => {
        if (fileTests && typeof fileTests === "object") {
          Object.values(fileTests).forEach((suiteTests) => {
            if (Array.isArray(suiteTests)) {
              results.push(...suiteTests);
            }
          });
        }
      });
    }
    return results;
  }, [tests]);

  return <MasonryGallery tests={flattenedTests} />;
}
Screenshots.displayName = "Screenshots";
