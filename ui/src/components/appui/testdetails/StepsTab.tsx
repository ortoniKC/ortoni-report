"use client";

import { useState } from "react";
import { ChevronRight, GanttChart, List } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EllipsisBlock } from "@/components/ui/ellipsis-block";
import { TabsContent } from "@/components/ui/tabs";
import type { Steps, TestStatus } from "@/lib/types/OrtoniReportData";
import { StatusPill } from "../common/statuspill";
import { cn, formatIfJson } from "@/lib/utils";
import { StepTimeline } from "./StepTimeline";

type StepsViewMode = "list" | "timeline";
const STEPS_VIEW_STORAGE_KEY = "ortoni-steps-view";

function getInitialStepsView(): StepsViewMode {
  try {
    const saved = localStorage.getItem(STEPS_VIEW_STORAGE_KEY);
    if (saved === "list" || saved === "timeline") return saved;
  } catch {
    // Ignore storage access errors in restricted contexts
  }
  return "list";
}

/**
 * Recursively checks whether a step or any of its descendants
 * contains an error snippet. Used to auto-expand only the steps
 * relevant to a failure.
 */
function hasErrorInTree(step: Steps): boolean {
  if (step.snippet) return true;
  return step.steps?.some(hasErrorInTree) ?? false;
}

function StepItem({
  s,
  index,
  level,
  testStatus,
}: {
  s: Steps;
  index: number;
  level: number;
  /** The overall test status — drives the initial expand/collapse state. */
  testStatus: TestStatus;
}) {
  // Only test.step categories with children get the expand/collapse toggle.
  const hasSubSteps =
    s.category === "test.step" && s.steps && s.steps.length > 0;

  /**
   * Smart initial expansion:
   * - Passed test  → all groups start collapsed (no noise).
   * - Failed test  → only groups that contain an error in their subtree
   *   start expanded, so the failure path is immediately visible.
   */
  const initialExpanded =
    testStatus === "passed" ? false : hasErrorInTree(s);

  const [expanded, setExpanded] = useState(initialExpanded);

  const indent = Array(level).fill("  ").join("");
  const numbering = `${index + 1}.`;

  return (
    <div className="mb-1">
      <div className="flex items-start gap-2 justify-between">
        <div className="flex items-start gap-2 flex-1">
          <span className="whitespace-pre">
            {indent}
            {numbering}
          </span>

          <div className="flex flex-col flex-1">
            <div className="flex items-center gap-2">
              {/* Chevron toggle — only rendered for steps that have sub-steps */}
              {hasSubSteps && (
                <button
                  onClick={() => setExpanded((e) => !e)}
                  className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
                  aria-label={expanded ? "Collapse" : "Expand"}
                  aria-expanded={expanded}
                >
                  <ChevronRight
                    className={`size-3.5 transition-transform ${expanded ? "rotate-90" : ""}`}
                  />
                </button>
              )}
              <span
                className={
                  s.snippet ? "text-destructive font-medium" : undefined
                }
              >
                {s.title}
              </span>
            </div>

            {/* Error snippet — shown inline below the step title when present */}
            {s.snippet && (
              <pre
                className="text-sm text-foreground/80 dark:text-muted-foreground whitespace-pre-wrap font-mono p-2 bg-muted/30 dark:bg-muted/10 rounded mt-1 border border-border/40"
                dangerouslySetInnerHTML={{
                  __html: formatIfJson(s.snippet),
                }}
              />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          {s.duration && (
            <span className="text-muted-foreground text-xs">
              {s.duration} ms
            </span>
          )}
          {s.status && (
            <StatusPill status={s.status as TestStatus} size="xs" iconOnly />
          )}
        </div>
      </div>

      {/* Recursively render nested steps when expanded */}
      {hasSubSteps && expanded && (
        <div>{renderStepsRecursive(s.steps!, level + 1, testStatus)}</div>
      )}
    </div>
  );
}

function renderStepsRecursive(steps: Steps[], level = 0, testStatus: TestStatus = "passed") {
  return steps.map((s, index) => (
    <StepItem key={index} s={s} index={index} level={level} testStatus={testStatus} />
  ));
}

export function StepsTab({ steps, testStatus }: { steps: Steps[]; testStatus: TestStatus }) {
  const [viewMode, setViewMode] = useState<StepsViewMode>(getInitialStepsView);

  if (!steps?.length) return null;

  const handleViewChange = (mode: StepsViewMode) => {
    setViewMode(mode);
    try {
      localStorage.setItem(STEPS_VIEW_STORAGE_KEY, mode);
    } catch {
      // Ignore storage access errors in restricted contexts
    }
  };

  return (
    <TabsContent value="steps" className="space-y-3">
      <div className="flex items-center justify-end">
        <div
          role="group"
          aria-label="Steps view mode"
          className="inline-flex items-center rounded-md border border-border/50 bg-muted/30 p-0.5"
        >
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleViewChange("list")}
            aria-pressed={viewMode === "list"}
            className={cn(
              "h-7 px-2.5 text-xs gap-1.5 rounded-sm",
              viewMode === "list"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <List className="size-3.5" />
            List
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => handleViewChange("timeline")}
            aria-pressed={viewMode === "timeline"}
            className={cn(
              "h-7 px-2.5 text-xs gap-1.5 rounded-sm",
              viewMode === "timeline"
                ? "bg-background text-foreground shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <GanttChart className="size-3.5" />
            Timeline
          </Button>
        </div>
      </div>

      {viewMode === "timeline" ? (
        <StepTimeline steps={steps} testStatus={testStatus} />
      ) : (
        <EllipsisBlock title="Test Steps" key="steps">
          {renderStepsRecursive(steps, 0, testStatus)}
        </EllipsisBlock>
      )}
    </TabsContent>
  );
}
