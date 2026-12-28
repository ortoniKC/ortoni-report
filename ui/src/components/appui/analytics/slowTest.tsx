import { type SlowTest } from "@/lib/types/OrtoniReportData";
import { AnimatePresence, motion } from "framer-motion";
import { memo } from "react";
import { ScrollArea } from "../../ui/scroll-area";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../ui/table";
import { formatDuration } from "@/lib/utils";

export const SlowTests = memo(
  (props: { slowTest: SlowTest[]; title: string }) => {
    const { slowTest, title } = props;
    return (
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="border-t border-border/40 pt-5 space-y-3"
      >
        <div className="px-1">
          <h3 className="text-base font-semibold tracking-tight">{title}</h3>
          <p className="text-xs text-muted-foreground">
            {title.includes("Slow")
              ? "Showing the slowest tests over the time"
              : "Showing the flaky tests over the time"}
          </p>
        </div>

        {slowTest.length === 0 ? (
          <p className="text-center py-6 text-sm text-muted-foreground border-y border-border/40">
            Not enough data to display {title.toLowerCase()}
          </p>
        ) : (
          <ScrollArea className="w-full hide-scrollbar border-y border-border/40">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow className="border-border/40 hover:bg-transparent">
                  <TableHead className="text-left text-xs font-medium">S.no</TableHead>
                  <TableHead className="text-left text-xs font-medium">Test</TableHead>
                  <TableHead className="text-left text-xs font-medium">
                    Average Duration
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                <AnimatePresence>
                  {slowTest.map((r, i) => (
                    <motion.tr
                      key={r.test_id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2 }}
                      className="border-b border-border/30 last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <TableCell className="max-w-[240px] truncate tabular-nums">
                        {i + 1}
                      </TableCell>
                      <TableCell className="max-w-[240px] truncate font-medium">
                        {r.test_id}
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate tabular-nums">
                        {formatDuration(r.avg_duration)}
                      </TableCell>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </motion.section>
    );
  }
);
