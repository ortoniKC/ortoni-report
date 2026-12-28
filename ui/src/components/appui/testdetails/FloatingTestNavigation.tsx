"use client";

import { memo } from "react";
import { ChevronUp, ChevronDown } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

interface FloatingTestNavigationProps {
  onNext: () => void;
  onPrevious: () => void;
  hasNext: boolean;
  hasPrevious: boolean;
  currentIndex?: number;
  totalTests?: number;
  className?: string;
}

export const FloatingTestNavigation = memo(function FloatingTestNavigation({
  onNext,
  onPrevious,
  hasNext,
  hasPrevious,
  currentIndex,
  totalTests,
  className,
}: FloatingTestNavigationProps) {
  const currentNum =
    currentIndex !== undefined && currentIndex >= 0 ? currentIndex + 1 : 0;
  const totalNum = totalTests ?? 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 8, scale: 0.95 }}
      transition={{ duration: 0.2, ease: "easeOut" }}
      className={cn(
        "flex items-center gap-1 p-1 rounded-full",
        "bg-background/90 dark:bg-card/90 backdrop-blur-md",
        "border border-border/80 shadow-lg dark:shadow-black/50",
        "ring-1 ring-black/5 dark:ring-white/10",
        "transition-all duration-200 hover:shadow-xl hover:border-border",
        className
      )}
      role="toolbar"
      aria-label="Test navigation controls"
    >
      {/* Previous Button */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onPrevious}
            disabled={!hasPrevious}
            aria-label="Previous test (K)"
            className="h-8 w-8 rounded-full transition-all hover:bg-muted active:scale-95 text-foreground/80 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronUp className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="flex items-center gap-1.5 text-xs">
          <span>Previous test</span>
          <kbd className="inline-flex h-4 items-center rounded border border-border/50 bg-muted/40 px-1 font-mono text-[10px] font-medium">
            K / ↑
          </kbd>
        </TooltipContent>
      </Tooltip>

      {/* Index indicator */}
      {totalNum > 0 && (
        <div className="flex items-center px-1.5 min-w-[50px] justify-center text-[11px] font-semibold text-muted-foreground select-none tabular-nums border-x border-border/40">
          <span>{currentNum > 0 ? currentNum : "-"}</span>
          <span className="mx-0.5 opacity-50">/</span>
          <span>{totalNum}</span>
        </div>
      )}

      {/* Next Button */}
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={onNext}
            disabled={!hasNext}
            aria-label="Next test (J)"
            className="h-8 w-8 rounded-full transition-all hover:bg-muted active:scale-95 text-foreground/80 hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
          >
            <ChevronDown className="h-4 w-4" />
          </Button>
        </TooltipTrigger>
        <TooltipContent side="top" className="flex items-center gap-1.5 text-xs">
          <span>Next test</span>
          <kbd className="inline-flex h-4 items-center rounded border border-border/50 bg-muted/40 px-1 font-mono text-[10px] font-medium">
            J / ↓
          </kbd>
        </TooltipContent>
      </Tooltip>
    </motion.div>
  );
});
