"use client";

import * as React from "react";
import { CHART_GROUPS, type WeekGroupRow } from "@/lib/progress";
import { ChartFrame } from "@/components/charts/chart-frame";
import { GROUP_COLOUR } from "@/components/charts/group-colours";
import { formatDate } from "@/lib/calc/format";

export { GROUP_COLOUR } from "@/components/charts/group-colours";

// Recharts loads with the drawing, only when a chart is about to appear.
const GroupVolumePlot = React.lazy(() =>
  import("@/components/charts/plots").then((m) => ({ default: m.GroupVolumePlot })),
);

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
        <GroupVolumePlot data={data} />
      </ChartFrame>
    </div>
  );
}
