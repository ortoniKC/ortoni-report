"use client";

import { useState } from "react";
import { Terminal, Copy, Check, ExternalLink, Play, Bug, Layout, Code2 } from "lucide-react";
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
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { TestResultItem } from "@/lib/types/OrtoniReportData";
import { generatePlaywrightCommand, getIdeLinks, resolveTestLocation, type ReproMode } from "@/lib/repro-utils";
import { copyToClipboard } from "@/lib/utils";

interface ReproBarProps {
  test: TestResultItem;
  className?: string;
}

export function ReproBar({ test, className }: ReproBarProps) {
  const [mode, setMode] = useState<ReproMode>("default");
  const [copied, setCopied] = useState(false);
  const [copiedPath, setCopiedPath] = useState(false);

  const command = generatePlaywrightCommand(test, mode);

  // Robust path resolution across annotations, errors, and test.location
  const { filePath: ideFile, line: ideLine, column: ideCol, isAbsolute } = resolveTestLocation(test);
  const { vscodeUrl, cursorUrl } = getIdeLinks(ideFile, ideLine, ideCol);

  const handleCopyCommand = () => {
    copyToClipboard(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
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
    <div
      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-2 sm:p-2.5 rounded-xl border border-border/60 bg-muted/40 dark:bg-muted/20 text-foreground shadow-xs backdrop-blur-sm ${className || ""}`}
    >
      {/* Command prompt display */}
      <div className="flex items-center gap-2 min-w-0 flex-1 font-mono text-xs">
        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 shrink-0 font-semibold select-none">
          <Terminal className="h-3.5 w-3.5" />
          <span>$</span>
        </div>
        <span
          className="truncate text-foreground/90 dark:text-neutral-200 select-all cursor-text font-medium"
          title={command}
        >
          {command}
        </span>
      </div>

      {/* Action buttons */}
      <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
        {/* Mode selector dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-background/80 dark:hover:bg-muted/50 rounded-lg gap-1 border border-border/40 sm:border-transparent"
            >
              {mode === "default" && <Play className="h-3 w-3 text-muted-foreground" />}
              {mode === "headed" && <Play className="h-3 w-3 text-blue-600 dark:text-blue-400" />}
              {mode === "debug" && <Bug className="h-3 w-3 text-amber-600 dark:text-amber-400" />}
              {mode === "ui" && <Layout className="h-3 w-3 text-purple-600 dark:text-purple-400" />}
              <span className="capitalize">{mode}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-36 text-xs">
            <DropdownMenuLabel className="text-[10px] text-muted-foreground uppercase font-semibold">
              Run Flag
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => setMode("default")} className="gap-2 cursor-pointer">
              <Play className="h-3.5 w-3.5" />
              <span>Headless</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMode("headed")} className="gap-2 cursor-pointer">
              <Play className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>--headed</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMode("debug")} className="gap-2 cursor-pointer">
              <Bug className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
              <span>--debug</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => setMode("ui")} className="gap-2 cursor-pointer">
              <Layout className="h-3.5 w-3.5 text-purple-600 dark:text-purple-400" />
              <span>--ui</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Copy command button */}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCopyCommand}
              className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-background/80 dark:hover:bg-muted/50 rounded-lg gap-1.5 border border-border/40 sm:border-transparent"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold">Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent side="top">Copy Playwright CLI command</TooltipContent>
        </Tooltip>

        {/* Open in IDE button (if location is resolved) */}
        {ideFile && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-[11px] font-medium text-muted-foreground hover:text-foreground hover:bg-background/80 dark:hover:bg-muted/50 rounded-lg gap-1 border border-border/40 sm:border-transparent"
              >
                <Code2 className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span className="hidden md:inline">Open in IDE</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-52 text-xs">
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
      </div>
    </div>
  );
}
