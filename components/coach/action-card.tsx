"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarDays, Check, ChevronDown, Dumbbell, Heart, Repeat, Scale, X } from "lucide-react";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { applyCoachAction, snapshotForUndo } from "@/lib/ai/client";
import { formatWeight } from "@/lib/calc/units";
import { DAY_SHORT } from "@/lib/calc/format";
import { formatDuration } from "@/lib/calc/format";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { StoredAction } from "@/lib/schemas";

const META = {
  propose_routine: { icon: Dumbbell, verb: "New routine" },
  add_to_favourites: { icon: Heart, verb: "Add to favourites" },
  suggest_substitute: { icon: Repeat, verb: "Swap exercise" },
  adjust_weights: { icon: Scale, verb: "Adjust weights" },
  schedule_routine: { icon: CalendarDays, verb: "Schedule" },
} as const;

/** A coach proposal with Preview / Accept / Edit. Nothing changes until Accept. */
export function ActionCard({
  stored,
  onStatus,
}: {
  stored: StoredAction;
  onStatus: (status: StoredAction["status"]) => void;
}) {
  const { map } = useExercises();
  const settings = useSettings();
  const router = useRouter();
  const [open, setOpen] = React.useState(stored.action.type === "propose_routine");
  const [busy, setBusy] = React.useState(false);
  const a = stored.action;
  const Icon = META[a.type].icon;
  const name = (id: string) => map[id]?.name ?? "Unknown exercise";

  const title =
    a.type === "propose_routine"
      ? a.name
      : a.type === "add_to_favourites"
        ? `${a.exerciseIds.length} exercise${a.exerciseIds.length === 1 ? "" : "s"} → ${a.listName}`
        : a.type === "suggest_substitute"
          ? `${name(a.fromExerciseId)} → ${name(a.toExerciseId)}`
          : a.type === "adjust_weights"
            ? `${a.changes.length} target weight${a.changes.length === 1 ? "" : "s"}`
            : `${a.routineName} on ${a.days.map((d) => DAY_SHORT[d]).join(", ")}`;

  const accept = async (thenEdit = false) => {
    setBusy(true);
    try {
      const undo = await snapshotForUndo(a);
      const res = await applyCoachAction(a);
      onStatus("accepted");
      toast.success(res.message, {
        action: { label: "Undo", onClick: () => void undo().then(() => onStatus("pending")) },
      });
      if (thenEdit && res.href) router.push(res.href);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't apply that");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={cn(
        "bg-surface-2 mt-3 overflow-hidden rounded-2xl border",
        stored.status === "accepted" ? "border-[var(--accent-ink)]/40" : "border-line-strong",
      )}
      data-testid="coach-action"
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 p-3 text-left"
        aria-expanded={open}
      >
        <span className="bg-cyan-soft text-cyan grid size-10 shrink-0 place-items-center rounded-xl">
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="text-fg-2 block text-xs font-semibold tracking-wider uppercase">
            {META[a.type].verb}
          </span>
          <span className="text-fg block truncate font-semibold">{title}</span>
        </span>
        <ChevronDown
          className={cn("text-fg-2 size-4 shrink-0 transition-transform", open && "rotate-180")}
          aria-hidden
        />
      </button>
      {open ? (
        <div className="border-line border-t px-3 py-2.5 text-sm">
          {a.type === "propose_routine" ? (
            <>
              {a.description ? <p className="text-fg-2 mb-2">{a.description}</p> : null}
              <ol className="space-y-1.5">
                {a.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-3">
                    <span className="text-fg min-w-0 truncate">
                      {i + 1}. {name(it.exerciseId)}
                    </span>
                    <span className="tabular text-fg-2 shrink-0">
                      {it.sets} ×{" "}
                      {it.repMin === it.repMax ? it.repMin : `${it.repMin}–${it.repMax}`} ·{" "}
                      {formatDuration(it.restSec)}
                    </span>
                  </li>
                ))}
              </ol>
            </>
          ) : a.type === "add_to_favourites" ? (
            <ul className="space-y-1">
              {a.exerciseIds.map((id) => (
                <li key={id} className="text-fg">
                  {name(id)}
                </li>
              ))}
            </ul>
          ) : a.type === "suggest_substitute" ? (
            <p className="text-fg-2">{a.reason}</p>
          ) : a.type === "adjust_weights" ? (
            <ul className="space-y-1.5">
              {a.changes.map((c) => (
                <li key={c.exerciseId}>
                  <span className="flex justify-between gap-3">
                    <span className="text-fg">{name(c.exerciseId)}</span>
                    <span className="tabular text-fg font-semibold">
                      {formatWeight(c.newWeightKg, settings.units)}
                    </span>
                  </span>
                  <span className="text-fg-2">{c.reason}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-fg-2">
              Sets the routine&apos;s days to {a.days.map((d) => DAY_SHORT[d]).join(", ")}.
            </p>
          )}
        </div>
      ) : null}
      <div className="border-line flex flex-wrap items-center gap-2 border-t p-2.5">
        {stored.status === "pending" ? (
          <>
            <Button
              size="sm"
              variant="primary"
              onClick={() => void accept()}
              disabled={busy}
              data-testid="coach-accept"
            >
              <Check /> Accept
            </Button>
            {a.type === "propose_routine" ? (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => void accept(true)}
                disabled={busy}
              >
                Edit
              </Button>
            ) : null}
            <Button size="sm" variant="ghost" onClick={() => onStatus("dismissed")} disabled={busy}>
              <X /> Dismiss
            </Button>
          </>
        ) : (
          <p className="text-fg-2 px-1 text-sm font-medium">
            {stored.status === "accepted" ? "Accepted" : "Dismissed"}
          </p>
        )}
      </div>
    </div>
  );
}
