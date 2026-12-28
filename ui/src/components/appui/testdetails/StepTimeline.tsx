"use client";

import { useMemo, useState } from "react";
import {
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Clock,
  AlertCircle,
  MapPin,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { Steps, TestStatus } from "@/lib/types/OrtoniReportData";
import {
  cn,
  decodeHtmlEntities,
  formatDuration,
  formatIfJson,
} from "@/lib/utils";
import { StatusPill } from "../common/statuspill";

interface TimelineNode {
  id: string;
  step: Steps;
  level: number;
  startMs: number;
  durationMs: number;
  hasError: boolean;
  hasErrorInSubtree: boolean;
  children: TimelineNode[];
}

interface CategoryStyle {
  label: string;
  barClass: string;
  badgeClass: string;
}

const CATEGORY_STYLES: Record<string, CategoryStyle> = {
  hook: {
    label: "Hook",
    barClass: "bg-amber-500/80 dark:bg-amber-400/80",
    badgeClass:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
  fixture: {
    label: "Fixture",
    barClass: "bg-purple-500/80 dark:bg-purple-400/80",
    badgeClass:
      "border-purple-500/30 bg-purple-500/10 text-purple-700 dark:text-purple-300",
  },
  "pw:api": {
    label: "Action",
    barClass: "bg-sky-500/80 dark:bg-sky-400/80",
    badgeClass:
      "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
  },
  expect: {
    label: "Assert",
    barClass: "bg-emerald-500/80 dark:bg-emerald-400/80",
    badgeClass:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  "test.step": {
    label: "Step",
    barClass: "bg-indigo-500/80 dark:bg-indigo-400/80",
    badgeClass:
      "border-indigo-500/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  },
  "test.attach": {
    label: "Attach",
    barClass: "bg-teal-500/80 dark:bg-teal-400/80",
    badgeClass:
      "border-teal-500/30 bg-teal-500/10 text-teal-700 dark:text-teal-300",
  },
};

const DEFAULT_CATEGORY_STYLE: CategoryStyle = {
  label: "Other",
  barClass: "bg-slate-500/80 dark:bg-slate-400/80",
  badgeClass:
    "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
};

const FAILED_BAR_CLASS = "bg-destructive/90 dark:bg-red-500/90";

function isStepFailed(step: Steps): boolean {
  return (
    Boolean(step.snippet) ||
    step.status === "failed" ||
    step.status === "timedOut" ||
    step.status === "unexpected"
  );
}

function getCategoryStyle(category?: string): CategoryStyle {
  if (!category) return DEFAULT_CATEGORY_STYLE;
  return CATEGORY_STYLES[category] ?? { ...DEFAULT_CATEGORY_STYLE, label: category };
}

function formatMs(ms: number): string {
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return formatDuration(ms) || `${Math.round(ms)}ms`;
}

function buildTimelineTree(
  steps: Steps[],
  parentStartMs = 0,
  level = 0,
  prefix = "",
): {
  nodes: TimelineNode[];
  endMs: number;
  totalCount: number;
  expandableIds: string[];
  errorPathIds: string[];
} {
  const nodes: TimelineNode[] = [];
  const expandableIds: string[] = [];
  const errorPathIds: string[] = [];
  let cursor = parentStartMs;
  let maxEndMs = parentStartMs;
  let totalCount = 0;

  steps.forEach((step, index) => {
    const id = prefix ? `${prefix}.${index}` : `${index}`;
    const durationMs = Math.max(0, step.duration ?? 0);
    const startMs = cursor;
    const hasError = isStepFailed(step);

    let children: TimelineNode[] = [];
    let childMaxEnd = startMs + durationMs;
    let childError = false;

    if (step.steps && step.steps.length > 0) {
      const built = buildTimelineTree(step.steps, startMs, level + 1, id);
      children = built.nodes;
      childMaxEnd = Math.max(childMaxEnd, built.endMs);
      totalCount += built.totalCount;
      expandableIds.push(id, ...built.expandableIds);
      childError = built.nodes.some((c) => c.hasErrorInSubtree);
      if (childError) {
        errorPathIds.push(id, ...built.errorPathIds);
      }
    }

    const hasErrorInSubtree = hasError || childError;
    nodes.push({
      id,
      step,
      level,
      startMs,
      durationMs,
      hasError,
      hasErrorInSubtree,
      children,
    });

    totalCount += 1;
    cursor += durationMs;
    maxEndMs = Math.max(maxEndMs, cursor, childMaxEnd);
  });

  return {
    nodes,
    endMs: maxEndMs,
    totalCount,
    expandableIds,
    errorPathIds,
  };
}

function TimelineRow({
  node,
  totalDurationMs,
  expandedIds,
  selectedId,
  onToggleExpand,
  onSelect,
}: {
  node: TimelineNode;
  totalDurationMs: number;
  expandedIds: Set<string>;
  selectedId: string | null;
  onToggleExpand: (id: string) => void;
  onSelect: (id: string) => void;
}) {
  const hasChildren = node.children.length > 0;
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const hasDetails = Boolean(node.step.snippet || node.step.location);
  const categoryStyle = getCategoryStyle(node.step.category);

  const safeTotal = Math.max(totalDurationMs, 1);
  const leftPct = Math.min(100, (node.startMs / safeTotal) * 100);
  const rawWidthPct = (node.durationMs / safeTotal) * 100;
  const widthPct = Math.min(100 - leftPct, Math.max(rawWidthPct, 0.8));
  const pctOfTotal = ((node.durationMs / safeTotal) * 100).toFixed(1);

  return (
    <>
      <div
        className={cn(
          "group grid grid-cols-12 items-center gap-2 border-b border-border/40 px-2 py-1.5 text-xs transition-colors hover:bg-muted/40",
          node.hasError && "bg-destructive/5 hover:bg-destructive/10",
          isSelected && "bg-muted/60",
        )}
      >
        {/* Left: Step hierarchy & metadata */}
        <div
          className="col-span-6 sm:col-span-5 flex items-center gap-1.5 min-w-0"
          style={{ paddingLeft: `${node.level * 14}px` }}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => onToggleExpand(node.id)}
              className="text-muted-foreground hover:text-foreground transition-colors flex-shrink-0 p-0.5 rounded"
              aria-label={isExpanded ? "Collapse step" : "Expand step"}
            >
              <ChevronRight
                className={cn(
                  "size-3.5 transition-transform",
                  isExpanded && "rotate-90",
                )}
              />
            </button>
          ) : (
            <span className="w-4 flex-shrink-0" />
          )}

          <Badge
            variant="outline"
            className={cn(
              "px-1.5 py-0 text-[10px] font-normal flex-shrink-0 hidden sm:inline-flex",
              node.hasError
                ? "border-destructive/40 bg-destructive/10 text-destructive"
                : categoryStyle.badgeClass,
            )}
          >
            {categoryStyle.label}
          </Badge>

          <button
            type="button"
            onClick={() => {
              if (hasDetails) {
                onSelect(node.id);
              } else if (hasChildren) {
                onToggleExpand(node.id);
              }
            }}
            className={cn(
              "truncate text-left flex-1 min-w-0",
              hasDetails || hasChildren
                ? "cursor-pointer hover:underline"
                : "cursor-default",
              node.hasError && "text-destructive font-medium",
            )}
            title={node.step.title}
          >
            {node.step.title}
          </button>

          {node.hasError && (
            <AlertCircle className="size-3.5 text-destructive flex-shrink-0" />
          )}
        </div>

        {/* Right: Waterfall bar */}
        <div className="col-span-6 sm:col-span-7 flex items-center gap-2 min-w-0">
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                onClick={() => hasDetails && onSelect(node.id)}
                className={cn(
                  "relative h-5 flex-1 min-w-0 rounded bg-muted/40 dark:bg-muted/20 overflow-hidden border border-border/30",
                  hasDetails && "cursor-pointer",
                )}
              >
                {/* Quarter gridlines */}
                <span className="pointer-events-none absolute inset-y-0 left-1/4 w-px bg-border/30" />
                <span className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-border/30" />
                <span className="pointer-events-none absolute inset-y-0 left-3/4 w-px bg-border/30" />

                <div
                  className={cn(
                    "absolute top-1 bottom-1 rounded-sm transition-all",
                    node.hasError ? FAILED_BAR_CLASS : categoryStyle.barClass,
                  )}
                  style={{
                    left: `${leftPct}%`,
                    width: `${widthPct}%`,
                  }}
                />
              </div>
            </TooltipTrigger>
            <TooltipContent side="top" className="max-w-xs space-y-1 text-xs">
              <div className="font-medium break-words">{node.step.title}</div>
              <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-muted-foreground">
                <span>Offset: +{formatMs(node.startMs)}</span>
                <span>Duration: {formatMs(node.durationMs)}</span>
                <span>Share: {pctOfTotal}%</span>
              </div>
              {node.step.location && (
                <div className="text-[11px] text-muted-foreground truncate">
                  {node.step.location}
                </div>
              )}
              {hasDetails && (
                <div className="text-[11px] text-primary">
                  Click to {isSelected ? "hide" : "inspect"} details
                </div>
              )}
            </TooltipContent>
          </Tooltip>

          <div className="flex items-center gap-1.5 flex-shrink-0 w-24 sm:w-28 justify-end whitespace-nowrap">
            <span className="text-[11px] tabular-nums text-muted-foreground">
              {formatMs(node.durationMs)}
            </span>
            {node.step.status && (
              <StatusPill
                status={node.step.status as TestStatus}
                size="xs"
                iconOnly
              />
            )}
          </div>
        </div>
      </div>

      {/* Inline error / location inspector */}
      {isSelected && hasDetails && (
        <div className="border-b border-border/40 bg-muted/20 px-4 py-2.5 space-y-2">
          {node.step.location && (
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-mono">
              <MapPin className="size-3.5 flex-shrink-0" />
              <span className="truncate">{node.step.location}</span>
            </div>
          )}
          {node.step.snippet && (
            <pre
              className="text-xs text-foreground/85 dark:text-muted-foreground whitespace-pre-wrap font-mono p-2.5 bg-background/80 rounded border border-destructive/30 overflow-x-auto"
              dangerouslySetInnerHTML={{
                __html: formatIfJson(decodeHtmlEntities(node.step.snippet)),
              }}
            />
          )}
        </div>
      )}

      {/* Nested children */}
      {hasChildren &&
        isExpanded &&
        node.children.map((child) => (
          <TimelineRow
            key={child.id}
            node={child}
            totalDurationMs={totalDurationMs}
            expandedIds={expandedIds}
            selectedId={selectedId}
            onToggleExpand={onToggleExpand}
            onSelect={onSelect}
          />
        ))}
    </>
  );
}

export function StepTimeline({
  steps,
  testStatus,
}: {
  steps: Steps[];
  testStatus: TestStatus;
}) {
  const { nodes, endMs, totalCount, expandableIds, errorPathIds } = useMemo(
    () => buildTimelineTree(steps),
    [steps],
  );

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => {
    if (testStatus === "passed") return new Set();
    return new Set(errorPathIds);
  });

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    // Auto-select the first failed step with details if present
    const findFirstDetail = (list: TimelineNode[]): string | null => {
      for (const n of list) {
        if (n.hasError && (n.step.snippet || n.step.location)) return n.id;
        const found = findFirstDetail(n.children);
        if (found) return found;
      }
      return null;
    };
    return testStatus === "passed" ? null : findFirstDetail(nodes);
  });

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleSelect = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  const expandAll = () => setExpandedIds(new Set(expandableIds));
  const collapseAll = () => setExpandedIds(new Set());

  const totalDurationMs = Math.max(endMs, 1);

  return (
    <TooltipProvider delayDuration={150}>
      <div className="border-y border-border/40 overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 bg-muted/25 px-3 py-2">
          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Clock className="size-3.5" />
              {formatMs(endMs)}
            </span>
            <span>{totalCount} steps</span>
          </div>

          {expandableIds.length > 0 && (
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={expandAll}
                className="h-7 px-2 text-xs gap-1"
              >
                <ChevronsUpDown className="size-3.5" />
                Expand all
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={collapseAll}
                className="h-7 px-2 text-xs gap-1"
              >
                <ChevronsDownUp className="size-3.5" />
                Collapse all
              </Button>
            </div>
          )}
        </div>

        {/* Column Header */}
        <div className="grid grid-cols-12 items-center gap-2 border-b border-border/40 bg-muted/15 px-2 py-1 text-[11px] font-medium text-muted-foreground">
          <div className="col-span-6 sm:col-span-5 pl-5">Step</div>
          <div className="col-span-6 sm:col-span-7 flex items-center gap-2 min-w-0">
            <div className="flex-1 min-w-0 flex justify-between text-[10px] tabular-nums">
              <span>0ms</span>
              <span className="hidden sm:inline">{formatMs(endMs / 2)}</span>
              <span>{formatMs(endMs)}</span>
            </div>
            <span className="w-24 sm:w-28 shrink-0 text-right">Duration</span>
          </div>
        </div>

        {/* Rows */}
        <div className="divide-y divide-border/20">
          {nodes.map((node) => (
            <TimelineRow
              key={node.id}
              node={node}
              totalDurationMs={totalDurationMs}
              expandedIds={expandedIds}
              selectedId={selectedId}
              onToggleExpand={toggleExpand}
              onSelect={toggleSelect}
            />
          ))}
        </div>
      </div>
    </TooltipProvider>
  );
}
