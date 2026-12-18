"use client";

/*
 * The Recharts drawings behind every chart. This module is loaded lazily (see LazyPlot users), so
 * Recharts' code is only downloaded and parsed once a chart is about to appear on screen. The
 * summaries, legends, tables and controls around each chart live with the chart components.
 */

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
import { CHART_GROUPS } from "@/lib/progress";
import { formatPace } from "@/lib/calc/cardio";
import { formatDate, formatDuration } from "@/lib/calc/format";
import type { ExercisePoint } from "@/lib/stats";
import { AXIS_PROPS, ChartTooltip } from "./chart-frame";
import { GROUP_COLOUR } from "./group-colours";

const fmtDate = (t: number) => formatDate(t, { day: "numeric", month: "short" });

export function WeightPlot({
  data,
  unit,
}: {
  data: { date: number; value: number; ma: number }[];
  unit: string;
}) {
  return (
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
  );
}

export function WeeklyBarsPlot({
  data,
  unit,
  label,
  format,
}: {
  data: { week: number; value: number; label: string }[];
  unit: string;
  label: string;
  format: (v: number) => string;
}) {
  return (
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
  );
}

export function TimeLinePlot({
  points,
  label,
  format,
  lowerIsBetter,
}: {
  points: { date: number; value: number }[];
  label: string;
  format: (v: number) => string;
  lowerIsBetter?: boolean;
}) {
  return (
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
  );
}

export function GroupVolumePlot({
  data,
}: {
  data: ({ label: string } & Record<(typeof CHART_GROUPS)[number], number>)[];
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        accessibilityLayer={false}
        data={data}
        margin={{ top: 8, right: 4, bottom: 0, left: -18 }}
        barCategoryGap="22%"
      >
        <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
        <XAxis dataKey="label" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...AXIS_PROPS} allowDecimals={false} width={44} />
        <Tooltip
          cursor={{ fill: "var(--surface-2)" }}
          content={({ active, payload, label }) =>
            active && payload?.length ? (
              <ChartTooltip
                title={`Week of ${label}`}
                rows={[...payload]
                  .reverse()
                  .filter((p) => Number(p.value) > 0)
                  .map((p) => ({
                    label: String(p.name),
                    value: `${p.value} sets`,
                    colour: GROUP_COLOUR[p.name as keyof typeof GROUP_COLOUR],
                  }))}
              />
            ) : null
          }
        />
        {CHART_GROUPS.map((g, i) => (
          <Bar
            key={g}
            dataKey={g}
            stackId="sets"
            fill={GROUP_COLOUR[g]}
            stroke="var(--surface-1)"
            strokeWidth={2}
            radius={i === CHART_GROUPS.length - 1 ? [4, 4, 0, 0] : 0}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  );
}

export type ExercisePlotMetric = "e1rm" | "top" | "volume" | "reps" | "pace" | "duration";

export function ExercisePlot({
  rows,
  metric,
  distanceUnit,
  label,
  fmt,
  hasTrend,
  onOpen,
}: {
  rows: (ExercisePoint & { v: number; t?: number })[];
  metric: ExercisePlotMetric;
  distanceUnit: "km" | "mi";
  label: string;
  fmt: (v: number) => string;
  hasTrend: boolean;
  onOpen: (sessionId: string) => void;
}) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart
        accessibilityLayer={false}
        data={rows}
        margin={{ top: 8, right: 8, bottom: 0, left: -12 }}
        onClick={(e) => {
          const idx =
            typeof e?.activeTooltipIndex === "number"
              ? e.activeTooltipIndex
              : Number(e?.activeTooltipIndex);
          const p = Number.isFinite(idx) ? rows[idx] : undefined;
          if (p) onOpen(p.sessionId);
        }}
      >
        <CartesianGrid stroke="var(--chart-grid)" vertical={false} />
        <XAxis dataKey="date" tickFormatter={fmtDate} {...AXIS_PROPS} minTickGap={28} />
        <YAxis
          {...AXIS_PROPS}
          width={52}
          reversed={metric === "pace"}
          domain={["auto", "auto"]}
          tickFormatter={(v: number) =>
            metric === "pace"
              ? formatPace(v, distanceUnit)
              : metric === "duration"
                ? formatDuration(v)
                : `${Math.round(v)}`
          }
        />
        <Tooltip
          cursor={{ stroke: "var(--border-strong)", strokeWidth: 1 }}
          content={({ active, payload }) => {
            const p = payload?.[0]?.payload as (typeof rows)[number] | undefined;
            if (!active || !p) return null;
            return (
              <ChartTooltip
                title={fmtDate(p.date)}
                rows={[
                  { label, value: fmt(p.v) },
                  ...(p.pr ? [{ label: "Personal record", value: "★" }] : []),
                ]}
              />
            );
          }}
        />
        {hasTrend ? (
          <Line
            dataKey="t"
            stroke="var(--text-3)"
            strokeWidth={1.5}
            strokeDasharray="4 4"
            dot={false}
            activeDot={false}
            isAnimationActive={false}
          />
        ) : null}
        <Line
          dataKey="v"
          stroke="var(--chart-line)"
          strokeWidth={2}
          dot={(props: { cx?: number; cy?: number; payload?: { pr: boolean }; index?: number }) =>
            props.payload?.pr && props.cx !== undefined && props.cy !== undefined ? (
              <circle
                key={props.index}
                cx={props.cx}
                cy={props.cy}
                r={5}
                fill="var(--chart-line)"
                stroke="var(--surface-1)"
                strokeWidth={2}
              />
            ) : (
              <g key={props.index} />
            )
          }
          activeDot={{
            r: 6,
            stroke: "var(--surface-1)",
            strokeWidth: 2,
            fill: "var(--chart-line)",
            style: { cursor: "pointer" },
          }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
