"use client";

import { useRef, useState, useEffect } from "react";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function TruncatedTooltip({
  text,
  className,
  as = "span",
}: {
  text: string;
  className?: string;
  as?: "span" | "h2" | "h3" | "h4" | "p";
}) {
  const [isOverflowing, setIsOverflowing] = useState(false);
  const ref = useRef<HTMLElement>(null);

  const checkOverflow = () => {
    const el = ref.current;
    if (el) {
      // Use scrollWidth > clientWidth to detect if the text is truncated
      setIsOverflowing(el.scrollWidth > el.clientWidth);
    }
  };

  useEffect(() => {
    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, [text]);

  const Tag = as;

  const element = (
    <Tag
      ref={ref as any}
      onMouseEnter={checkOverflow}
      className={cn("truncate block max-w-full min-w-0", className, isOverflowing && "cursor-help")}
    >
      {text}
    </Tag>
  );

  if (!isOverflowing) {
    return element;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {element}
      </TooltipTrigger>
      <TooltipContent side="top" align="start" className="max-w-lg break-words [word-break:break-word] max-h-60 overflow-y-auto">
        {text}
      </TooltipContent>
    </Tooltip>
  );
}
