"use client";

import Link from "next/link";
import { Copy, MoreHorizontal, Pencil, Play, Trash2 } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { toast } from "sonner";
import type { Routine } from "@/lib/schemas";
import { repos } from "@/lib/db/repos";
import { duplicateRoutine } from "@/lib/programs";
import { estimateRoutineSeconds } from "@/lib/calc/duration";
import { DAY_SHORT, formatMinutes } from "@/lib/calc/format";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { Button } from "@/components/ui/button";

export function routineStats(r: Routine) {
  const count = r.blocks.reduce((a, b) => a + b.items.length, 0);
  return { count, minutes: Math.round(estimateRoutineSeconds(r.blocks) / 60) };
}

const ITEM =
  "flex h-11 cursor-pointer items-center gap-2 rounded-xl px-3 text-sm text-fg outline-none data-[highlighted]:bg-surface-3";

export function RoutineCard({
  r,
  exerciseNames,
}: {
  r: Routine;
  exerciseNames: (id: string) => string;
}) {
  const start = useStartWorkout();
  const { count, minutes } = routineStats(r);
  const preview = r.blocks
    .flatMap((b) => b.items.map((i) => exerciseNames(i.exerciseId)))
    .slice(0, 4)
    .join(" · ");
  return (
    <div className="card flex flex-col p-4">
      <div className="flex items-start gap-3">
        <span
          className="mt-1.5 size-3 shrink-0 rounded-full"
          style={{ background: r.colour, boxShadow: `0 0 12px ${r.colour}` }}
          aria-hidden
        />
        <Link href={`/routine?id=${r.id}`} className="min-w-0 flex-1">
          <h3 className="text-fg truncate text-[17px] font-semibold">{r.name}</h3>
          <p className="text-fg-2 text-sm">
            {count} exercise{count === 1 ? "" : "s"} · ~{formatMinutes(minutes * 60)}
            {r.scheduledDays.length
              ? ` · ${r.scheduledDays
                  .sort()
                  .map((d) => DAY_SHORT[d])
                  .join(", ")}`
              : ""}
          </p>
        </Link>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon-sm" aria-label={`More actions for ${r.name}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={6}
              className="border-line-strong bg-surface-2 z-[90] min-w-44 rounded-2xl border p-1 shadow-2xl"
            >
              <DropdownMenu.Item className={ITEM} asChild>
                <Link href={`/routine?id=${r.id}`}>
                  <Pencil className="size-4" /> Edit
                </Link>
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={ITEM}
                onSelect={async () => {
                  const c = await duplicateRoutine(r);
                  toast(`Duplicated as ${c.name}`);
                }}
              >
                <Copy className="size-4" /> Duplicate
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={`${ITEM} text-danger`}
                onSelect={async () => {
                  await repos.routines.remove(r.id);
                  toast(`${r.name} deleted`, {
                    action: { label: "Undo", onClick: () => void repos.routines.restore(r.id) },
                  });
                }}
              >
                <Trash2 className="size-4" /> Delete
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>
      {preview ? <p className="text-fg-3 mt-2 line-clamp-2 text-sm">{preview}</p> : null}
      <Button
        variant="secondary"
        className="mt-3"
        onClick={() => start({ routineId: r.id })}
        disabled={!count}
      >
        <Play /> Start
      </Button>
    </div>
  );
}
