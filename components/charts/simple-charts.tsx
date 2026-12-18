"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { movingAverage } from "@/lib/stats";
import { AXIS_PROPS, ChartFrame, ChartTooltip } from "./chart-frame";
import { formatDate } from "@/lib/calc/format";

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
        <ResponsiveContainer width="100%" height="100%">
          <LineChart
            accessibilityLayer={false}
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
          >
            <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
            <XAxis dataKey="date" tickFormatter={fmtDate} {...AXIS_PROPS} minTickGap={28} />
            <YAxis
              {...AXIS_PROPS}
              width={48}
              domain={["dataMin - 1", "dataMax + 1"]}
              tickFormatter={(v: number) => `${Math.round(v)}`}
            />
            <Tooltip
              cursor={{ stroke: "var(--border-strong)" }}
              content={({ active, payload }) => {
                const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
                return active && p ? (
                  <ChartTooltip
                    title={fmtDate(p.date)}
                    rows={[
                      { label: "Weigh-in", value: `${p.value} ${unit}` },
                      { label: "7-day avg", value: `${p.ma} ${unit}`, colour: "var(--chart-line)" },
                    ]}
                  />
                ) : null;
              }}
            />
            <Line
              dataKey="value"
              stroke="transparent"
              dot={{ r: 2.5, fill: "var(--text-3)", strokeWidth: 0 }}
              activeDot={{ r: 4 }}
              isAnimationActive={false}
            />
            <Line
              dataKey="ma"
              stroke="var(--chart-line)"
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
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
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          accessibilityLayer={false}
          data={data}
          margin={{ top: 8, right: 4, bottom: 0, left: -18 }}
          barCategoryGap="25%"
        >
          <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
          <XAxis dataKey="label" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={18} />
          <YAxis {...AXIS_PROPS} width={44} allowDecimals={false} />
          <Tooltip
            cursor={{ fill: "var(--surface-2)" }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as (typeof data)[number] | undefined;
              return active && p ? (
                <ChartTooltip
                  title={`Week of ${p.label}`}
                  rows={[{ label, value: `${format(p.value)} ${unit}` }]}
                />
              ) : null;
            }}
          />
          <Bar
            dataKey="value"
            fill="var(--chart-line)"
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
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
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          accessibilityLayer={false}
          data={points}
          margin={{ top: 8, right: 8, bottom: 0, left: -6 }}
        >
          <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
          <XAxis dataKey="date" tickFormatter={fmtDate} {...AXIS_PROPS} minTickGap={28} />
          <YAxis
            {...AXIS_PROPS}
            width={56}
            reversed={lowerIsBetter}
            domain={["auto", "auto"]}
            tickFormatter={format}
          />
          <Tooltip
            cursor={{ stroke: "var(--border-strong)" }}
            content={({ active, payload }) => {
              const p = payload?.[0]?.payload as { date: number; value: number } | undefined;
              return active && p ? (
                <ChartTooltip title={fmtDate(p.date)} rows={[{ label, value: format(p.value) }]} />
              ) : null;
            }}
          />
          <Line
            dataKey="value"
            stroke="var(--chart-line)"
            strokeWidth={2}
            dot={{ r: 3.5, fill: "var(--chart-line)", stroke: "var(--surface-1)", strokeWidth: 2 }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartFrame>
  );
}
