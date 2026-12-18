"use client";

import * as React from "react";
import { Table2, LineChart as LineIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { WhenVisible } from "@/components/ui/when-visible";

/**
 * Wraps a chart with an accessible text summary and a "view as table" toggle,
 * so no information is carried by colour or shape alone.
 */
export function ChartFrame({
  summary,
  table,
  children,
  className,
  height = 220,
  toggle = "inline",
}: {
  /** "overlay" floats the table toggle above the chart (for charts with their own control row). */
  toggle?: "inline" | "overlay";
  summary: string;
  table: { columns: string[]; rows: (string | number)[][] };
  children: React.ReactNode;
  className?: string;
  height?: number;
}) {
  const [asTable, setAsTable] = React.useState(false);
  return (
    <figure className={cn("relative", className)}>
      <figcaption className="sr-only">{summary}</figcaption>
      <div
        className={
          toggle === "overlay" ? "absolute -top-12 right-0" : "-mt-1 mb-1 flex justify-end"
        }
      >
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className="text-fg-2 hover:bg-surface-2 hover:text-fg inline-flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-xs font-medium"
          aria-label={asTable ? "Show chart" : "Show data as table"}
          aria-pressed={asTable}
        >
          {asTable ? (
            <LineIcon className="size-4" aria-hidden />
          ) : (
            <Table2 className="size-4" aria-hidden />
          )}
          <span aria-hidden>{asTable ? "Chart" : "Table"}</span>
        </button>
      </div>
      {asTable ? (
        <div
          className="border-line max-h-[320px] overflow-auto rounded-2xl border"
          style={{ minHeight: height }}
        >
          <table className="w-full text-sm">
            <thead className="bg-surface-2 text-fg-2 sticky top-0 text-left">
              <tr>
                {table.columns.map((c) => (
                  <th key={c} scope="col" className="px-3 py-2 font-medium">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="tabular">
              {table.rows.map((r, i) => (
                <tr key={i} className="border-line border-t">
                  {r.map((c, j) => (
                    <td key={j} className="text-fg px-3 py-2">
                      {c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div aria-hidden style={{ height }}>
          {/* The text summary above is always present; the drawing mounts as it nears the screen. */}
          <WhenVisible minHeight={height} className="h-full">
            {children}
          </WhenVisible>
        </div>
      )}
    </figure>
  );
}

/** Tooltip shell shared by all charts: text in text inks, a colour swatch carries identity. */
export function ChartTooltip({
  title,
  rows,
}: {
  title: string;
  rows: { label: string; value: string; colour?: string }[];
}) {
  return (
    <div className="border-line-strong bg-surface-2 rounded-xl border px-3 py-2 text-sm shadow-xl">
      <p className="text-fg mb-1 font-semibold">{title}</p>
      {rows.map((r) => (
        <p key={r.label} className="text-fg-2 flex items-center gap-2">
          {r.colour ? (
            <span className="size-2.5 rounded-sm" style={{ background: r.colour }} />
          ) : null}
          <span>{r.label}</span>
          <span className="tabular text-fg ml-auto pl-3 font-semibold">{r.value}</span>
        </p>
      ))}
    </div>
  );
}

export const AXIS_PROPS = {
  stroke: "var(--text-3)",
  tick: { fill: "var(--text-3)", fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;
