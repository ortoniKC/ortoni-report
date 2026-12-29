"use client";

import { useRef } from "react";
import { motion } from "framer-motion";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ListChecks, AlertCircle, ScrollText, History, RefreshCcw } from "lucide-react";

import { StepsTab } from "./StepsTab";
import { ErrorsTab } from "./ErrorsTab";
import { LogsTab } from "./LogsTab";
import { HistoryTab } from "./HistoryTab";
import type { TestHistory, TestResultItem } from "@/lib/types/OrtoniReportData";
import { RetryTab } from "./RetryTab";

export function TestTabs({
  test,
  history,
  allAttempts = [],
}: {
  test: TestResultItem;
  history?: TestHistory;
  allAttempts?: TestResultItem[];
}) {
  const sectionRef = useRef<HTMLDivElement>(null);

  const defaultTab =
    test.steps?.length > 0
      ? "steps"
      : test.errors?.length > 0
        ? "errors"
        : test.logs
          ? "logs"
          : "history";

  const handleTabChange = () => {
    if (sectionRef.current) {
      const scrollParent = sectionRef.current.closest(".overflow-y-auto");
      if (scrollParent) {
        scrollParent.scrollTo({ top: 0 });
      }
    }
  };

  return (
    <motion.section
      ref={sectionRef}
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
    >
      <Tabs
        key={test.key}
        defaultValue={defaultTab}
        onValueChange={handleTabChange}
        className="w-full"
      >
        <TabsList className="sticky top-0 z-40 flex w-full justify-start gap-1 bg-background/95 dark:bg-background/95 backdrop-blur-md px-0 py-1.5 h-auto rounded-none overflow-x-auto border-b border-border/40 mb-4">
          {test.steps?.length > 0 && (
            <TabsTrigger
              value="steps"
              className="py-1.5 px-2.5 text-xs gap-1.5 rounded-md data-[state=active]:bg-muted data-[state=active]:shadow-none"
            >
              <ListChecks className="h-3.5 w-3.5" />
              Steps
            </TabsTrigger>
          )}
          {test.errors?.length > 0 && (
            <TabsTrigger
              value="errors"
              className="py-1.5 px-2.5 text-xs gap-1.5 rounded-md data-[state=active]:bg-muted data-[state=active]:shadow-none"
            >
              <AlertCircle className="h-3.5 w-3.5" />
              Errors
            </TabsTrigger>
          )}
          {test.logs && (
            <TabsTrigger
              value="logs"
              className="py-1.5 px-2.5 text-xs gap-1.5 rounded-md data-[state=active]:bg-muted data-[state=active]:shadow-none"
            >
              <ScrollText className="h-3.5 w-3.5" />
              Logs
            </TabsTrigger>
          )}
          {allAttempts.length > 1 && (
            <TabsTrigger
              value="retries"
              className="py-1.5 px-2.5 text-xs gap-1.5 rounded-md data-[state=active]:bg-muted data-[state=active]:shadow-none"
            >
              <RefreshCcw className="h-3.5 w-3.5" />
              Retries ({allAttempts.length})
            </TabsTrigger>
          )}
          <TabsTrigger
            value="history"
            className="py-1.5 px-2.5 text-xs gap-1.5 rounded-md data-[state=active]:bg-muted data-[state=active]:shadow-none"
          >
            <History className="h-3.5 w-3.5" />
            History
          </TabsTrigger>
        </TabsList>

        <StepsTab steps={test.steps} testStatus={test.status} />
        <ErrorsTab test={test} />
        <LogsTab logs={test.logs} />
        <RetryTab attempts={allAttempts} currentKey={test.key} />
        <HistoryTab history={history} />
      </Tabs>
    </motion.section>
  );
}
