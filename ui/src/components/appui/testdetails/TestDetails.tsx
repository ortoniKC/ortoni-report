"use client";

import { FileText } from "lucide-react";
import { useMemo } from "react";
import type { TestHistory, TestResultItem } from "@/lib/types/OrtoniReportData";
import { toFileUrl } from "../common/utils";
import { TestAttachments } from "./attachment/TestAttachments";
import { TestAnnotations } from "./TestAnnotations";
import { TestTabs } from "./TestTabs";
import { TestHeader } from "./header/TestHeader";
import { TestExportActions } from "./TestExportActions";
import { FloatingTestNavigation } from "./FloatingTestNavigation";

export function TestDetails({
  test,
  testHistories,
  allTests = [],
  onNext,
  onPrevious,
  hasNext = false,
  hasPrevious = false,
  currentIndex,
  totalTests,
}: {
  test: TestResultItem | null;
  testHistories: TestHistory[];
  allTests?: TestResultItem[];
  onNext?: () => void;
  onPrevious?: () => void;
  hasNext?: boolean;
  hasPrevious?: boolean;
  currentIndex?: number;
  totalTests?: number;
}) {
  const allAttempts = useMemo(() => {
    return test ? allTests.filter((t) => t.testId === test.testId) : [];
  }, [allTests, test]);

  if (!test) {
    return (
      <div className="h-full flex items-center justify-center rounded-lg bg-muted/20 border">
        <div className="text-center p-8 max-w-xs">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted mb-4">
            <FileText className="h-8 w-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-medium mb-2">No test selected</h3>
          <p className="text-sm text-muted-foreground">
            Select a test from the list to view detailed information.
          </p>
        </div>
      </div>
    );
  }

  const testHistory = testHistories.find((h) => h.testId === test.testId);

  return (
    <div className="h-full flex flex-col bg-background overflow-hidden relative">
      {/* Header Section */}
      <div className="px-5 py-4 border-b border-border/40">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div className="flex-1 min-w-0">
            <TestHeader test={test} />
          </div>
          <div className="flex-shrink-0 pr-6">
            <TestExportActions test={test} />
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-5 pb-20 custom-scrollbar">
        {/* Media Section */}
        <TestAttachments test={test} toFileUrl={toFileUrl} />
        {/* Annotations Section */}
        <TestAnnotations annotations={test.annotations} />
        {/* Tabbed Section */}
        <TestTabs test={test} history={testHistory} allAttempts={allAttempts} />
      </div>

      {/* Floating Bottom-Right Next / Previous Navigation */}
      {onNext && onPrevious && (
        <div className="absolute bottom-5 right-5 z-30">
          <FloatingTestNavigation
            onNext={onNext}
            onPrevious={onPrevious}
            hasNext={hasNext}
            hasPrevious={hasPrevious}
            currentIndex={currentIndex}
            totalTests={totalTests}
          />
        </div>
      )}
    </div>
  );
}
