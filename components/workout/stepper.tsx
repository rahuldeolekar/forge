"use client";

import * as React from "react";
import { Minus, Plus } from "lucide-react";
import { haptic, HAPTIC } from "@/lib/feedback";
import { cn } from "@/lib/utils";

/**
 * Big − value + stepper for gym use. Holding a button repeats and accelerates;
 * tapping the value opens the keyboard for direct entry.
 */
export function Stepper({
  value,
  onChange,
  step,
  min = 0,
  max = 9999,
  label,
  format,
  unit,
  decimals = 2,
  size = "lg",
  className,
  inputMode = "decimal",
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min?: number;
  max?: number;
  label: string;
  format?: (v: number) => string;
  unit?: string;
  decimals?: number;
  size?: "md" | "lg";
  className?: string;
  inputMode?: "decimal" | "numeric";
}) {
  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState("");
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const valueRef = React.useRef(value);
  React.useLayoutEffect(() => {
    valueRef.current = value;
  }, [value]);

  const clamp = (v: number) => Math.min(max, Math.max(min, Number(v.toFixed(decimals))));
  const bump = (dir: 1 | -1) => {
    const next = clamp(valueRef.current + dir * step);
    if (next !== valueRef.current) {
      valueRef.current = next;
      onChange(next);
      haptic(HAPTIC.tick);
    }
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const startHold = (dir: 1 | -1) => {
    bump(dir);
    let delay = 380;
    const tick = () => {
      bump(dir);
      delay = Math.max(45, delay * 0.78);
      timer.current = setTimeout(tick, delay);
    };
    timer.current = setTimeout(tick, delay);
  };
  React.useEffect(() => stop, []);

  const commit = () => {
    const n = Number(draft.replace(",", "."));
    if (Number.isFinite(n) && draft.trim() !== "") onChange(clamp(n));
    setEditing(false);
  };

  const btn = cn(
    "grid shrink-0 place-items-center rounded-2xl bg-surface-3 text-fg transition-colors active:bg-accent active:text-accent-fg select-none touch-manipulation",
    size === "lg" ? "size-14" : "size-12",
  );
  const shown = format ? format(value) : String(value);
  return (
    <div className={cn("flex items-center gap-1.5", className)} role="group" aria-label={label}>
      <button
        type="button"
        className={btn}
        aria-label={`Decrease ${label}`}
        onPointerDown={(e) => {
          e.preventDefault();
          startHold(-1);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            bump(-1);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Minus className="size-5" />
      </button>
      {editing ? (
        <input
          autoFocus
          inputMode={inputMode}
          aria-label={label}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") commit();
            if (e.key === "Escape") setEditing(false);
          }}
          className={cn(
            "bg-surface-2 font-display tabular text-fg w-full min-w-0 rounded-2xl border-2 border-[var(--accent-ink)] text-center font-bold outline-none",
            size === "lg" ? "h-14 text-3xl" : "h-12 text-2xl",
          )}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft(String(value));
            setEditing(true);
          }}
          className={cn(
            "hover:bg-surface-2 flex min-w-0 flex-1 flex-col items-center justify-center rounded-2xl leading-none",
            size === "lg" ? "h-14" : "h-12",
          )}
          aria-label={`${label}: ${shown}${unit ? ` ${unit}` : ""}. Tap to type`}
        >
          <span
            className={cn(
              "font-display tabular text-fg font-bold",
              size === "lg" ? "text-3xl" : "text-2xl",
            )}
          >
            {shown}
          </span>{" "}
          {unit ? (
            <span className="text-fg-2 mt-0.5 text-[11px] font-medium tracking-wider uppercase">
              {unit}
            </span>
          ) : null}
        </button>
      )}
      <button
        type="button"
        className={btn}
        aria-label={`Increase ${label}`}
        onPointerDown={(e) => {
          e.preventDefault();
          startHold(1);
        }}
        onPointerUp={stop}
        onPointerLeave={stop}
        onPointerCancel={stop}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            bump(1);
          }
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Plus className="size-5" />
      </button>
    </div>
  );
}
