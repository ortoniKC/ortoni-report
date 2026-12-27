"use client";

import { useRef, useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function TestTitle({ title }: { title: string }) {
  const [isOverflowing, setIsOverflowing] = useState(false);
  const ref = useRef<HTMLHeadingElement>(null);

  const checkOverflow = () => {
    const el = ref.current;
    if (el) {
      setIsOverflowing(el.scrollWidth > el.clientWidth);
    }
  };

  useEffect(() => {
    checkOverflow();
    window.addEventListener("resize", checkOverflow);
    return () => window.removeEventListener("resize", checkOverflow);
  }, [title]);

  const headingElement = (
    <motion.h2
      ref={ref}
      onMouseEnter={checkOverflow}
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={cn("text-xl font-semibold truncate mb-2", isOverflowing && "cursor-help")}
    >
      {title}
    </motion.h2>
  );

  if (!isOverflowing) {
    return headingElement;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {headingElement}
      </TooltipTrigger>
      <TooltipContent side="bottom" align="start" className="max-w-md break-words">
        {title}
      </TooltipContent>
    </Tooltip>
  );
}
