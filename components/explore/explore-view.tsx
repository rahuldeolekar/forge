"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { RotateCcw, X } from "lucide-react";
import { MUSCLE_BY_ID, MUSCLE_GROUPS, musclesInGroup } from "@/data/muscles";
import { MUSCLE_IDS } from "@/lib/constants";
import type { MuscleId } from "@/lib/schemas";
import { useTrainingSnapshot } from "@/lib/hooks/training";
import { exercisesHittingAll } from "@/lib/library";
import { BodyMap, type BodyView } from "@/components/body-map/body-map";
import { ExerciseLibrary } from "@/components/exercise/library";
import { MusclePanel } from "./muscle-panel";
import { Button } from "@/components/ui/button";
import { Chip, Segmented } from "@/components/ui/inputs";
import { PageHeader } from "@/components/ui/misc";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { cn } from "@/lib/utils";

function isMuscle(v: string | null): v is MuscleId {
  return !!v && (MUSCLE_IDS as readonly string[]).includes(v);
}

function HeatLegend() {
  return (
    <div className="text-fg-2 flex items-center gap-2 text-xs" aria-hidden>
      <span>Fresh</span>
      <span
        className="h-2 w-24 rounded-full"
        style={{
          background:
            "linear-gradient(90deg, var(--heat-0), var(--heat-1), var(--heat-2), var(--heat-3))",
        }}
      />
      <span>Worked</span>
      <span className="ml-2 inline-block h-3 w-5 rounded-sm border border-dashed border-[var(--heat-1)]" />
      <span>Neglected</span>
    </div>
  );
}

export function ExploreView() {
  const params = useSearchParams();
  const router = useRouter();
  const desktop = useMediaQuery("(min-width: 1024px)");
  const snap = useTrainingSnapshot();
  const [view, setView] = React.useState<BodyView>(
    params.get("view") === "back" ? "back" : "front",
  );
  const [mode, setMode] = React.useState<"select" | "heat">(
    params.get("mode") === "heat" ? "heat" : "select",
  );
  const [tab, setTab] = React.useState<"map" | "library">(
    params.get("tab") === "library" ? "library" : "map",
  );
  const initial = params.get("muscle");
  const [selected, setSelected] = React.useState<MuscleId[]>(isMuscle(initial) ? [initial] : []);
  const [panelOpen, setPanelOpen] = React.useState(isMuscle(initial));

  // F flips the figure (ignored while typing).
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (
        t.closest("input, textarea, select, [contenteditable=true]") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      if (e.key === "f" || e.key === "F") setView((v) => (v === "front" ? "back" : "front"));
      if (e.key === "Escape") setSelected([]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Keep the URL shareable (?muscle=…) without adding history entries for every tap.
  React.useEffect(() => {
    const url = new URL(window.location.href);
    if (selected.length === 1) url.searchParams.set("muscle", selected[0]);
    else url.searchParams.delete("muscle");
    if (url.href !== window.location.href)
      router.replace(url.pathname + url.search, { scroll: false });
  }, [selected, router]);

  const onActivate = (id: MuscleId, { multi }: { multi: boolean }) => {
    setSelected((cur) => {
      if (multi) return cur.includes(id) ? cur.filter((m) => m !== id) : [...cur, id];
      return cur.length === 1 && cur[0] === id && panelOpen ? cur : [id];
    });
    setPanelOpen(!multi);
  };

  const selectGroup = (g: string) => {
    const ms = musclesInGroup(g);
    const all = ms.every((m) => selected.includes(m));
    setSelected(
      all ? selected.filter((m) => !ms.includes(m)) : Array.from(new Set([...selected, ...ms])),
    );
    setPanelOpen(false);
  };

  const combinedCount =
    selected.length > 1 ? exercisesHittingAll(snap.exercises, selected).length : 0;

  const map = (
    <div className="card hero-glow relative overflow-hidden p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Segmented
          size="sm"
          label="Map mode"
          value={mode}
          onChange={setMode}
          options={[
            { value: "select", label: "Explore" },
            { value: "heat", label: "Recovery" },
          ]}
        />
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setView(view === "front" ? "back" : "front")}
          aria-keyshortcuts="F"
          title="Flip the body (F)"
        >
          <RotateCcw aria-hidden /> {view === "front" ? "Show back" : "Show front"}
        </Button>
      </div>
      <div
        className="no-scrollbar -mx-4 mb-2 flex gap-2 overflow-x-auto px-4 sm:-mx-5 sm:px-5 lg:mx-0 lg:flex-wrap lg:px-0"
        role="group"
        aria-label="Select a muscle group"
      >
        {MUSCLE_GROUPS.map((g) => {
          const ms = musclesInGroup(g);
          const on = ms.every((m) => selected.includes(m));
          return (
            <Chip key={g} active={on} onClick={() => selectGroup(g)} className="h-9">
              {g}
            </Chip>
          );
        })}
      </div>
      <div className="mx-auto w-[min(250px,calc(54dvh*0.4545))] py-2">
        <BodyMap
          view={view}
          onViewChange={setView}
          mode={mode}
          selected={selected}
          onActivate={onActivate}
          heat={snap.load}
          neglected={snap.neglected}
          info={snap.info}
          label="Muscle map"
        />
      </div>
      {mode === "heat" ? (
        <div className="mt-2 flex flex-col items-center gap-1">
          <HeatLegend />
          {!snap.hasHistory ? (
            <p className="text-fg-2 text-center text-sm">
              Log a workout and this map shows what&apos;s fresh and what&apos;s cooked.
            </p>
          ) : null}
        </div>
      ) : (
        <p className="text-fg-3 mt-1 text-center text-xs">
          Tap a muscle · long-press or shift-click to combine · swipe or press F to flip
        </p>
      )}

      {selected.length > 1 ? (
        <div className="glass border-line-strong absolute inset-x-3 bottom-3 flex items-center gap-2 rounded-2xl border p-2 pl-4 shadow-xl">
          <p className="min-w-0 flex-1 truncate text-sm">
            <span className="font-semibold">
              {selected.map((m) => MUSCLE_BY_ID[m].name).join(" + ")}
            </span>
            <span className="text-fg-2"> · {combinedCount} hit all</span>
          </p>
          <Button size="sm" variant="primary" onClick={() => setPanelOpen(true)}>
            Show
          </Button>
          <Button
            size="icon-sm"
            variant="ghost"
            aria-label="Clear selection"
            onClick={() => setSelected([])}
          >
            <X />
          </Button>
        </div>
      ) : null}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Explore"
        subtitle="Tap the body to find what trains it, or search the full library."
      />
      {desktop ? (
        <div className="grid grid-cols-[minmax(340px,420px)_1fr] gap-8">
          <div className="sticky top-6 self-start">{map}</div>
          <ExerciseLibrary />
        </div>
      ) : (
        <>
          <Segmented
            label="Explore view"
            value={tab}
            onChange={setTab}
            className="mb-4 flex w-full"
            options={[
              { value: "map", label: "Body map" },
              { value: "library", label: "Library" },
            ]}
          />
          <div className={cn(tab !== "map" && "hidden")}>{map}</div>
          <div className={cn(tab !== "library" && "hidden")}>
            <ExerciseLibrary />
          </div>
        </>
      )}
      <MusclePanel
        open={panelOpen}
        onOpenChange={(o) => {
          setPanelOpen(o);
          if (!o && selected.length === 1) setSelected([]);
        }}
        muscles={selected}
        exercises={snap.exercises}
        load={snap.load}
        lastTrained={snap.lastTrained}
        neglected={snap.neglected}
      />
    </div>
  );
}
