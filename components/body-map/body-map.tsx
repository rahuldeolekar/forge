"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";
import { MUSCLES, MUSCLE_BY_ID } from "@/data/muscles";
import type { MuscleId } from "@/lib/schemas";
import { heatColour } from "@/lib/calc/recovery";
import { haptic, HAPTIC } from "@/lib/feedback";
import { cn } from "@/lib/utils";
import {
  BACK,
  BACK_DETAILS,
  FRONT,
  FRONT_DETAILS,
  HEAD,
  SILHOUETTE_HALF,
  VIEWBOX,
  mirrorPath,
} from "./paths";
import { lastTrainedPhrase, lastTrainedSpoken } from "./labels";

export type BodyView = "front" | "back";

export interface MuscleInfo {
  count: number;
  lastTrained?: number;
}

export interface BodyMapProps {
  view: BodyView;
  onViewChange?: (v: BodyView) => void;
  mode?: "select" | "heat";
  selected?: MuscleId[];
  onActivate?: (id: MuscleId, opts: { multi: boolean }) => void;
  heat?: Partial<Record<MuscleId, number>>;
  neglected?: MuscleId[];
  info?: Partial<Record<MuscleId, MuscleInfo>>;
  className?: string;
  /** Accessible name for the whole figure. */
  label?: string;
}

const SIL_RIGHT = mirrorPath(SILHOUETTE_HALF);
const LONG_PRESS_MS = 450;

/** Region id → muscle id, built once from the taxonomy. */
const REGION_TO_MUSCLE: Record<string, MuscleId> = Object.fromEntries(
  MUSCLES.flatMap((m) => m.svgRegionIds.map((r) => [r, m.id])),
);

/** Regions per view, in keyboard order (taxonomy order). */
function regionsFor(view: BodyView) {
  const src = view === "front" ? FRONT : BACK;
  const order = MUSCLES.flatMap((m) => m.svgRegionIds).filter((r) => r in src);
  return order.map((r) => ({
    regionId: r,
    muscle: REGION_TO_MUSCLE[r],
    shapes: src[r].map((d) => [d, mirrorPath(d)]).flat(),
  }));
}
const FRONT_REGIONS = regionsFor("front");
const BACK_REGIONS = regionsFor("back");

export function muscleAriaLabel(id: MuscleId, info?: MuscleInfo): string {
  const m = MUSCLE_BY_ID[id];
  const parts = [m.name];
  if (info) {
    parts.push(`${info.count} exercise${info.count === 1 ? "" : "s"}`);
    parts.push(lastTrainedSpoken(info.lastTrained));
  }
  return parts.join(", ");
}

interface Hover {
  id: MuscleId;
  x: number;
  y: number;
}

/**
 * Interactive front/back muscle map. Flip with the button, a horizontal swipe or the F key
 * (handled by the page). Click/Enter selects; shift-click, long-press or Shift+Enter multi-selects.
 */
export function BodyMap({
  view,
  onViewChange,
  mode = "select",
  selected = [],
  onActivate,
  heat,
  neglected = [],
  info,
  className,
  label = "Muscle map",
}: BodyMapProps) {
  const reduce = useReducedMotion();
  const wrapRef = React.useRef<HTMLDivElement>(null);
  const [hover, setHover] = React.useState<Hover | null>(null);
  const [pulse, setPulse] = React.useState<{ id: MuscleId; n: number } | null>(null);
  const press = React.useRef<{
    t?: ReturnType<typeof setTimeout>;
    fired: boolean;
    x: number;
    y: number;
    id?: MuscleId;
    swiped: boolean;
  }>({ fired: false, x: 0, y: 0, swiped: false });

  const selSet = React.useMemo(() => new Set(selected), [selected]);
  const negSet = React.useMemo(() => new Set(neglected), [neglected]);

  const activate = (id: MuscleId, multi: boolean) => {
    setPulse((p) => ({ id, n: (p?.n ?? 0) + 1 }));
    haptic(multi ? HAPTIC.select : HAPTIC.tap);
    onActivate?.(id, { multi });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    const target = (e.target as Element).closest("[data-muscle]");
    const id = target?.getAttribute("data-muscle") as MuscleId | null;
    press.current = {
      fired: false,
      x: e.clientX,
      y: e.clientY,
      id: id ?? undefined,
      swiped: false,
    };
    if (id && e.pointerType !== "mouse") {
      press.current.t = setTimeout(() => {
        press.current.fired = true;
        activate(id, true);
      }, LONG_PRESS_MS);
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const p = press.current;
    if (p.t && (Math.abs(e.clientX - p.x) > 8 || Math.abs(e.clientY - p.y) > 8)) {
      clearTimeout(p.t);
      p.t = undefined;
    }
    if (e.pointerType === "mouse" && wrapRef.current) {
      const id = (e.target as Element)
        .closest("[data-muscle]")
        ?.getAttribute("data-muscle") as MuscleId | null;
      if (!id) return setHover(null);
      const r = wrapRef.current.getBoundingClientRect();
      setHover({ id, x: e.clientX - r.left, y: e.clientY - r.top });
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const p = press.current;
    if (p.t) clearTimeout(p.t);
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (onViewChange && Math.abs(dx) > 56 && Math.abs(dy) < 48) {
      p.swiped = true;
      onViewChange(view === "front" ? "back" : "front");
      haptic(HAPTIC.tap);
    }
  };
  const onClick = (e: React.MouseEvent) => {
    const p = press.current;
    if (p.fired || p.swiped) return;
    const id = (e.target as Element)
      .closest("[data-muscle]")
      ?.getAttribute("data-muscle") as MuscleId | null;
    if (id) activate(id, e.shiftKey || e.metaKey || e.ctrlKey);
  };

  const fillFor = (id: MuscleId) => {
    if (mode === "heat") return heatColour(heat?.[id] ?? 0);
    return selSet.has(id) ? "var(--accent)" : "var(--body-base)";
  };

  const face = (v: BodyView) => {
    const regions = v === "front" ? FRONT_REGIONS : BACK_REGIONS;
    const details = v === "front" ? FRONT_DETAILS : BACK_DETAILS;
    const hidden = v !== view;
    return (
      <div
        className="absolute inset-0"
        style={{
          backfaceVisibility: "hidden",
          WebkitBackfaceVisibility: "hidden",
          transform: v === "back" ? "rotateY(180deg)" : undefined,
          pointerEvents: hidden ? "none" : undefined,
        }}
        aria-hidden={hidden || undefined}
        inert={hidden}
      >
        <svg
          viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
          className="h-full w-full overflow-visible"
          role={hidden ? undefined : "group"}
          aria-label={hidden ? undefined : `${label}, ${v} view`}
        >
          <defs>
            <filter id={`glow-${v}`} x="-50%" y="-50%" width="200%" height="200%">
              <feGaussianBlur stdDeviation="2.4" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id={`floor-${v}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="var(--accent)" stopOpacity="0.16" />
              <stop offset="100%" stopColor="var(--accent)" stopOpacity="0" />
            </radialGradient>
          </defs>
          <ellipse cx="100" cy="430" rx="46" ry="7" fill={`url(#floor-${v})`} />
          <g aria-hidden fill="var(--body-silhouette)" pointerEvents="none">
            <path d={SILHOUETTE_HALF} />
            <path d={SIL_RIGHT} />
            <ellipse cx={HEAD.cx} cy={HEAD.cy} rx={HEAD.rx} ry={HEAD.ry} />
          </g>
          {regions.map(({ regionId, muscle, shapes }) => {
            const isSel = selSet.has(muscle);
            const isNeg = mode === "heat" && negSet.has(muscle);
            const pulsing = pulse?.id === muscle;
            return (
              <g
                key={`${regionId}-${pulsing ? pulse?.n : 0}`}
                data-muscle={muscle}
                data-region={regionId}
                role="button"
                tabIndex={hidden ? -1 : 0}
                aria-pressed={mode === "select" ? isSel : undefined}
                aria-label={muscleAriaLabel(muscle, info?.[muscle])}
                className={cn(
                  "muscle",
                  pulsing && !reduce && "muscle-pulse",
                  isSel && "is-selected",
                )}
                filter={isSel && mode === "select" ? `url(#glow-${v})` : undefined}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    activate(muscle, e.shiftKey);
                  }
                }}
                onFocus={(e) => {
                  if (!e.currentTarget.matches(":focus-visible")) return;
                  const el = wrapRef.current;
                  const node = el?.querySelector(`[data-region="${regionId}"]`);
                  if (!el || !node) return;
                  const r = el.getBoundingClientRect();
                  const b = node.getBoundingClientRect();
                  setHover({ id: muscle, x: b.left - r.left + b.width / 2, y: b.top - r.top });
                }}
                onBlur={() => setHover(null)}
              >
                {shapes.map((d, i) => (
                  <path
                    key={i}
                    d={d}
                    fill={fillFor(muscle)}
                    stroke={isNeg ? "var(--heat-1)" : "var(--body-line)"}
                    strokeWidth={isNeg ? 1.1 : 0.9}
                    strokeDasharray={isNeg ? "2.2 1.8" : undefined}
                  />
                ))}
              </g>
            );
          })}
          <g
            aria-hidden
            fill="none"
            stroke="var(--body-line)"
            strokeWidth="0.9"
            pointerEvents="none"
          >
            {details
              .flatMap((d) => [d, mirrorPath(d)])
              .map((d, i) => (
                <path key={i} d={d} />
              ))}
          </g>
        </svg>
      </div>
    );
  };

  const hovered = hover ? MUSCLE_BY_ID[hover.id] : null;
  const hoverInfo = hover ? info?.[hover.id] : undefined;

  return (
    <div
      ref={wrapRef}
      className={cn("relative aspect-[200/440] w-full select-none [perspective:1400px]", className)}
      style={{ touchAction: "pan-y", WebkitTouchCallout: "none" }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => {
        if (press.current.t) clearTimeout(press.current.t);
        setHover(null);
      }}
      onPointerCancel={() => press.current.t && clearTimeout(press.current.t)}
      onClick={onClick}
      onContextMenu={(e) => e.preventDefault()}
      data-view={view}
      data-mode={mode}
      data-testid="body-map"
    >
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d" }}
        initial={false}
        animate={{ rotateY: view === "front" ? 0 : 180 }}
        transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 90, damping: 16 }}
      >
        {face("front")}
        {face("back")}
      </motion.div>

      {hovered ? (
        <div
          role="presentation"
          className="glass border-line-strong pointer-events-none absolute z-10 w-max max-w-[220px] -translate-x-1/2 -translate-y-[calc(100%+12px)] rounded-2xl border px-3 py-2 shadow-xl"
          style={{ left: hover!.x, top: hover!.y }}
        >
          <p className="text-fg text-sm font-semibold">{hovered.name}</p>
          {hoverInfo ? (
            <p className="text-fg-2 text-xs">
              {hoverInfo.count} exercise{hoverInfo.count === 1 ? "" : "s"} ·{" "}
              {lastTrainedPhrase(hoverInfo.lastTrained)}
            </p>
          ) : null}
          {mode === "heat" && heat ? (
            <p className="text-fg-2 text-xs">Load {heat[hover!.id] ?? 0}/100</p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Compact, non-interactive front + back figure used as the exercise hero, in cards
 * and on Home. Primary muscles solid, secondary faded; primary gently "breathes".
 */
export function MuscleMini({
  primary = [],
  secondary = [],
  heat,
  className,
  animated = true,
  views = ["front", "back"],
  label,
}: {
  primary?: MuscleId[];
  secondary?: MuscleId[];
  heat?: Partial<Record<MuscleId, number>>;
  className?: string;
  animated?: boolean;
  views?: BodyView[];
  label?: string;
}) {
  const p = new Set(primary);
  const s = new Set(secondary);
  const desc =
    label ??
    (heat
      ? "Recovery map"
      : `Primary: ${primary.map((m) => MUSCLE_BY_ID[m]?.name).join(", ") || "none"}${secondary.length ? `. Secondary: ${secondary.map((m) => MUSCLE_BY_ID[m]?.name).join(", ")}` : ""}`);
  return (
    <div
      className={cn("flex items-end justify-center gap-2", className)}
      {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": desc })}
    >
      {views.map((v) => {
        const regions = v === "front" ? FRONT_REGIONS : BACK_REGIONS;
        return (
          <svg
            key={v}
            viewBox={`0 0 ${VIEWBOX.w} ${VIEWBOX.h}`}
            className="h-full w-auto"
            aria-hidden
          >
            <g fill="var(--body-silhouette)">
              <path d={SILHOUETTE_HALF} />
              <path d={SIL_RIGHT} />
              <ellipse cx={HEAD.cx} cy={HEAD.cy} rx={HEAD.rx} ry={HEAD.ry} />
            </g>
            {regions.map(({ regionId, muscle, shapes }) => {
              const fill = heat
                ? heatColour(heat[muscle] ?? 0)
                : p.has(muscle)
                  ? "var(--accent)"
                  : s.has(muscle)
                    ? "color-mix(in oklab, var(--accent) 38%, var(--body-base))"
                    : "var(--body-base)";
              return (
                <g key={regionId} className={cn(animated && p.has(muscle) && "muscle-breathe")}>
                  {shapes.map((d, i) => (
                    <path key={i} d={d} fill={fill} stroke="var(--body-line)" strokeWidth="1" />
                  ))}
                </g>
              );
            })}
          </svg>
        );
      })}
    </div>
  );
}

function pathBBox(d: string) {
  const nums = (d.match(/-?\d*\.?\d+/g) ?? []).map(Number);
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    x0 = Math.min(x0, nums[i]);
    x1 = Math.max(x1, nums[i]);
    y0 = Math.min(y0, nums[i + 1]);
    y1 = Math.max(y1, nums[i + 1]);
  }
  return { x0, y0, x1, y1 };
}

/** Square viewBox framing the given muscles in one view (both sides), with padding. */
function framedViewBox(muscles: MuscleId[], view: BodyView): string {
  const regions = (view === "front" ? FRONT_REGIONS : BACK_REGIONS).filter((r) =>
    muscles.includes(r.muscle),
  );
  if (!regions.length) return `0 0 ${VIEWBOX.w} ${VIEWBOX.h}`;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const r of regions)
    for (const d of r.shapes) {
      const b = pathBBox(d);
      x0 = Math.min(x0, b.x0);
      y0 = Math.min(y0, b.y0);
      x1 = Math.max(x1, b.x1);
      y1 = Math.max(y1, b.y1);
    }
  const size = Math.max(x1 - x0, y1 - y0, 44) + 22;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return `${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)} ${size.toFixed(1)} ${size.toFixed(1)}`;
}

/** Small square thumbnail zoomed onto an exercise's primary muscles. Decorative. */
export function MuscleThumb({
  primary,
  secondary = [],
  className,
}: {
  primary: MuscleId[];
  secondary?: MuscleId[];
  className?: string;
}) {
  const frontHits = FRONT_REGIONS.filter((r) => primary.includes(r.muscle)).length;
  const backHits = BACK_REGIONS.filter((r) => primary.includes(r.muscle)).length;
  const view: BodyView = backHits > frontHits ? "back" : "front";
  const regions = view === "front" ? FRONT_REGIONS : BACK_REGIONS;
  const p = new Set(primary);
  const s = new Set(secondary);
  return (
    <svg
      viewBox={framedViewBox(primary, view)}
      className={className}
      aria-hidden
      preserveAspectRatio="xMidYMid meet"
    >
      <g fill="var(--body-silhouette)">
        <path d={SILHOUETTE_HALF} />
        <path d={SIL_RIGHT} />
        <ellipse cx={HEAD.cx} cy={HEAD.cy} rx={HEAD.rx} ry={HEAD.ry} />
      </g>
      {regions.map(({ regionId, muscle, shapes }) => (
        <g key={regionId}>
          {shapes.map((d, i) => (
            <path
              key={i}
              d={d}
              fill={
                p.has(muscle)
                  ? "var(--accent)"
                  : s.has(muscle)
                    ? "color-mix(in oklab, var(--accent) 35%, var(--body-base))"
                    : "var(--body-base)"
              }
              stroke="var(--body-line)"
              strokeWidth="0.8"
            />
          ))}
        </g>
      ))}
    </svg>
  );
}
