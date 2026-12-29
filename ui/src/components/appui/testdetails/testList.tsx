"use client";

import {
  memo,
  useState,
  useMemo,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn, ensureArray, formatDuration } from "@/lib/utils";
import { motion } from "framer-motion";
import { ChevronsUpDown, ChevronsDownUp, ChevronDown, ArrowUpDown } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useSearchParams } from "react-router-dom";
import type {
  TestResult,
  TestResultItem,
} from "@/lib/types/OrtoniReportData";
import { StatusDot } from "./TestAccordion";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { FilterBar } from "../common/filterBar";
import { TestDetails } from "./TestDetails";
import { FloatingTestNavigation } from "./FloatingTestNavigation";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { TruncatedTooltip } from "@/components/ui/truncated-tooltip";


type SortOrder = "default" | "slowest" | "fastest" | "failed";

function getFailureRank(status: TestResultItem["status"]): number {
  if (
    status === "failed" ||
    status === "timedOut" ||
    status === "interrupted" ||
    status === "expected" ||
    status === "unexpected"
  ) {
    return 0;
  }
  if (status === "flaky") return 1;
  if (status === "skipped") return 2;
  return 3;
}

function compareTests(
  a: TestResultItem,
  b: TestResultItem,
  sortOrder: SortOrder,
): number {
  if (sortOrder === "slowest") return (b.duration ?? 0) - (a.duration ?? 0);
  if (sortOrder === "fastest") return (a.duration ?? 0) - (b.duration ?? 0);
  if (sortOrder === "failed") {
    const rankDiff = getFailureRank(a.status) - getFailureRank(b.status);
    if (rankDiff !== 0) return rankDiff;
    return (b.duration ?? 0) - (a.duration ?? 0);
  }
  return 0;
}

export const TestList = memo(
  (props: { tests: TestResult }) => {
    const { tests } = props;
    const [selectedTest, setSelectedTest] = useState<TestResultItem | null>(
      null
    );
    const [open, setOpen] = useState(false);
    const [isAllExpanded, setIsAllExpanded] = useState(false);
    const [expandedFiles, setExpandedFiles] = useState<Set<string>>(new Set());
    const [isFilterActive, setIsFilterActive] = useState(false);
    const [sortOrder, setSortOrder] = useState<SortOrder>("default");
    const preFilterExpandedRef = useRef<Set<string> | null>(null);
    const wasFilterActiveRef = useRef(false);
    const [searchParams, setSearchParams] = useSearchParams();
    const [focusedIndex, setFocusedIndex] = useState(-1);
    // #9: edge-shake animation trigger
    const [shakeEdge, setShakeEdge] = useState<"top" | "bottom" | null>(null);
    const parentRef = useRef<HTMLDivElement>(null);
    // #12: ref to the currently focused test row DOM element
    const focusedRowRef = useRef<HTMLDivElement | null>(null);
    // Scroll should only trigger from keyboard navigation, not from virtualData
    // recomputes caused by header expand/collapse clicks.
    const shouldScrollRef = useRef(false);

    const toggleFile = (filePath: string) => {
      setExpandedFiles((prev) => {
        const next = new Set(prev);
        if (next.has(filePath)) next.delete(filePath);
        else next.add(filePath);
        return next;
      });
    };

    // Auto-expand all or collapse all
    useEffect(() => {
      if (isAllExpanded) {
        setExpandedFiles(new Set(Object.keys(tests.tests ?? {})));
      } else {
        setExpandedFiles(new Set());
      }
    }, [isAllExpanded, tests.tests]);


    /** ─────────────────────────────
     * Flatten all tests (for filters)
     */
    const flattened = useMemo(() => {
      const results: (TestResultItem & { filePath: string; suite: string })[] = [];

      Object.entries(tests.tests ?? {}).forEach(([filePath, suites]) => {
        Object.entries(suites ?? {}).forEach(([suiteName, suiteData]) => {
          const testArray = ensureArray(suiteData) as TestResultItem[];
          testArray.forEach((t: TestResultItem) =>
            results.push({
              ...t,
              filePath,
              suite: suiteName,
              projectName: t.projectName || "",
              testId: t.testId,
              status: t.status,
              duration: t.duration,
              testTags: t.testTags || [],
              location: t.location,
              key: t.key,
            })
          );
        });
      });
      return results;
    }, [tests]);

    const [filtered, setFiltered] = useState(flattened);
    const filteredKeys = useMemo(() => new Set(filtered.map((t) => t.key)), [filtered]);

    /** ─────────────────────────────
     * Group & sort tests by file (preserving file-tree structure)
     */
    const sortedGroups = useMemo(() => {
      const groups: {
        filePath: string;
        suites: Record<string, unknown>;
        testsInFile: (TestResultItem & { filePath: string; suite: string })[];
        counts: { passed: number; failed: number; flaky: number; skipped: number };
        maxDuration: number;
        minDuration: number;
      }[] = [];

      Object.entries(tests.tests ?? {}).forEach(([filePath, suites]) => {
        const testsInFile: (TestResultItem & { filePath: string; suite: string })[] = [];
        Object.entries(suites ?? {}).forEach(([suiteName, suiteData]) => {
          ensureArray(suiteData).forEach((t: TestResultItem) => {
            if (filteredKeys.has(t.key)) {
              testsInFile.push({ ...t, filePath, suite: suiteName });
            }
          });
        });

        if (testsInFile.length === 0) return;

        if (sortOrder !== "default") {
          testsInFile.sort((a, b) => compareTests(a, b, sortOrder));
        }

        const counts = { passed: 0, failed: 0, flaky: 0, skipped: 0 };
        let maxDuration = 0;
        let minDuration = Infinity;
        for (let i = 0; i < testsInFile.length; i++) {
          const t = testsInFile[i];
          const dur = t.duration ?? 0;
          if (dur > maxDuration) maxDuration = dur;
          if (dur < minDuration) minDuration = dur;

          const s = t.status;
          if (s === "passed") counts.passed++;
          else if (
            s === "failed" ||
            s === "timedOut" ||
            s === "interrupted" ||
            s === "expected" ||
            s === "unexpected"
          ) {
            counts.failed++;
          } else if (s === "flaky") {
            counts.flaky++;
          } else if (s === "skipped") {
            counts.skipped++;
          }
        }

        groups.push({
          filePath,
          suites,
          testsInFile,
          counts,
          maxDuration,
          minDuration: minDuration === Infinity ? 0 : minDuration,
        });
      });

      if (sortOrder === "slowest") {
        groups.sort((a, b) => b.maxDuration - a.maxDuration);
      } else if (sortOrder === "fastest") {
        groups.sort((a, b) => a.minDuration - b.minDuration);
      } else if (sortOrder === "failed") {
        groups.sort((a, b) => {
          if (b.counts.failed !== a.counts.failed) return b.counts.failed - a.counts.failed;
          if (b.counts.flaky !== a.counts.flaky) return b.counts.flaky - a.counts.flaky;
          return b.maxDuration - a.maxDuration;
        });
      }

      return groups;
    }, [tests.tests, filteredKeys, sortOrder]);

    // Ordered flat list matching the exact displayed order for J/K navigation
    const orderedFiltered = useMemo(
      () => sortedGroups.flatMap((g) => g.testsInFile),
      [sortedGroups],
    );

    // Auto-expand matching files when filters/search are active; restore when cleared
    useEffect(() => {
      if (isFilterActive) {
        if (!wasFilterActiveRef.current) {
          preFilterExpandedRef.current = new Set(expandedFiles);
          wasFilterActiveRef.current = true;
        }
        setExpandedFiles(new Set(sortedGroups.map((g) => g.filePath)));
      } else if (wasFilterActiveRef.current) {
        wasFilterActiveRef.current = false;
        const restored = preFilterExpandedRef.current;
        preFilterExpandedRef.current = null;
        if (restored) {
          setExpandedFiles(restored);
        }
      }
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isFilterActive, sortedGroups]);

    // #10: O(1) key → orderedFiltered-index lookup (avoids findIndex per virtualizer row)
    const filteredIndexMap = useMemo<Map<string, number>>(() => {
      const map = new Map<string, number>();
      orderedFiltered.forEach((t, i) => map.set(t.key, i));
      return map;
    }, [orderedFiltered]);

    const handleTestClick = useCallback(
      (test: TestResultItem) => {
        setSearchParams({ id: test.key }, { replace: true });
        setSelectedTest(test);
        setOpen(true);
        const idx = filteredIndexMap.get(test.key);
        if (idx !== undefined && idx !== -1) {
          setFocusedIndex(idx);
        }
      },
      [setSearchParams, filteredIndexMap]
    );

    const currentIndex = useMemo(() => {
      if (selectedTest) {
        const idx = filteredIndexMap.get(selectedTest.key);
        if (idx !== undefined && idx !== -1) return idx;
      }
      return focusedIndex;
    }, [selectedTest, filteredIndexMap, focusedIndex]);

    // Deep linking: Handle id from URL
    // Bug fix: use filteredIndexMap (not flattened) so focusedIndex matches the
    // position in the filtered array that keyboard navigation operates on.
    useEffect(() => {
      const id = searchParams.get("id");
      if (id && flattened.length > 0) {
        const targetTest = flattened.find((t) => t.key === id);
        if (targetTest && (!selectedTest || selectedTest.key !== id)) {
          setSelectedTest(targetTest);
          setOpen(true);
          setExpandedFiles((prev) => {
            if (prev.has(targetTest.filePath)) return prev;
            const next = new Set(prev);
            next.add(targetTest.filePath);
            return next;
          });
          // Use filtered index so J/K navigation stays in sync
          const idx = filteredIndexMap.get(id) ?? -1;
          if (idx !== -1) {
            shouldScrollRef.current = true;
            setFocusedIndex(idx);
          }
        }
      }
    }, [searchParams, flattened, selectedTest, filteredIndexMap]);

    // #6: Clear search params when sheet is closed manually
    const handleClose = useCallback(() => {
      setOpen(false);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (next.has("id")) {
          next.delete("id");
        }
        return next;
      }, { replace: true });
    }, [setSearchParams]);

    // Resync focusedIndex and expanded files whenever filtered changes
    useEffect(() => {
      // Bug fix: if the sheet is open with a selectedTest, resync focusedIndex
      // to that test's new position in the filtered array instead of blindly
      // resetting to -1 (which would desync the sheet from keyboard navigation).
      setFocusedIndex((_prev) => {
        if (selectedTest) {
          const newIdx = orderedFiltered.findIndex((t) => t.key === selectedTest.key);
          // If the selected test is still in the filtered set, keep it focused;
          // otherwise fall back to -1 (it was filtered out).
          return newIdx !== -1 ? newIdx : -1;
        }
        return -1;
      });
    }, [orderedFiltered, selectedTest]);

    // ─── #9: Edge shake helper ───────────────────────────────────────────────
    const triggerEdgeShake = useCallback((edge: "top" | "bottom") => {
      setShakeEdge(edge);
      setTimeout(() => setShakeEdge(null), 500);
    }, []);

    // ─── #3: Ensure the file for a given test is expanded ───────────────────
    const ensureFileExpanded = useCallback((filePath: string) => {
      setExpandedFiles(prev => {
        if (prev.has(filePath)) return prev;
        const next = new Set(prev);
        next.add(filePath);
        return next;
      });
    }, []);

    // ─── Next / Previous Navigation Helpers (J / K) ────────────────────────
    const handleNext = useCallback(() => {
      if (orderedFiltered.length === 0) return;
      const currentIdx = selectedTest
        ? (filteredIndexMap.get(selectedTest.key) ?? focusedIndex)
        : focusedIndex;

      if (currentIdx < orderedFiltered.length - 1) {
        const nextIdx = currentIdx + 1;
        const nextTest = orderedFiltered[nextIdx];
        ensureFileExpanded(nextTest.filePath);
        shouldScrollRef.current = true;
        setFocusedIndex(nextIdx);
        if (open || selectedTest) {
          handleTestClick(nextTest);
        }
      } else {
        triggerEdgeShake("bottom");
      }
    }, [
      orderedFiltered,
      selectedTest,
      filteredIndexMap,
      focusedIndex,
      ensureFileExpanded,
      open,
      handleTestClick,
      triggerEdgeShake,
    ]);

    const handlePrev = useCallback(() => {
      if (orderedFiltered.length === 0) return;
      const currentIdx = selectedTest
        ? (filteredIndexMap.get(selectedTest.key) ?? focusedIndex)
        : focusedIndex;

      if (currentIdx > 0) {
        const prevIdx = currentIdx - 1;
        const prevTest = orderedFiltered[prevIdx];
        ensureFileExpanded(prevTest.filePath);
        shouldScrollRef.current = true;
        setFocusedIndex(prevIdx);
        if (open || selectedTest) {
          handleTestClick(prevTest);
        }
      } else if (currentIdx === -1 && orderedFiltered.length > 0) {
        const firstTest = orderedFiltered[0];
        ensureFileExpanded(firstTest.filePath);
        shouldScrollRef.current = true;
        setFocusedIndex(0);
        if (open || selectedTest) {
          handleTestClick(firstTest);
        }
      } else {
        triggerEdgeShake("top");
      }
    }, [
      orderedFiltered,
      selectedTest,
      filteredIndexMap,
      focusedIndex,
      ensureFileExpanded,
      open,
      handleTestClick,
      triggerEdgeShake,
    ]);

    /** ─────────────────────────────
     * Keyboard navigation J/K (and aliases ArrowDown/ArrowUp, Enter, Escape)
     * Fixes: #1 cross-file nav, #3 auto-expand, #4 K at -1, #5 spurious click,
     *        #6 Escape, #7 arrow aliases
     */
    useEffect(() => {
      const handleKeyDown = (e: KeyboardEvent) => {
        if (
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          (e.target as HTMLElement)?.isContentEditable
        ) {
          return;
        }

        // Avoid stealing Cmd+K or Ctrl+K which is reserved for CommandPalette
        if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
          return;
        }

        if (e.defaultPrevented) {
          return;
        }

        // Ignore keyboard shortcuts when a nested modal (screenshot, video, drawer, command palette) is open above the sheet
        const openDialogs = document.querySelectorAll('[role="dialog"][data-state="open"]').length;
        if (openDialogs > (open ? 1 : 0)) {
          return;
        }

        const key = e.key.toLowerCase();
        // Support J / K, ArrowDown / ArrowUp, and Ctrl+J
        const isNext = (key === "j" || key === "arrowdown") && !e.metaKey && !e.altKey;
        const isPrev = (key === "k" || key === "arrowup") && !e.metaKey && !e.ctrlKey && !e.altKey;
        const isEnter = key === "enter";
        const isEscape = key === "escape";

        if (isNext || isPrev || isEnter || isEscape) {
          // Prevent default scroll for arrow keys, vim keys, enter
          if (isNext || isPrev || isEnter) e.preventDefault();
        } else {
          return;
        }

        // #6: Escape closes the sheet
        if (isEscape) {
          if (open) handleClose();
          return;
        }

        if (isNext) {
          handleNext();
        } else if (isPrev) {
          handlePrev();
        } else if (isEnter && focusedIndex >= 0 && orderedFiltered[focusedIndex]) {
          handleTestClick(orderedFiltered[focusedIndex]);
        }
      };

      window.addEventListener("keydown", handleKeyDown);
      return () => window.removeEventListener("keydown", handleKeyDown);
    }, [
      handleNext,
      handlePrev,
      handleClose,
      open,
      focusedIndex,
      orderedFiltered,
      handleTestClick,
    ]);

    /** ─────────────────────────────
     * Virtualization Logic
     */
    const virtualData = useMemo(() => {
      const data: any[] = [];
      sortedGroups.forEach((group) => {
        data.push({
          type: "header",
          filePath: group.filePath,
          suites: group.suites,
          counts: group.counts,
          key: `header:${group.filePath}`,
        });

        if (expandedFiles.has(group.filePath)) {
          group.testsInFile.forEach((t) => {
            data.push({
              type: "test",
              test: t,
              key: t.key,
            });
          });
        }
      });
      return data;
    }, [sortedGroups, expandedFiles]);

    const rowVirtualizer = useVirtualizer({
      count: virtualData.length,
      getScrollElement: () => parentRef.current,
      estimateSize: (index) => (virtualData[index]?.type === 'header' ? 52 : 72),
      overscan: 10,
    });

    // Scroll to focused index — only when triggered by keyboard navigation.
    // Using shouldScrollRef prevents header expand/collapse clicks from
    // scrolling to the last-focused test whenever virtualData recomputes.
    useEffect(() => {
      if (!shouldScrollRef.current) return;
      shouldScrollRef.current = false;
      if (focusedIndex >= 0 && orderedFiltered[focusedIndex]) {
        const testKey = orderedFiltered[focusedIndex].key;
        const virtualIdx = virtualData.findIndex(item => item.key === testKey);
        if (virtualIdx !== -1) {
          rowVirtualizer.scrollToIndex(virtualIdx, { align: 'center', behavior: 'smooth' });
        }
      }
    }, [focusedIndex, orderedFiltered, virtualData, rowVirtualizer]);

    // #12: Move native browser focus to the focused row element
    useEffect(() => {
      if (focusedIndex >= 0 && focusedRowRef.current) {
        focusedRowRef.current.focus({ preventScroll: true });
      }
    }, [focusedIndex]);

    /** ─────────────────────────────
     * Render precomputed status summary for a file header
     */
    const renderStatusSummary = (counts: {
      passed: number;
      failed: number;
      flaky: number;
      skipped: number;
    }) => {
      if (!counts) return null;
      return (
        <div className="flex items-center gap-3 text-[11px] font-medium tabular-nums">
          {counts.passed > 0 && (
            <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <span className="size-1.5 rounded-full bg-emerald-500" />
              <span>{counts.passed} passed</span>
            </span>
          )}
          {counts.failed > 0 && (
            <span className="inline-flex items-center gap-1.5 text-destructive">
              <span className="size-1.5 rounded-full bg-destructive" />
              <span>{counts.failed} failed</span>
            </span>
          )}
          {counts.flaky > 0 && (
            <span className="inline-flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
              <span className="size-1.5 rounded-full bg-amber-500" />
              <span>{counts.flaky} flaky</span>
            </span>
          )}
          {counts.skipped > 0 && (
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span className="size-1.5 rounded-full bg-slate-400" />
              <span>{counts.skipped} skipped</span>
            </span>
          )}
        </div>
      );
    };

    /** ─────────────────────────────
     * Render leaf node test
     * #10: Uses filteredIndexMap for O(1) lookup instead of findIndex
     * #12: Sets tabIndex and focusedRowRef for native focus
     */
    const renderTest = (test: TestResultItem) => {
      // #10: O(1) lookup
      const idx = filteredIndexMap.get(test.key) ?? -1;
      const isFocused = idx === focusedIndex;
      return (
        <motion.div
          key={test.key}
          ref={isFocused ? focusedRowRef : null}
          // #12: Accessibility — native focus for keyboard users
          tabIndex={isFocused ? 0 : -1}
          role="button"
          aria-current={isFocused ? "true" : undefined}
          initial={{ y: -6, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -6, opacity: 0 }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className={cn(
            "text-xs cursor-pointer transition-colors group border-b border-border/30 py-3 pr-3 pl-4 h-full flex flex-col justify-center hover:bg-muted/40 outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            isFocused
              ? "border-l-2 border-l-primary bg-primary/[0.06] dark:bg-primary/[0.1]"
              : "border-l-2 border-l-transparent"
          )}
          onClick={() => {
            setFocusedIndex(idx);
            handleTestClick(test);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              handleTestClick(test);
            }
          }}
        >
          <div className="flex items-center justify-between gap-3 min-w-0">
            <span className="inline-flex items-center gap-2 min-w-0 flex-1">
              <StatusDot status={test.status} />
              <TruncatedTooltip
                text={test.title}
                className="font-semibold text-xs text-foreground group-hover:text-primary transition-colors flex-1"
              />
            </span>
          </div>
          <div className="mt-1.5 text-muted-foreground text-[10.5px] flex flex-wrap gap-x-4 gap-y-1.5 min-w-0">
            {test.suite && (
              <span className="font-medium text-foreground/70 inline-flex items-center gap-1 min-w-0">
                Suite:&nbsp;
                <TruncatedTooltip
                  text={test.suite}
                  className="font-semibold text-foreground/80 max-w-[160px]"
                />
              </span>
            )}
            <span>Duration: <span className="font-semibold text-foreground/80">{formatDuration(test.duration)}</span></span>
            {test.retryAttemptCount > 0 && (
              <span className="text-amber-500 dark:text-amber-400 font-semibold bg-amber-500/[0.08] px-1.5 py-0.2 rounded-md">Retry: {test.retryAttemptCount}</span>
            )}
            {test.projectName && (
              <span className="inline-flex items-center gap-1 min-w-0">
                Project:&nbsp;
                <TruncatedTooltip
                  text={String(test.projectName)}
                  className="font-semibold text-foreground/80 max-w-[120px]"
                />
              </span>
            )}
            {test.testTags?.length ? (
              <span className="inline-flex items-center gap-1 min-w-0">
                Tags:&nbsp;
                <TruncatedTooltip
                  text={test.testTags.join(", ")}
                  className="font-semibold text-foreground/80 max-w-[160px]"
                />
              </span>
            ) : null}
          </div>
        </motion.div>
      );
    };

    /** ─────────────────────────────
     * Main Render
     */
    return (
      <>
        {/* Test Details Sheet */}
        <Sheet open={open} onOpenChange={(val) => {
          if (!val) handleClose();
          else setOpen(true);
        }}>
          <SheetContent
            side="right"
            onOpenAutoFocus={(e) => e.preventDefault()}
            onCloseAutoFocus={(e) => e.preventDefault()}
            className="
              inset-y-0 right-0 left-auto
              sm:!max-w-none
              w-[75vw] sm:w-[70vw] md:w-[65vw] lg:w-[60vw] xl:w-[75vw] 2xl:w-[50vw]
              max-w-[min(100vw-16px,1200px)]
              h-dvh sm:h-auto sm:max-h-[calc(100dvh)]
              overflow-y-auto overflow-x-hidden
            "
          >
            <SheetTitle className="sr-only">Test Details</SheetTitle>
            <TestDetails
              test={selectedTest}
              testHistories={tests.testHistories}
              allTests={flattened}
              onNext={handleNext}
              onPrevious={handlePrev}
              hasNext={currentIndex < orderedFiltered.length - 1}
              hasPrevious={currentIndex > 0}
              currentIndex={currentIndex}
              totalTests={orderedFiltered.length}
            />
            <SheetDescription className="sr-only">
              Test Details
            </SheetDescription>
          </SheetContent>
        </Sheet>

        {/* 🔍 Filter Bar & Actions */}
        <div className="mb-4 space-y-3">
          <FilterBar
            flattened={flattened}
            onFilter={setFiltered}
            onFilterActiveChange={setIsFilterActive}
          />

          <div className="flex flex-wrap items-center justify-between gap-2 px-1">
            <p className="text-xs text-muted-foreground tabular-nums">
              Showing{" "}
              <span className="font-semibold text-foreground">
                {orderedFiltered.length}
              </span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">
                {flattened.length}
              </span>{" "}
              tests
            </p>

            <div className="flex items-center gap-2">
              <Select
                value={sortOrder}
                onValueChange={(val) => setSortOrder(val as SortOrder)}
              >
                <SelectTrigger
                  aria-label="Sort tests"
                  className="h-8 w-[155px] rounded-lg border-border/40 bg-background/60 text-xs font-medium shadow-sm"
                >
                  <ArrowUpDown className="mr-1.5 h-3.5 w-3.5 text-muted-foreground" />
                  <SelectValue placeholder="Sort" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="default" className="text-xs rounded-lg">
                    Default order
                  </SelectItem>
                  <SelectItem value="slowest" className="text-xs rounded-lg">
                    Slowest first
                  </SelectItem>
                  <SelectItem value="fastest" className="text-xs rounded-lg">
                    Fastest first
                  </SelectItem>
                  <SelectItem value="failed" className="text-xs rounded-lg">
                    Failed first
                  </SelectItem>
                </SelectContent>
              </Select>

              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => setIsAllExpanded(!isAllExpanded)}
                    className={cn(
                      "p-2 rounded-lg transition-all border shadow-sm",
                      isAllExpanded
                        ? "bg-primary/10 text-primary border-primary/20 hover:bg-primary/20"
                        : "bg-muted text-muted-foreground hover:bg-muted-foreground/10"
                    )}
                    aria-label={isAllExpanded ? "Collapse All" : "Expand All"}
                  >
                    {isAllExpanded ? (
                      <ChevronsDownUp className="h-4 w-4" />
                    ) : (
                      <ChevronsUpDown className="h-4 w-4" />
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent>
                  {isAllExpanded ? "Collapse All" : "Expand All"}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>
        </div>

        {orderedFiltered.length === 0 ? (
          <p className="text-center py-4 text-muted-foreground">
            No tests match the current filters
          </p>
        ) : (
          // #9: Edge-shake animation wrapper
          <motion.div
            animate={
              shakeEdge === "bottom"
                ? { x: [0, -6, 6, -4, 4, -2, 2, 0] }
                : shakeEdge === "top"
                  ? { x: [0, 6, -6, 4, -4, 2, -2, 0] }
                  : { x: 0 }
            }
            transition={{ duration: 0.45, ease: "easeInOut" }}
          >
            <div
              ref={parentRef}
              role="region"
              aria-label="Test list"
              className="h-[calc(100vh-14rem)] overflow-auto border-t border-border/40 custom-scrollbar"
            >
              <div
                style={{
                  height: `${rowVirtualizer.getTotalSize()}px`,
                  width: '100%',
                  position: 'relative',
                }}
              >
                {rowVirtualizer.getVirtualItems().map((virtualItem) => {
                  const item = virtualData[virtualItem.index];
                  if (!item) return null;

                  const isHeader = item.type === 'header';

                  return (
                    <div
                      key={virtualItem.key}
                      data-index={virtualItem.index}
                      ref={rowVirtualizer.measureElement}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        transform: `translateY(${virtualItem.start}px)`,
                      }}
                    >
                      {isHeader ? (
                        <div
                          role="button"
                          tabIndex={0}
                          aria-expanded={expandedFiles.has(item.filePath)}
                          className={cn(
                            "border-b border-border/40 bg-muted/35 transition-colors cursor-pointer flex items-center justify-between py-2.5 px-3 min-h-[52px] hover:bg-muted/55 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                            expandedFiles.has(item.filePath) && "bg-muted/50"
                          )}
                          onClick={() => toggleFile(item.filePath)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              toggleFile(item.filePath);
                            }
                          }}
                        >
                          <div className="flex flex-1 items-center justify-between min-w-0 mr-2">
                            <h3 className="text-left font-semibold text-[13.5px] truncate text-foreground/90 mr-4">
                              {item.filePath}
                            </h3>
                            <div className="shrink-0">
                              {renderStatusSummary(item.counts)}
                            </div>
                          </div>
                          <motion.div
                            animate={{ rotate: expandedFiles.has(item.filePath) ? 180 : 0 }}
                            className={cn(
                              "shrink-0 rounded-full p-0.5 transition-colors",
                              expandedFiles.has(item.filePath) ? "text-primary" : "text-muted-foreground"
                            )}
                          >
                            <ChevronDown className="h-4 w-4" />
                          </motion.div>
                        </div>
                      ) : (
                        // #10: Pass test directly, no findIndex inside render
                        <div className="pl-5 h-full">
                          {renderTest(item.test)}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}

        {/* Floating Test Navigation when Sheet is closed */}
        {!open && filtered.length > 0 && (
          <div className="fixed bottom-6 right-6 z-40">
            <FloatingTestNavigation
              onNext={handleNext}
              onPrevious={handlePrev}
              hasNext={currentIndex < filtered.length - 1}
              hasPrevious={currentIndex > 0}
              currentIndex={currentIndex}
              totalTests={filtered.length}
            />
          </div>
        )}
      </>
    );
  }
);

TestList.displayName = "TestList";
