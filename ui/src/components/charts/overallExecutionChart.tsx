"use client";

import * as React from "react";
import { Label, Pie, PieChart, Sector } from "recharts";
import type { PieSectorDataItem } from "recharts/types/polar/Pie";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  type ChartConfig,
  ChartContainer,
  ChartStyle,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import type { Summary } from "@/lib/types/OrtoniReportData";
import { cn } from "@/lib/utils";
import { memo } from "react";

export const description = "An interactive pie chart";

const chartConfig = {
  tests: {
    label: "Tests",
  },
  pass: {
    label: "Passed",
    color: "var(--chart-2)",
  },
  failed: {
    label: "Failed",
    color: "var(--chart-5)",
  },
  skip: {
    label: "Skipped",
    color: "var(--chart-1)",
  },
  retry: {
    label: "Retry",
    color: "var(--chart-4)",
  },
  flaky: {
    label: "Flaky",
    color: "var(--chart-3)",
  },
} satisfies ChartConfig;

export const OverallExecutionResult = memo((props: { summary: Summary; className?: string; borderless?: boolean }) => {
  const { summary, className, borderless } = props;
  const summaryChartData = React.useMemo(
    () => [
      {
        status: "pass",
        tests: summary.overAllResult.pass,
        fill: "var(--color-pass)",
      },
      {
        status: "failed",
        tests: summary.overAllResult.fail,
        fill: "var(--color-failed)",
      },
      {
        status: "skip",
        tests: summary.overAllResult.skip,
        fill: "var(--color-skip)",
      },
      {
        status: "retry",
        tests: summary.overAllResult.retry,
        fill: "var(--color-retry)",
      },
      {
        status: "flaky",
        tests: summary.overAllResult.flaky,
        fill: "var(--color-flaky)",
      },
    ],
    [
      summary.overAllResult.pass,
      summary.overAllResult.fail,
      summary.overAllResult.skip,
      summary.overAllResult.retry,
      summary.overAllResult.flaky,
    ]
  );
  const id = "overallExecutionChart";
  const [activestatus, setActivestatus] = React.useState(() => {
    const firstAvailable = summaryChartData.find((item) => item.tests > 0);
    return firstAvailable?.status || "";
  });

  const activeIndex = React.useMemo(() => {
    return summaryChartData.findIndex((item) => item.status === activestatus);
  }, [activestatus, summaryChartData]);

  const activeItem =
    activeIndex >= 0 ? summaryChartData[activeIndex] : undefined;

  const availableStatuses = summaryChartData.filter((item) => item.tests > 0);

  return (
    <Card data-chart={id} className={`flex flex-col ${borderless ? "bg-transparent border-0 shadow-none" : ""} ${className || ""}`}>
      <ChartStyle id={id} config={chartConfig} />
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-0">
        <div className="grid gap-1">
          <CardTitle>Summary</CardTitle>
          <CardDescription>Overall execution results</CardDescription>
        </div>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col items-center justify-center gap-3 pb-2">
        <ChartContainer
          id={id}
          config={chartConfig}
          className="mx-auto aspect-square w-full max-w-[260px] h-[220px]"
        >
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Pie
              data={summaryChartData}
              dataKey="tests"
              nameKey="status"
              innerRadius={56}
              strokeWidth={5}
              activeIndex={activeIndex >= 0 ? activeIndex : undefined}
              onMouseEnter={(_, index) => {
                const hovered = summaryChartData[index];
                if (hovered && hovered.tests > 0) {
                  setActivestatus(hovered.status);
                }
              }}
              activeShape={({
                outerRadius = 0,
                ...props
              }: PieSectorDataItem) => (
                <g>
                  <Sector {...props} outerRadius={outerRadius + 8} />
                  <Sector
                    {...props}
                    outerRadius={outerRadius + 20}
                    innerRadius={outerRadius + 10}
                  />
                </g>
              )}
            >
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    const activeConfig = activeItem
                      ? chartConfig[activeItem.status as keyof typeof chartConfig]
                      : undefined;
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={viewBox.cy}
                          className="fill-foreground text-3xl font-bold"
                        >
                          {(activeItem?.tests ?? 0).toLocaleString()}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) + 22}
                          className="fill-muted-foreground text-xs"
                        >
                          {activeConfig?.label ?? "Tests"}
                        </tspan>
                      </text>
                    );
                  }
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>

        {availableStatuses.length > 0 && (
          <div
            className="flex flex-wrap items-center justify-center gap-1.5"
            role="list"
            aria-label="Execution status breakdown"
          >
            {availableStatuses.map((item) => {
              const config = chartConfig[item.status as keyof typeof chartConfig];
              if (!config) return null;
              const isActive = item.status === activestatus;
              return (
                <button
                  key={item.status}
                  type="button"
                  onMouseEnter={() => setActivestatus(item.status)}
                  onClick={() => setActivestatus(item.status)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs transition-colors cursor-pointer",
                    isActive
                      ? "bg-muted text-foreground font-medium"
                      : "text-muted-foreground hover:bg-muted/50 hover:text-foreground",
                  )}
                >
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: `var(--color-${item.status})` }}
                  />
                  <span>{config.label}</span>
                  <span className="tabular-nums text-[11px] opacity-80">
                    {item.tests}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
});
