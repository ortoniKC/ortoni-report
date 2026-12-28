"use client";

import { motion } from "framer-motion";
import { Clock, Folder, Copy, Check, RefreshCw, Code2, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { useState } from "react";
import { StatusPill } from "../../common/statuspill";
import type { TestResultItem, TestStatus } from "@/lib/types/OrtoniReportData";
import { getIdeLinks, resolveTestLocation } from "@/lib/repro-utils";
import { copyToClipboard } from "@/lib/utils";

export function TestMeta({
  test,
  status,
  duration,
  projectName,
  suite,
  location,
  retryAttemptCount
}: {
  test: TestResultItem;
  status: TestStatus;
  duration: string;
  projectName: string;
  suite: string;
  location: string;
  retryAttemptCount: number;
}) {
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const { filePath: ideFile, line: ideLine, column: ideCol, isAbsolute } = resolveTestLocation(test);
  const { vscodeUrl, cursorUrl } = getIdeLinks(ideFile, ideLine, ideCol);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(location);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      console.error("Copy failed");
    }
  };

  const handleCopyPath = () => {
    if (ideFile) {
      const text = ideLine ? `${ideFile}:${ideLine}` : ideFile;
      copyToClipboard(text);
      setCopiedPath(true);
      setTimeout(() => setCopiedPath(false), 2000);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ delay: 0.1 }}
      className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
    >
      <StatusPill status={status} />
      {retryAttemptCount > 0 && (
        <div className="flex items-center gap-1">
          <RefreshCw className="h-4 w-4" />
          <span className="truncate max-w-[120px]">Retried: {retryAttemptCount}</span>
        </div>
      )}
      <div className="flex items-center gap-1">
        {duration ? (
          <>
            <Clock className="h-4 w-4" />
            <span>{duration}</span>
          </>
        ) : null}
      </div>
      <div className="flex items-center gap-1">
        <Folder className="h-4 w-4" />
        <span className="truncate max-w-[120px]">{projectName}</span>
      </div>

      {suite.length > 0 && (
        <span className="rounded-md bg-muted/60 px-2 py-0.5 text-xs font-medium text-foreground/80">
          {suite}
        </span>
      )}
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              className="cursor-pointer inline-flex items-center gap-1.5 rounded-md bg-muted/60 hover:bg-muted px-2 py-0.5 text-xs font-medium text-foreground/85 transition-colors"
              onClick={handleCopy}
            >
              <span>{location}</span>
              {copied ? (
                <Check className="h-3 w-3 text-green-500" />
              ) : (
                <Copy className="h-3 w-3 text-muted-foreground" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent>
            {copied ? "Copied!" : "Copy test location"}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>

      {ideFile && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs font-medium bg-muted/60 hover:bg-muted text-muted-foreground hover:text-foreground gap-1.5 rounded-md"
            >
              <Code2 className="h-3 w-3 text-sky-600 dark:text-sky-400" />
              <span>Open in IDE</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-52 text-xs">
            <DropdownMenuLabel className="text-[10px] text-muted-foreground uppercase font-semibold">
              Jump to Line {ideLine ? `(${ideLine})` : ""}
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {vscodeUrl && (
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = vscodeUrl;
                }}
                className="gap-2 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 text-blue-500" />
                <span>Open in VS Code</span>
              </DropdownMenuItem>
            )}
            {cursorUrl && (
              <DropdownMenuItem
                onClick={() => {
                  window.location.href = cursorUrl;
                }}
                className="gap-2 cursor-pointer"
              >
                <ExternalLink className="h-3.5 w-3.5 text-indigo-400" />
                <span>Open in Cursor</span>
              </DropdownMenuItem>
            )}
            {!isAbsolute && (
              <DropdownMenuItem
                onClick={handleCopyPath}
                className="gap-2 cursor-pointer"
              >
                {copiedPath ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-amber-500" />
                )}
                <div className="flex flex-col text-left">
                  <span>Copy for Cmd+P / Ctrl+P</span>
                  <span className="text-[10px] text-muted-foreground">Relative path</span>
                </div>
              </DropdownMenuItem>
            )}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={handleCopyPath}
              className="gap-2 cursor-pointer"
            >
              {copiedPath ? (
                <Check className="h-3.5 w-3.5 text-emerald-500" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedPath ? "Path Copied!" : "Copy Path & Line"}</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </motion.div>
  );
}
