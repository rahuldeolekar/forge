"use client";

import * as React from "react";
import { calculatePlates } from "@/lib/calc/plates";
import { displayWeight, kgToLb } from "@/lib/calc/units";
import { DEFAULT_PLATES_LB } from "@/lib/calc/plates";
import { Dialog } from "@/components/ui/overlays";
import { Stepper } from "./stepper";

const PLATE_COLOURS: Record<string, string> = {
  "25": "#ff3b5c",
  "20": "#3d7bff",
  "15": "#ffc83d",
  "10": "#3ddc84",
  "5": "#f4f5f7",
  "2.5": "#9ba1ac",
  "1.25": "#6b7280",
  "45": "#ff3b5c",
  "35": "#ffc83d",
  "2": "#9ba1ac",
};

/** Plates-per-side for a barbell weight, drawn as a loaded bar. */
export function PlateCalculator({
  open,
  onOpenChange,
  weightKg,
  barKg,
  platesKg,
  units,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  weightKg: number;
  barKg: number;
  platesKg: number[];
  units: "kg" | "lb";
}) {
  const [target, setTarget] = React.useState(displayWeight(weightKg, units));
  const sourceKey = `${open}|${weightKg}|${units}`;
  const [syncedFor, setSyncedFor] = React.useState(sourceKey);
  if (syncedFor !== sourceKey) {
    setSyncedFor(sourceKey);
    if (open) setTarget(displayWeight(weightKg, units));
  }
  const bar = units === "kg" ? barKg : Math.round(kgToLb(barKg));
  const plates = units === "kg" ? platesKg : DEFAULT_PLATES_LB;
  const res = calculatePlates(target, bar, plates);
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title="Plate calculator"
      description={`${bar} ${units} bar · plates per side`}
    >
      <Stepper
        value={target}
        onChange={setTarget}
        step={units === "kg" ? 2.5 : 5}
        min={bar}
        max={units === "kg" ? 500 : 1100}
        label="Target weight"
        unit={units}
      />
      <div className="my-6 flex h-28 items-center justify-center" aria-hidden>
        <div className="h-3 w-10 rounded-l bg-[#9ba1ac]" />
        <div className="h-6 w-2 bg-[#c7cbd2]" />
        {res.perSide.map((p, i) => {
          const h = 40 + Math.min(1, p / (units === "kg" ? 25 : 45)) * 64;
          return (
            <div
              key={i}
              className="mx-px w-4 rounded-sm border border-black/30"
              style={{ height: h, background: PLATE_COLOURS[String(p)] ?? "#9ba1ac" }}
            />
          );
        })}
        <div className="h-3 w-6 rounded-r bg-[#9ba1ac]" />
      </div>
      <p className="text-fg tabular text-center text-lg font-semibold">
        {res.perSide.length ? res.perSide.join(" + ") : "Just the bar"}{" "}
        <span className="text-fg-2">per side</span>
      </p>
      {!res.exact ? (
        <p className="text-warning mt-1 text-center text-sm">
          Closest with your plates: {res.achieved} {units} (
          {res.remainder > 0 ? `${res.remainder} short` : `${-res.remainder} over`})
        </p>
      ) : null}
    </Dialog>
  );
}
