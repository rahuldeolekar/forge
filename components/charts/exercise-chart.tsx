"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import type { Exercise, SetLog } from "@/lib/schemas";
import { exerciseSeries, linearTrend, type ExercisePoint } from "@/lib/stats";
import { displayWeight } from "@/lib/calc/units";
import { formatPace } from "@/lib/calc/cardio";
import { formatDuration, formatDate } from "@/lib/calc/format";
import { Segmented } from "@/components/ui/inputs";
import { EmptyState } from "@/components/ui/misc";
import { ChartFrame } from "./chart-frame";

// Recharts loads with the drawing, only when a chart is about to appear.
const ExercisePlot = React.lazy(() =>
  import("@/components/charts/plots").then((m) => ({ default: m.ExercisePlot })),
);

type Metric = "e1rm" | "top" | "volume" | "reps" | "pace" | "duration";

const fmtDate = (t: number) => formatDate(t, { day: "numeric", month: "short" });

export function metricsFor(e: Pick<Exercise, "trackingType">): { value: Metric; label: string }[] {
  switch (e.trackingType) {
    case "weight_reps":
      return [
        { value: "e1rm", label: "Est. 1RM" },
        { value: "top", label: "Top set" },
        { value: "volume", label: "Volume" },
      ];
    case "reps":
      return [{ value: "reps", label: "Best reps" }];
    case "time":
      return [{ value: "duration", label: "Longest" }];
    case "distance_time":
      return [
        { value: "pace", label: "Pace" },
        { value: "duration", label: "Time" },
      ];
    default:
      return [
        { value: "top", label: "Load" },
        { value: "duration", label: "Time" },
      ];
  }
}

/** Per-exercise progress line with PR markers, a dashed trend and tap-to-open-session. */
export function ExerciseChart({
  exercise,
  logs,
  units,
  distanceUnit = "km",
  height = 220,
}: {
  exercise: Exercise;
  logs: SetLog[];
  units: "kg" | "lb";
  distanceUnit?: "km" | "mi";
  height?: number;
}) {
  const router = useRouter();
  const metrics = metricsFor(exercise);
  const [metric, setMetric] = React.useState<Metric>(metrics[0].value);
  const series = React.useMemo(() => exerciseSeries(logs), [logs]);

  const valueOf = React.useCallback(
    (p: ExercisePoint): number | undefined => {
      switch (metric) {
        case "e1rm":
          return p.e1rm ? displayWeight(p.e1rm, units) : undefined;
        case "top":
          return displayWeight(p.top, units);
        case "volume":
          return Math.round(displayWeight(p.volume, units));
        case "reps":
          return p.reps;
        case "pace":
          return p.pace ? (distanceUnit === "mi" ? p.pace * 1.609344 : p.pace) : undefined;
        case "duration":
          return p.duration || undefined;
      }
    },
    [metric, units, distanceUnit],
  );

  const fmt = (v: number) =>
    metric === "pace"
      ? formatPace(v, distanceUnit)
      : metric === "duration"
        ? formatDuration(v)
        : metric === "reps"
          ? `${v}`
          : `${v.toLocaleString()} ${units}`;

  const data = series
    .map((p) => ({ ...p, v: valueOf(p) }))
    .filter((d) => d.v !== undefined) as (ExercisePoint & { v: number })[];
  const trend = linearTrend(data.map((d) => d.v));
  const rows = data.map((d, i) => ({
    ...d,
    t: trend ? trend.intercept + trend.slope * i : undefined,
  }));

  if (data.length < 2) {
    return (
      <EmptyState
        icon="chart"
        title="Not enough history yet"
        body={
          data.length
            ? "One session logged. Log another to see the trend."
            : "Log this exercise to start a progress line."
        }
        className="py-6"
      />
    );
  }
  const label = metrics.find((m) => m.value === metric)?.label ?? "";
  const first = data[0].v;
  const last = data[data.length - 1].v;
  const better = metric === "pace" ? last < first : last > first;
  const summary = `${exercise.name} ${label.toLowerCase()} across ${data.length} sessions: from ${fmt(first)} to ${fmt(last)}, ${better ? "improving" : "not yet improving"}. ${data.filter((d) => d.pr).length} sessions with a personal record.`;

  return (
    <div>
      {metrics.length > 1 ? (
        <Segmented
          size="sm"
          label="Chart metric"
          value={metric}
          onChange={setMetric}
          options={metrics}
          className="mb-3"
        />
      ) : (
        <div className="h-11" />
      )}
      <ChartFrame
        toggle="overlay"
        summary={summary}
        height={height}
        table={{
          columns: ["Date", label, "PR"],
          rows: [...data].reverse().map((d) => [fmtDate(d.date), fmt(d.v), d.pr ? "Yes" : ""]),
        }}
      >
        <ExercisePlot
          rows={rows}
          metric={metric}
          distanceUnit={distanceUnit}
          label={label}
          fmt={fmt}
          hasTrend={!!trend}
          onOpen={(id) => router.push(`/session?id=${id}`)}
        />
      </ChartFrame>
      <p className="text-fg-3 mt-2 text-xs">
        Filled dots mark sessions with a personal record. Dashed line shows the trend. Tap a point
        to open the session.
      </p>
    </div>
  );
}
