"use client";

import * as React from "react";
import { Check, Plus, Search } from "lucide-react";
import type { Exercise } from "@/lib/schemas";
import { useExercises, useFavouriteLists, useSettings } from "@/lib/hooks/data";
import { createSearcher, rankSubstitutes } from "@/lib/library";
import { isAvailable } from "@/data/equipment";
import { Sheet } from "@/components/ui/overlays";
import { Chip, Input } from "@/components/ui/inputs";
import { Button } from "@/components/ui/button";
import { ExerciseRow } from "./exercise-row";

/**
 * Searchable exercise picker. Single mode calls onPick immediately; multi mode collects
 * a selection. With `swapFor`, ranked substitutes are shown first.
 */
export function ExercisePicker({
  open,
  onOpenChange,
  onPick,
  title = "Add exercise",
  multi = false,
  swapFor,
  exclude = [],
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onPick: (ids: string[]) => void;
  title?: string;
  multi?: boolean;
  swapFor?: Exercise;
  exclude?: string[];
}) {
  const { list } = useExercises();
  const settings = useSettings();
  const lists = useFavouriteLists();
  const [q, setQ] = React.useState("");
  const [source, setSource] = React.useState<string>("all");
  const [picked, setPicked] = React.useState<string[]>([]);
  const [mineOnly, setMineOnly] = React.useState(true);
  const [wasOpen, setWasOpen] = React.useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (!open) {
      setQ("");
      setPicked([]);
    }
  }

  const search = React.useMemo(() => createSearcher(list), [list]);
  const subs = React.useMemo(
    () =>
      swapFor ? rankSubstitutes(swapFor, list, mineOnly ? settings.equipment : undefined, 10) : [],
    [swapFor, list, mineOnly, settings.equipment],
  );
  const results = React.useMemo(() => {
    let r = search(q);
    if (source !== "all") {
      const l = lists?.find((x) => x.id === source);
      r = r.filter((e) => l?.exerciseIds.includes(e.id));
    }
    if (mineOnly) r = r.filter((e) => isAvailable(e.equipment, settings.equipment));
    return r.filter((e) => !exclude.includes(e.id)).slice(0, 80);
  }, [search, q, source, lists, mineOnly, settings.equipment, exclude]);

  const choose = (id: string) => {
    if (!multi) {
      onPick([id]);
      onOpenChange(false);
      return;
    }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };

  const row = (e: Exercise) => {
    const on = picked.includes(e.id);
    return (
      <li key={e.id}>
        <ExerciseRow
          e={e}
          selected={on}
          action={
            <Button
              size="icon-sm"
              variant={on ? "primary" : "secondary"}
              onClick={() => choose(e.id)}
              aria-label={`${on ? "Remove" : "Add"} ${e.name}`}
              aria-pressed={multi ? on : undefined}
            >
              {on ? <Check /> : <Plus />}
            </Button>
          }
        />
      </li>
    );
  };

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={swapFor ? `Replacing ${swapFor.name}` : undefined}
    >
      <div className="sticky top-0 z-10 -mx-5 bg-[var(--surface-1)] px-5 pb-2">
        <div className="relative">
          <Search
            className="text-fg-3 pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2"
            aria-hidden
          />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search exercises"
            aria-label="Search exercises"
            className="pl-11"
            type="search"
          />
        </div>
        <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
          <Chip active={mineOnly} onClick={() => setMineOnly(!mineOnly)} className="h-9">
            My kit
          </Chip>
          <Chip active={source === "all"} onClick={() => setSource("all")} className="h-9">
            All
          </Chip>
          {(lists ?? []).map((l) => (
            <Chip
              key={l.id}
              active={source === l.id}
              onClick={() => setSource(l.id)}
              className="h-9"
            >
              {l.emoji} {l.name}
            </Chip>
          ))}
        </div>
      </div>
      {swapFor && !q && source === "all" ? (
        <>
          <h3 className="text-fg-2 mt-2 mb-1 text-[13px] font-semibold tracking-[0.1em] uppercase">
            Best matches
          </h3>
          <ul className="-mx-2 mb-4">{subs.map(row)}</ul>
          <h3 className="text-fg-2 mb-1 text-[13px] font-semibold tracking-[0.1em] uppercase">
            Everything else
          </h3>
        </>
      ) : null}
      <ul className="-mx-2">{results.map(row)}</ul>
      {!results.length ? (
        <p className="text-fg-2 py-8 text-center">
          No matches{mineOnly ? " with your kit — try turning off My kit" : ""}.
        </p>
      ) : null}
      {multi && picked.length ? (
        <div className="sticky bottom-0 -mx-5 bg-gradient-to-t from-[var(--surface-1)] via-[var(--surface-1)] px-5 pt-4 pb-1">
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => {
              onPick(picked);
              onOpenChange(false);
            }}
          >
            Add {picked.length} exercise{picked.length === 1 ? "" : "s"}
          </Button>
        </div>
      ) : null}
    </Sheet>
  );
}
