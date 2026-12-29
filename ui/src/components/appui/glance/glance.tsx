"use client";

import type { Preferences, TestResultItem } from "@/lib/types/OrtoniReportData";
import {
  formatDuration,
  renderSuiteWithoutProjects,
} from "@/lib/utils";
import { memo, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { FilterBar } from "../common/filterBar";
import { cn } from "@/lib/utils";

const STATUS_DOT_CLASS: Record<string, string> = {
  passed: "bg-emerald-500",
  failed: "bg-red-500",
  interrupted: "bg-red-500",
  timedOut: "bg-amber-500",
  flaky: "bg-amber-500",
  skipped: "bg-slate-400",
  expected: "bg-slate-400",
  unexpected: "bg-red-500",
};

interface SuiteData {
  name: string;
  tests: TestResultItem[];
}

export const GlancePage = memo(
  (props: {
    tests: Record<string, Record<string, TestResultItem[]>>;
    showProject: Preferences;
  }) => {
    const { tests } = props;
    const navigate = useNavigate();

    // Flatten suites → tests, preserving real suite names
    const flattened = useMemo(() => {
      const suites: SuiteData[] = Object.entries(tests).flatMap(
        ([filePath, suiteData]) =>
          renderSuiteWithoutProjects(filePath, suiteData),
      );

      return suites.flatMap((suite) =>
        suite.tests.map((t) => ({
          ...t,
          suite: t.suite || suite.name,
        })),
      );
    }, [tests]);

    const [filtered, setFiltered] = useState(flattened);
    const [page, setPage] = useState(1);
    const pageSize = 15;

    const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));

    const currentPageData = useMemo(() => {
      const start = (page - 1) * pageSize;
      return filtered.slice(start, start + pageSize);
    }, [filtered, page]);

    // Reset page when filters change or when page is out of bounds
    useEffect(() => {
      if (page > totalPages) setPage(1);
    }, [filtered, totalPages, page]);

    const goToPage = (p: number) => {
      if (p < 1 || p > totalPages) return;
      setPage(p);
    };

    const openTest = (testKey: string) => {
      navigate(`/tests?id=${encodeURIComponent(testKey)}`);
    };

    return (
      <div className="flex flex-1 flex-col gap-2 p-2 pt-0 sm:gap-4 sm:p-4 overflow-hidden">
        <div className="min-h-[calc(100vh-4rem)] flex-1 rounded-lg p-3 sm:rounded-xl sm:p-4 md:p-6 overflow-hidden">
          <div className="mx-auto max-w-6xl space-y-4 sm:space-y-6 overflow-hidden h-full">
            <div className="px-2 sm:px-0">
              <p className="text-3xl font-bold tracking-tight sm:text-3xl">
                Test Glance
              </p>
            </div>
            <div className="mb-2">
              <FilterBar flattened={flattened} onFilter={setFiltered} />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              className="flex-1 flex flex-col overflow-hidden border-y border-border/40"
            >
              {filtered.length === 0 ? (
                <p className="text-center py-6 text-muted-foreground">
                  No tests match the current filters
                </p>
              ) : (
                <>
                  {/* Scrollable Table */}
                  <div className="flex-1 overflow-auto">
                    <table className="table-auto whitespace-nowrap min-w-[900px] w-full text-sm">
                      <thead className="bg-muted/40 border-b border-border/40 sticky top-0 z-10 text-xs text-muted-foreground">
                        <tr>
                          <th className="text-left font-medium px-3 py-2.5">File</th>
                          <th className="text-left font-medium px-3 py-2.5">Suite</th>
                          <th className="text-left font-medium px-3 py-2.5">Test</th>
                          <th className="text-left font-medium px-3 py-2.5">Project</th>
                          <th className="text-left font-medium px-3 py-2.5">Status</th>
                          <th className="text-left font-medium px-3 py-2.5">Duration</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border/30">
                        <AnimatePresence>
                          {currentPageData.map((r) => (
                            <motion.tr
                              key={r.key}
                              role="link"
                              tabIndex={0}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              exit={{ opacity: 0, y: -6 }}
                              transition={{ duration: 0.2 }}
                              onClick={() => openTest(r.key)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  openTest(r.key);
                                }
                              }}
                              className="group transition-colors hover:bg-muted/30 cursor-pointer focus:outline-none focus-visible:bg-muted/50"
                            >
                              <td
                                className="px-3 py-2.5 truncate max-w-[240px]"
                                title={r.location}
                              >
                                {r.location}
                              </td>
                              <td
                                className="px-3 py-2.5 truncate max-w-[280px]"
                                title={r.suite}
                              >
                                {r.suite}
                              </td>
                              <td
                                className="px-3 py-2.5 truncate max-w-[320px] font-medium"
                                title={r.title}
                              >
                                {r.title}
                              </td>
                              <td className="px-3 py-2.5 capitalize">
                                {r.projectName}
                              </td>
                              <td className="px-3 py-2.5">
                                <span className="inline-flex items-center gap-1.5 text-xs capitalize">
                                  <span
                                    className={cn(
                                      "size-2 rounded-full shrink-0",
                                      STATUS_DOT_CLASS[r.status] ?? "bg-slate-400",
                                    )}
                                  />
                                  <span>{r.status}</span>
                                </span>
                              </td>
                              <td className="px-3 py-2.5 tabular-nums">
                                {formatDuration(r.duration) || "-"}
                              </td>
                            </motion.tr>
                          ))}
                        </AnimatePresence>
                      </tbody>
                    </table>
                  </div>

                  {/* Pagination */}
                  <div className="flex items-center justify-between px-3 py-2.5 border-t border-border/40 text-xs text-muted-foreground">
                    <span>
                      Page {page} of {totalPages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        className="px-2 py-1 rounded bg-muted hover:bg-muted/70 disabled:opacity-50"
                        onClick={() => goToPage(page - 1)}
                        disabled={page <= 1}
                      >
                        Prev
                      </button>
                      <button
                        className="px-2 py-1 rounded bg-muted hover:bg-muted/70 disabled:opacity-50"
                        onClick={() => goToPage(page + 1)}
                        disabled={page >= totalPages}
                      >
                        Next
                      </button>
                    </div>
                  </div>
                </>
              )}
            </motion.div>
          </div>
        </div>
      </div>
    );
  },
);
