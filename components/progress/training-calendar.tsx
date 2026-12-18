"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { CalendarCell } from "@/lib/progress";
import { cn } from "@/lib/utils";
import { formatDate } from "@/lib/calc/format";

const LEVEL_BG = [
  "var(--surface-3)",
  "color-mix(in oklab, var(--accent), var(--surface-3) 70%)",
  "color-mix(in oklab, var(--accent), var(--surface-3) 45%)",
  "color-mix(in oklab, var(--accent), var(--surface-3) 20%)",
  "var(--accent)",
];

const fmt = (t: number) => formatDate(t, { weekday: "long", day: "numeric", month: "long" });

/** GitHub-style consistency grid. Days with a session are buttons that open it. */
export function TrainingCalendar({ cols }: { cols: CalendarCell[][] }) {
  const router = useRouter();
  const scroller = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = scroller.current;
    if (el) el.scrollLeft = el.scrollWidth;
  }, [cols.length]);
  const active = cols.flat().filter((c) => c.sessions.length).length;
  const recent = cols
    .flat()
    .filter((c) => c.sessions.length)
    .slice(-4)
    .reverse();
  const months: { idx: number; label: string }[] = [];
  cols.forEach((c, i) => {
    const m = new Date(c[0].date).getMonth();
    const prev = i > 0 ? new Date(cols[i - 1][0].date).getMonth() : -1;
    if (m !== prev) months.push({ idx: i, label: formatDate(c[0].date, { month: "short" }) });
  });
  return (
    <div>
      <p className="sr-only">{`${active} training days in the last ${cols.length} weeks.`}</p>
      {/* Scrolls sideways on narrow screens, so it must be reachable by keyboard too. */}
      <div
        ref={scroller}
        tabIndex={0}
        role="region"
        aria-label="Training calendar, scrolls sideways"
        className="overflow-x-auto rounded-md pb-1"
      >
        <div
          className="grid min-w-[440px] gap-[3px]"
          style={{ gridTemplateColumns: `repeat(${cols.length}, minmax(12px, 1fr))` }}
        >
          {cols.map((_, i) => (
            <span key={`m${i}`} className="text-fg-3 h-4 text-[10px] leading-4" aria-hidden>
              {months.find((m) => m.idx === i)?.label ?? ""}
            </span>
          ))}
          {Array.from({ length: 7 }, (_, d) =>
            cols.map((col, w) => {
              const c = col[d];
              const label = `${fmt(c.date)}: ${c.sessions.length ? `${c.sessions.map((s) => s.name).join(", ")}, ${c.minutes} minutes` : "no training"}`;
              const style = {
                background: c.future ? "transparent" : LEVEL_BG[c.level],
                gridColumn: w + 1,
                gridRow: d + 2,
              };
              return c.sessions.length ? (
                // Pointer shortcut only; the session list below is the keyboard and screen-reader route.
                <span
                  key={`${w}-${d}`}
                  title={label}
                  aria-hidden
                  onClick={() => router.push(`/session?id=${c.sessions[0].id}`)}
                  className="aspect-square w-full cursor-pointer rounded-[3px] hover:ring-2 hover:ring-[var(--accent-ink)]"
                  style={style}
                />
              ) : (
                <span
                  key={`${w}-${d}`}
                  title={c.future ? undefined : label}
                  className={cn(
                    "aspect-square w-full rounded-[3px]",
                    c.future && "border-line border border-dashed",
                  )}
                  style={style}
                  aria-hidden
                />
              );
            }),
          )}
        </div>
      </div>
      <div className="text-fg-3 mt-2 flex items-center justify-end gap-1.5 text-xs" aria-hidden>
        Less{" "}
        {LEVEL_BG.map((bg, i) => (
          <span key={i} className="size-[11px] rounded-[3px]" style={{ background: bg }} />
        ))}{" "}
        More
      </div>
      {recent.length ? (
        <>
          <h3 className="text-fg-2 mt-4 text-sm font-semibold">Latest sessions</h3>
          <ul className="divide-line mt-1 divide-y">
            {recent.map((c) => (
              <li key={c.sessions[0].id}>
                <Link
                  href={`/session?id=${c.sessions[0].id}`}
                  className="flex min-h-11 items-center justify-between gap-3 text-sm"
                >
                  <span className="text-fg truncate font-medium">
                    {c.sessions.map((x) => x.name).join(" + ")}
                  </span>
                  <span className="text-fg-2 shrink-0">
                    {formatDate(c.date, { weekday: "short", day: "numeric", month: "short" })} ·{" "}
                    {c.minutes} min
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
