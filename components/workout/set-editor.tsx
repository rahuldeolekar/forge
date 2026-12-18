"use client";

import * as React from "react";
import { motion, useMotionValue, useTransform, animate } from "motion/react";
import { Calculator, Check, ChevronRight, MessageSquare, Trash2, Undo2 } from "lucide-react";
import type { Exercise, LiveSet, SetType } from "@/lib/schemas";
import { displayWeight, formatWeight, toKg } from "@/lib/calc/units";
import { formatDuration } from "@/lib/calc/format";
import { usesDistance, usesReps, usesTime, usesWeight } from "@/lib/workout/engine";
import { Button } from "@/components/ui/button";
import { Input, Slider } from "@/components/ui/inputs";
import { cn } from "@/lib/utils";
import { Stepper } from "./stepper";

export const SET_TYPE_META: Record<SetType, { short: string; label: string }> = {
  warmup: { short: "W", label: "Warm-up" },
  working: { short: "", label: "Working" },
  drop: { short: "D", label: "Drop set" },
  failure: { short: "F", label: "To failure" },
  amrap: { short: "A", label: "AMRAP" },
};
const TYPE_ORDER: SetType[] = ["working", "warmup", "drop", "failure", "amrap"];

export function weightStep(e: Exercise, units: "kg" | "lb") {
  if (units === "lb") return 5;
  return e.equipment.includes("dumbbell") || e.equipment.includes("kettlebell") ? 2 : 2.5;
}

export function liveSetText(s: LiveSet, e: Exercise, units: "kg" | "lb"): string {
  const parts: string[] = [];
  if (usesWeight(e)) parts.push(formatWeight(s.weightKg, units));
  if (usesReps(e)) parts.push(usesWeight(e) ? `× ${s.reps}` : `${s.reps} reps`);
  if (usesDistance(e) && s.distanceM)
    parts.push(s.distanceM >= 1000 ? `${(s.distanceM / 1000).toFixed(2)} km` : `${s.distanceM} m`);
  if (usesTime(e) && s.durationSec) parts.push(formatDuration(s.durationSec));
  if (e.trackingType === "calories") parts.push(`${s.calories ?? 0} cal`);
  return parts.join(" ") || "—";
}

/** Compact row for done / upcoming sets. Tap to edit. */
export function SetRow({
  n,
  s,
  e,
  units,
  active,
  onSelect,
}: {
  n: number;
  s: LiveSet;
  e: Exercise;
  units: "kg" | "lb";
  active: boolean;
  onSelect: () => void;
}) {
  const t = SET_TYPE_META[s.setType];
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-current={active ? "step" : undefined}
      className={cn(
        "flex min-h-14 w-full items-center gap-3 rounded-2xl px-3 text-left transition-colors",
        s.done ? "bg-accent-soft" : "hover:bg-surface-2",
        active && "ring-2 ring-[var(--accent-ink)]",
      )}
    >
      <span
        className={cn(
          "tabular grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold",
          s.done ? "bg-accent text-accent-fg" : "bg-surface-3 text-fg-2",
        )}
      >
        {t.short || n}
      </span>
      <span className="tabular text-fg flex-1 font-semibold">
        {liveSetText(s, e, units)}
        {s.rpe ? <span className="text-fg-2 ml-2 text-sm font-medium">@{s.rpe}</span> : null}
        {s.prs?.length ? (
          <span className="text-accent-ink ml-2" aria-label="Personal record">
            ★ PR
          </span>
        ) : null}
      </span>
      <span className="sr-only">
        {s.done ? "Completed" : "Not done"}. Edit set {n}
      </span>
      {s.done ? (
        <Check className="text-accent-ink size-5" aria-hidden />
      ) : (
        <ChevronRight className="text-fg-3 size-5" aria-hidden />
      )}
    </button>
  );
}

/** The set being worked on: large steppers, complete button and swipe-right to complete. */
export function ActiveSet({
  n,
  total,
  s,
  e,
  units,
  lastText,
  onChange,
  onComplete,
  onUndo,
  onRemove,
  onPlates,
}: {
  n: number;
  total: number;
  s: LiveSet;
  e: Exercise;
  units: "kg" | "lb";
  lastText?: string;
  onChange: (patch: Partial<LiveSet>) => void;
  onComplete: () => void;
  onUndo: () => void;
  onRemove: () => void;
  onPlates: () => void;
}) {
  const [more, setMore] = React.useState(false);
  const x = useMotionValue(0);
  const bg = useTransform(x, [0, 140], ["var(--surface-2)", "var(--accent-soft)"]);
  const hint = useTransform(x, [0, 60, 140], [0, 0.6, 1]);
  const t = SET_TYPE_META[s.setType];
  const cycleType = () =>
    onChange({ setType: TYPE_ORDER[(TYPE_ORDER.indexOf(s.setType) + 1) % TYPE_ORDER.length] });
  const barbell = e.equipment.some(
    (q) => q === "barbell" || q === "trap-bar" || q === "smith-machine",
  );

  return (
    <motion.div
      className="border-line-strong relative overflow-hidden rounded-[22px] border p-4"
      style={{ background: bg }}
      layout
    >
      <motion.div
        aria-hidden
        style={{ opacity: hint }}
        className="text-accent-ink pointer-events-none absolute inset-y-0 left-4 flex items-center"
      >
        <Check className="size-8" />
      </motion.div>
      <motion.div
        drag={s.done ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={{ left: 0, right: 0.6 }}
        dragSnapToOrigin
        style={{ x }}
        onDragEnd={(_, info) => {
          if (info.offset.x > 120) onComplete();
          animate(x, 0, { type: "spring", stiffness: 500, damping: 40 });
        }}
        className="relative touch-pan-y"
      >
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p className="font-display text-fg text-xl font-bold uppercase">
              Set {n}
              <span className="text-fg-3">/{total}</span>
            </p>
            <button
              type="button"
              onClick={cycleType}
              className="bg-surface-3 text-fg-2 hover:text-fg h-9 rounded-xl px-3 text-sm font-semibold"
              aria-label={`Set type: ${t.label}. Tap to change`}
            >
              {t.label}
            </button>
          </div>
          {lastText ? (
            <p className="text-fg-2 truncate text-sm">
              Last: <span className="tabular text-fg font-semibold">{lastText}</span>
            </p>
          ) : null}
        </div>

        <div className="space-y-2">
          {usesWeight(e) ? (
            <Stepper
              label="Weight"
              unit={units}
              value={displayWeight(s.weightKg, units)}
              step={weightStep(e, units)}
              max={units === "kg" ? 600 : 1300}
              onChange={(v) => onChange({ weightKg: toKg(v, units) })}
            />
          ) : null}
          {usesReps(e) ? (
            <Stepper
              label="Reps"
              unit={e.perSide ? "reps / side" : "reps"}
              value={s.reps}
              step={1}
              max={500}
              decimals={0}
              inputMode="numeric"
              onChange={(v) => onChange({ reps: v })}
            />
          ) : null}
          {usesDistance(e) ? (
            <Stepper
              label="Distance"
              unit="metres"
              value={s.distanceM ?? 0}
              step={e.trackingType === "distance_weight" ? 10 : 100}
              max={100000}
              decimals={0}
              inputMode="numeric"
              onChange={(v) => onChange({ distanceM: v })}
            />
          ) : null}
          {usesTime(e) || e.trackingType === "calories" ? (
            <Stepper
              label="Time"
              unit="min:sec"
              value={s.durationSec ?? 0}
              step={5}
              max={86400}
              decimals={0}
              inputMode="numeric"
              format={(v) => formatDuration(v)}
              onChange={(v) => onChange({ durationSec: v })}
            />
          ) : null}
          {e.trackingType === "calories" ? (
            <Stepper
              label="Calories"
              unit="cal"
              value={s.calories ?? 0}
              step={1}
              max={2000}
              decimals={0}
              inputMode="numeric"
              onChange={(v) => onChange({ calories: v })}
            />
          ) : null}
        </div>

        {more ? (
          <div className="bg-surface-1 mt-4 space-y-4 rounded-2xl p-3">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="text-fg-2 font-medium">Effort (RPE)</span>
                <span className="tabular text-fg font-semibold">{s.rpe ?? "—"}</span>
              </div>
              <Slider
                aria-label="RPE"
                min={5}
                max={10}
                step={0.5}
                value={[s.rpe ?? 8]}
                onValueChange={([v]) => onChange({ rpe: v })}
              />
              <p className="text-fg-3 mt-1 text-xs">10 = nothing left · 8 = two reps in the tank</p>
            </div>
            <Input
              value={s.note ?? ""}
              onChange={(ev) => onChange({ note: ev.target.value })}
              placeholder="Note for this set"
              aria-label="Set note"
              maxLength={300}
            />
            <div className="flex flex-wrap gap-2">
              {barbell ? (
                <Button size="sm" onClick={onPlates}>
                  <Calculator /> Plates
                </Button>
              ) : null}
              <Button size="sm" variant="danger" onClick={onRemove}>
                <Trash2 /> Delete set
              </Button>
            </div>
          </div>
        ) : null}

        <div className="mt-4 flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="size-16 shrink-0 rounded-3xl"
            onClick={() => setMore((m) => !m)}
            aria-expanded={more}
            aria-label="More set options: RPE, note, plates"
          >
            <MessageSquare />
          </Button>
          {s.done ? (
            <Button size="xl" className="flex-1" onClick={onUndo}>
              <Undo2 /> Mark not done
            </Button>
          ) : (
            <Button
              variant="primary"
              size="xl"
              className="flex-1"
              onClick={onComplete}
              data-testid="complete-set"
            >
              <Check /> Complete set
            </Button>
          )}
        </div>
        {!s.done ? (
          <p className="text-fg-3 mt-2 text-center text-xs">or swipe right on this card</p>
        ) : null}
      </motion.div>
    </motion.div>
  );
}
