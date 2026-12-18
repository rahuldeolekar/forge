"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CHART_GROUPS, type WeekGroupRow } from "@/lib/progress";
import { AXIS_PROPS, ChartFrame, ChartTooltip } from "@/components/charts/chart-frame";
import { formatDate } from "@/lib/calc/format";

/** Fixed hue per group (never re-assigned when a group is empty). */
export const GROUP_COLOUR: Record<(typeof CHART_GROUPS)[number], string> = {
  Chest: "var(--series-1)",
  Back: "var(--series-2)",
  Shoulders: "var(--series-3)",
  Arms: "var(--series-4)",
  Core: "var(--series-5)",
  Hips: "var(--series-6)",
  Legs: "var(--series-7)",
};

const fmtWeek = (t: number) => formatDate(t, { day: "numeric", month: "short" });

/** Weekly working sets, stacked by muscle group, with a legend and a table view. */
export function GroupVolumeChart({ rows }: { rows: WeekGroupRow[] }) {
  const data = rows.map((r) => ({ ...r, label: fmtWeek(r.week) }));
  const totals = rows.map((r) => CHART_GROUPS.reduce((t, g) => t + r[g], 0));
  const avg = totals.length ? Math.round(totals.reduce((a, b) => a + b, 0) / totals.length) : 0;
  const summary = rows.length
    ? `Weekly working sets by muscle group over ${rows.length} weeks, averaging ${avg} sets a week.`
    : "No sets logged in this range.";
  return (
    <div>
      <ul className="text-fg-2 mb-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm" aria-label="Legend">
        {CHART_GROUPS.map((g) => (
          <li key={g} className="flex items-center gap-1.5">
            <span
              className="size-2.5 rounded-[3px]"
              style={{ background: GROUP_COLOUR[g] }}
              aria-hidden
            />
            {g}
          </li>
        ))}
      </ul>
      <ChartFrame
        summary={summary}
        height={240}
        table={{
          columns: ["Week", ...CHART_GROUPS, "Total"],
          rows: rows.map((r, i) => [fmtWeek(r.week), ...CHART_GROUPS.map((g) => r[g]), totals[i]]),
        }}
      >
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
      </ChartFrame>
    </div>
  );
}
