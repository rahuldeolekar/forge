"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Dialog as RDialog } from "radix-ui";
import {
  CalendarPlus,
  Compass,
  Dumbbell,
  Flame,
  Footprints,
  Home,
  LineChart,
  ListPlus,
  Moon,
  Play,
  Plus,
  Scale,
  Search,
  Settings,
  Sparkles,
  Sun,
  Timer,
  Trophy,
  User,
} from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useExercises, useRoutines, useSettings } from "@/lib/hooks/data";
import { usePlan } from "@/lib/hooks/plan";
import { useStartWorkout } from "@/lib/hooks/use-start-workout";
import { useUI } from "@/lib/stores/ui";
import { createSearcher } from "@/lib/library";
import { routineFromExercises } from "@/lib/programs";
import { exerciseHref } from "@/components/exercise/exercise-row";
import { MuscleThumb } from "@/components/body-map/body-map";

interface Item {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  keywords?: string[];
  run: () => void | Promise<void>;
}

const itemCls =
  "flex min-h-12 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] text-fg data-[selected=true]:bg-surface-3 [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-fg-2";
const groupCls =
  "[&_[cmdk-group-heading]]:px-3 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:pt-3 [&_[cmdk-group-heading]]:text-xs [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-fg-3";

/** Cmd/Ctrl+K: jump to exercises, routines and actions ("start workout", "log weight"). */
export function CommandPalette() {
  const open = useUI((s) => s.commandOpen);
  const setOpen = useUI((s) => s.setCommandOpen);
  const router = useRouter();
  const { list } = useExercises();
  const routines = useRoutines() ?? [];
  const plan = usePlan();
  const settings = useSettings();
  const start = useStartWorkout();
  const [q, setQ] = React.useState("");

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useUI.getState().commandOpen);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  const [wasOpen, setWasOpen] = React.useState(open);
  if (wasOpen !== open) {
    setWasOpen(open);
    if (open) setQ("");
  }

  const search = React.useMemo(() => createSearcher(list), [list]);
  // Literal name matches first; fuzzy matches only top up short lists so "log" doesn't surface noise.
  const exerciseHits = React.useMemo(() => {
    const n = q.trim().toLowerCase();
    if (n.length < 2) return [];
    const literal = list.filter(
      (e) => e.name.toLowerCase().includes(n) || e.aliases.some((a) => a.toLowerCase().includes(n)),
    );
    const fuzzy =
      n.length >= 3 && literal.length < 3
        ? search(q)
            .filter((e) => !literal.includes(e))
            .slice(0, 3)
        : [];
    return [...literal, ...fuzzy].slice(0, 8);
  }, [q, search, list]);

  const go = (href: string) => () => router.push(href);
  const today = plan.todays[0];
  const actions: Item[] = [
    ...(today
      ? [
          {
            id: "start-today",
            label: `Start ${today.name}`,
            hint: "Today's workout",
            icon: <Play />,
            keywords: ["start workout", "today", "train"],
            run: () => start({ routineId: today.id }),
          },
        ]
      : []),
    {
      id: "start-empty",
      label: "Start empty workout",
      icon: <Dumbbell />,
      keywords: ["start workout", "freestyle", "train", "lift"],
      run: () => start({ name: "Freestyle workout" }),
    },
    {
      id: "log-weight",
      label: "Log weight",
      icon: <Scale />,
      keywords: ["bodyweight", "weigh", "scale"],
      run: go("/body?log=1"),
    },
    {
      id: "log-cardio",
      label: "Log cardio",
      icon: <Footprints />,
      keywords: ["run", "ride", "row", "swim"],
      run: go("/cardio"),
    },
    {
      id: "timer",
      label: "Interval timer",
      icon: <Timer />,
      keywords: ["emom", "amrap", "tabata", "for time"],
      run: go("/timer"),
    },
    {
      id: "hyrox",
      label: "Hyrox race simulator",
      icon: <Flame />,
      keywords: ["race", "simulation"],
      run: go("/hyrox/race"),
    },
    {
      id: "ask",
      label: "Ask the coach",
      icon: <Sparkles />,
      keywords: ["ai", "help", "advice"],
      run: () => useUI.getState().openCoach(),
    },
    {
      id: "new-routine",
      label: "New routine",
      icon: <ListPlus />,
      keywords: ["create", "build"],
      run: async () => {
        const r = await routineFromExercises("New routine", []);
        router.push(`/routine?id=${r.id}&new=1`);
      },
    },
    {
      id: "custom-exercise",
      label: "Create custom exercise",
      icon: <Plus />,
      keywords: ["new exercise"],
      run: go("/exercise/new"),
    },
    {
      id: "plan",
      label: "Plan my week",
      icon: <CalendarPlus />,
      keywords: ["schedule", "program"],
      run: go("/train"),
    },
    {
      id: "theme",
      label: settings.theme === "light" ? "Switch to dark theme" : "Switch to light theme",
      icon: settings.theme === "light" ? <Moon /> : <Sun />,
      keywords: ["appearance", "dark mode", "light mode"],
      run: () => repos.settings.update({ theme: settings.theme === "light" ? "dark" : "light" }),
    },
  ];
  const pages: Item[] = [
    { id: "home", label: "Home", icon: <Home />, run: go("/") },
    {
      id: "explore",
      label: "Explore",
      hint: "Body map & library",
      icon: <Compass />,
      keywords: ["muscles", "body map", "library"],
      run: go("/explore"),
    },
    {
      id: "train",
      label: "Train",
      hint: "Routines & programs",
      icon: <Dumbbell />,
      run: go("/train"),
    },
    {
      id: "progress",
      label: "Progress",
      icon: <LineChart />,
      keywords: ["charts", "stats", "dashboard"],
      run: go("/progress"),
    },
    {
      id: "prs",
      label: "Personal records",
      icon: <Trophy />,
      keywords: ["pr", "best"],
      run: go("/progress#prs"),
    },
    {
      id: "profile",
      label: "Profile & badges",
      icon: <User />,
      keywords: ["achievements", "badges"],
      run: go("/profile"),
    },
    {
      id: "settings",
      label: "Settings",
      icon: <Settings />,
      keywords: ["units", "export", "import", "demo"],
      run: go("/settings"),
    },
  ];

  const routineItems: Item[] = routines.map((r) => ({
    id: `routine-${r.id}`,
    label: r.name,
    hint: "Routine",
    icon: <span className="size-3 rounded-full" style={{ background: r.colour }} aria-hidden />,
    keywords: ["routine"],
    run: go(`/routine?id=${r.id}`),
  }));
  const needle = q.trim().toLowerCase();
  const match = (it: Item) =>
    !needle ||
    `${it.label} ${it.hint ?? ""} ${it.keywords?.join(" ") ?? ""}`.toLowerCase().includes(needle);
  const shownActions = actions.filter(match);
  const shownRoutines = routineItems.filter(match);
  const shownPages = pages.filter(match);
  const nothing =
    !exerciseHits.length && !shownActions.length && !shownRoutines.length && !shownPages.length;

  const run = (fn: () => void | Promise<void>) => {
    setOpen(false);
    void fn();
  };

  const renderItems = (items: Item[]) =>
    items.map((it) => (
      <Command.Item key={it.id} value={it.id} onSelect={() => run(it.run)} className={itemCls}>
        {it.icon}
        <span className="flex-1 truncate">{it.label}</span>
        {it.hint ? <span className="text-fg-3 text-sm">{it.hint}</span> : null}
      </Command.Item>
    ));

  return (
    <RDialog.Root open={open} onOpenChange={setOpen}>
      <RDialog.Portal>
        <RDialog.Overlay className="fixed inset-0 z-[90] bg-[var(--overlay)] backdrop-blur-sm" />
        <RDialog.Content
          className="border-line-strong bg-surface-1 fixed top-[max(16px,10dvh)] left-1/2 z-[91] w-[calc(100%-24px)] max-w-xl -translate-x-1/2 overflow-hidden rounded-[24px] border shadow-2xl"
          aria-describedby={undefined}
        >
          <RDialog.Title className="sr-only">Search Forge</RDialog.Title>
          <Command label="Search exercises, routines and actions" loop shouldFilter={false}>
            <div className="border-line flex items-center gap-3 border-b px-4">
              <Search className="text-fg-2 size-5 shrink-0" aria-hidden />
              <Command.Input
                value={q}
                onValueChange={setQ}
                placeholder="Search exercises, routines, actions…"
                className="text-fg placeholder:text-fg-3 h-14 flex-1 bg-transparent text-base outline-none"
                data-testid="command-input"
              />
              <kbd className="bg-surface-3 text-fg-2 hidden rounded-md px-1.5 py-0.5 text-[11px] font-semibold sm:block">
                Esc
              </kbd>
            </div>
            <Command.List className="max-h-[min(60dvh,460px)] overflow-y-auto p-2">
              {nothing ? (
                <p className="text-fg-2 px-3 py-8 text-center text-sm" role="status">
                  No matches. Try a muscle (“glutes”) or equipment (“kettlebell”).
                </p>
              ) : null}
              {shownActions.length ? (
                <Command.Group heading="Actions" className={groupCls}>
                  {renderItems(shownActions)}
                </Command.Group>
              ) : null}
              {exerciseHits.length ? (
                <Command.Group heading="Exercises" className={groupCls}>
                  {exerciseHits.map((e) => (
                    <Command.Item
                      key={e.id}
                      value={`exercise-${e.id}`}
                      onSelect={() => run(() => router.push(exerciseHref(e.id)))}
                      className={itemCls}
                    >
                      <MuscleThumb
                        primary={e.primaryMuscles}
                        secondary={e.secondaryMuscles}
                        className="size-8 rounded-lg"
                      />
                      <span className="flex-1 truncate">{e.name}</span>
                      <span className="text-fg-3 text-sm capitalize">
                        {e.equipment[0]?.replace(/-/g, " ")}
                      </span>
                    </Command.Item>
                  ))}
                </Command.Group>
              ) : null}
              {shownRoutines.length ? (
                <Command.Group heading="Routines" className={groupCls}>
                  {renderItems(shownRoutines)}
                </Command.Group>
              ) : null}
              {shownPages.length ? (
                <Command.Group heading="Go to" className={groupCls}>
                  {renderItems(shownPages)}
                </Command.Group>
              ) : null}
            </Command.List>
          </Command>
        </RDialog.Content>
      </RDialog.Portal>
    </RDialog.Root>
  );
}
