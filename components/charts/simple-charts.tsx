"use client";

import * as React from "react";
import { movingAverage } from "@/lib/stats";
import { ChartFrame } from "./chart-frame";

import { formatDate } from "@/lib/calc/format";

// Recharts loads with the drawing, only when a chart is about to appear.
const WeightPlot = React.lazy(() =>
  import("@/components/charts/plots").then((m) => ({ default: m.WeightPlot })),
);
const WeeklyBarsPlot = React.lazy(() =>
  import("@/components/charts/plots").then((m) => ({ default: m.WeeklyBarsPlot })),
);
const TimeLinePlot = React.lazy(() =>
  import("@/components/charts/plots").then((m) => ({ default: m.TimeLinePlot })),
);

const fmtDate = (t: number) => formatDate(t, { day: "numeric", month: "short" });

/** Body weight with a 7-entry moving average. Two series, both named in the legend. */
export function WeightChart({
  points,
  unit,
  height = 200,
}: {
  points: { date: number; value: number }[];
  unit: string;
  height?: number;
}) {
  const ma = movingAverage(
    points.map((p) => p.value),
    7,
  );
  const data = points.map((p, i) => ({ ...p, ma: Math.round(ma[i] * 10) / 10 }));
  if (data.length < 2) return null;
  const first = data[0].ma;
  const last = data[data.length - 1].ma;
  const diff = Math.round((last - first) * 10) / 10;
  return (
    <div>
      <ul className="text-fg-2 mb-2 flex gap-4 text-sm" aria-label="Legend">
        <li className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-[var(--text-3)]" aria-hidden /> Weigh-ins
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-0.5 w-4 rounded bg-[var(--chart-line)]" aria-hidden /> 7-day average
        </li>
      </ul>
      <ChartFrame
        summary={`Body weight over ${data.length} weigh-ins. The 7-day average moved ${diff >= 0 ? "up" : "down"} ${Math.abs(diff)} ${unit}, from ${first} to ${last} ${unit}.`}
        height={height}
        table={{
          columns: ["Date", `Weight (${unit})`, `7-day avg (${unit})`],
          rows: [...data].reverse().map((d) => [fmtDate(d.date), d.value, d.ma]),
        }}
      >
        <WeightPlot data={data} unit={unit} />
      </ChartFrame>
    </div>
  );
}

/** A single-series weekly bar chart (no legend: the heading names the series). */
export function WeeklyBars({
  rows,
  unit,
  label,
  height = 180,
  format = (v: number) => `${v}`,
}: {
  rows: { week: number; value: number }[];
  unit: string;
  label: string;
  height?: number;
  format?: (v: number) => string;
}) {
  const data = rows.map((r) => ({ ...r, label: fmtDate(r.week) }));
  const total = rows.reduce((t, r) => t + r.value, 0);
  return (
    <ChartFrame
      summary={`${label} per week over ${rows.length} weeks, ${format(Math.round(total * 10) / 10)} ${unit} in total.`}
      height={height}
      table={{
        columns: ["Week of", `${label} (${unit})`],
        rows: [...data].reverse().map((d) => [d.label, format(d.value)]),
      }}
    >
      <WeeklyBarsPlot data={data} unit={unit} label={label} format={format} />
    </ChartFrame>
  );
}

/** A single line over time with a custom value formatter (e.g. Hyrox race time). */
export function TimeLine({
  points,
  label,
  format,
  lowerIsBetter,
  height = 180,
}: {
  points: { date: number; value: number }[];
  label: string;
  format: (v: number) => string;
  lowerIsBetter?: boolean;
  height?: number;
}) {
  if (points.length < 2) return null;
  const first = points[0].value;
  const last = points[points.length - 1].value;
  const better = lowerIsBetter ? last < first : last > first;
  return (
    <ChartFrame
      summary={`${label} across ${points.length} entries: from ${format(first)} to ${format(last)}, ${better ? "improving" : "not yet improving"}.`}
      height={height}
      table={{
        columns: ["Date", label],
        rows: [...points].reverse().map((p) => [fmtDate(p.date), format(p.value)]),
      }}
    >
      <TimeLinePlot points={points} label={label} format={format} lowerIsBetter={lowerIsBetter} />
    </ChartFrame>
  );
}
