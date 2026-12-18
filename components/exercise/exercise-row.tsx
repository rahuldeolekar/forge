"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Exercise } from "@/lib/schemas";
import { MUSCLE_BY_ID } from "@/data/muscles";
import { EQUIPMENT_LABELS } from "@/data/equipment";
import { CATEGORY_LABELS, DIFFICULTY_LABELS } from "@/lib/library";
import { MuscleMini, MuscleThumb } from "@/components/body-map/body-map";
import { cn } from "@/lib/utils";

export function exerciseHref(id: string) {
  return `/exercise?id=${encodeURIComponent(id)}`;
}

export function DifficultyDots({ level, className }: { level: 1 | 2 | 3; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={DIFFICULTY_LABELS[level]}
      role="img"
    >
      {[1, 2, 3].map((i) => (
        <span
          key={i}
          className={cn("size-1.5 rounded-full", i <= level ? "bg-accent" : "bg-surface-3")}
        />
      ))}
    </span>
  );
}

export function exerciseMeta(e: Exercise) {
  const muscles = e.primaryMuscles.map((m) => MUSCLE_BY_ID[m]?.name).join(", ");
  const kit =
    e.equipment
      .filter((q) => q !== "bodyweight")
      .map((q) => EQUIPMENT_LABELS[q])
      .slice(0, 2)
      .join(" + ") || "Bodyweight";
  return { muscles, kit };
}

/** Dense list row. `action` replaces the chevron (e.g. an Add button in pickers). */
export function ExerciseRow({
  e,
  href,
  onClick,
  action,
  className,
  subtitle,
  selected,
}: {
  e: Exercise;
  href?: string;
  onClick?: () => void;
  action?: React.ReactNode;
  className?: string;
  subtitle?: React.ReactNode;
  selected?: boolean;
}) {
  const { muscles, kit } = exerciseMeta(e);
  const body = (
    <>
      <div className="bg-surface-2 size-12 shrink-0 overflow-hidden rounded-2xl">
        <MuscleThumb
          primary={e.primaryMuscles}
          secondary={e.secondaryMuscles}
          className="size-full"
        />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-fg truncate font-semibold">{e.name}</p>
        <p className="text-fg-2 truncate text-sm">{subtitle ?? `${muscles} · ${kit}`}</p>
      </div>
    </>
  );
  const cls = cn(
    "flex min-h-[64px] w-full items-center gap-3 rounded-2xl px-2 py-2 text-left transition-colors hover:bg-surface-2",
    selected && "bg-accent-soft",
    className,
  );
  if (action) {
    return (
      <div className={cls}>
        {href ? (
          <Link href={href} className="flex min-w-0 flex-1 items-center gap-3">
            {body}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">{body}</div>
        )}
        {action}
      </div>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={cls}>
        {body}
        <ChevronRight className="text-fg-3 size-5 shrink-0" aria-hidden />
      </button>
    );
  }
  return (
    <Link href={href ?? exerciseHref(e.id)} className={cls}>
      {body}
      <ChevronRight className="text-fg-3 size-5 shrink-0" aria-hidden />
    </Link>
  );
}

/** Card for the grid view. */
export function ExerciseCard({ e }: { e: Exercise }) {
  const { muscles, kit } = exerciseMeta(e);
  return (
    <Link
      href={exerciseHref(e.id)}
      className="card group flex flex-col p-4 transition-transform hover:-translate-y-0.5"
    >
      <div className="bg-surface-2 mb-3 grid h-32 place-items-center rounded-2xl py-2">
        <MuscleMini
          primary={e.primaryMuscles}
          secondary={e.secondaryMuscles}
          animated={false}
          className="h-28"
          label=""
        />
      </div>
      <p className="text-fg line-clamp-2 leading-snug font-semibold">{e.name}</p>
      <p className="text-fg-2 mt-0.5 truncate text-sm">{muscles}</p>
      <div className="text-fg-3 mt-auto flex items-center justify-between pt-3 text-xs">
        <span className="truncate">
          {CATEGORY_LABELS[e.category]} · {kit}
        </span>
        <DifficultyDots level={e.difficulty} />
      </div>
    </Link>
  );
}
