"use client";

import * as React from "react";
import Link from "next/link";
import { LayoutGrid, List, Plus, Search, SlidersHorizontal, X } from "lucide-react";
import { CATEGORIES, EQUIPMENT, MOVEMENT_PATTERNS } from "@/lib/constants";
import type { Exercise } from "@/lib/schemas";
import { MUSCLES } from "@/data/muscles";
import { EQUIPMENT_LABELS } from "@/data/equipment";
import {
  CATEGORY_LABELS,
  DIFFICULTY_LABELS,
  EMPTY_FILTERS,
  PATTERN_LABELS,
  activeFilterCount,
  applyFilters,
  createSearcher,
  sortExercises,
  type LibraryFilters,
  type SortKey,
} from "@/lib/library";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { useExerciseUsage } from "@/lib/hooks/training";
import { Button, LinkButton } from "@/components/ui/button";
import { Chip, Input, NativeSelect, Segmented, SwitchRow } from "@/components/ui/inputs";
import { Sheet } from "@/components/ui/overlays";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { ExerciseCard, ExerciseRow } from "./exercise-row";

const PAGE = 40;

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

function FilterGroup<T extends string | number>({
  title,
  options,
  value,
  onChange,
  label,
}: {
  title: string;
  options: readonly T[];
  value: T[];
  onChange: (v: T[]) => void;
  label: (v: T) => string;
}) {
  return (
    <fieldset className="mb-5">
      <legend className="text-fg-2 mb-2 text-[13px] font-semibold tracking-[0.1em] uppercase">
        {title}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <Chip
            key={String(o)}
            active={value.includes(o)}
            onClick={() => onChange(toggle(value, o))}
          >
            {label(o)}
          </Chip>
        ))}
      </div>
    </fieldset>
  );
}

/** Searchable, filterable exercise library (list or card view). */
export function ExerciseLibrary({ autoFocus = false }: { autoFocus?: boolean }) {
  const { list, loading } = useExercises();
  const settings = useSettings();
  const usage = useExerciseUsage();
  const [q, setQ] = React.useState("");
  const [filters, setFilters] = React.useState<LibraryFilters>(EMPTY_FILTERS);
  const [sort, setSort] = React.useState<SortKey>("az");
  const [layout, setLayout] = React.useState<"list" | "grid">("list");
  const [limit, setLimit] = React.useState(PAGE);
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const deferredQ = React.useDeferredValue(q);

  const search = React.useMemo(() => createSearcher(list), [list]);
  const results = React.useMemo(() => {
    const filtered = new Set(applyFilters(list, filters, settings.equipment).map((e) => e.id));
    const searched = search(deferredQ).filter((e) => filtered.has(e.id));
    return deferredQ.trim() ? searched : sortExercises(searched, sort, usage);
  }, [list, filters, settings.equipment, search, deferredQ, sort, usage]);

  // Reset paging when the query, filters or sort change (adjusting state during render, not in an effect).
  const pageKey = `${deferredQ}|${JSON.stringify(filters)}|${sort}`;
  const [pagedFor, setPagedFor] = React.useState(pageKey);
  if (pagedFor !== pageKey) {
    setPagedFor(pageKey);
    setLimit(PAGE);
  }

  const sentinel = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (ents) => ents[0]?.isIntersecting && setLimit((l) => l + PAGE),
      { rootMargin: "600px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [results.length]);

  const count = activeFilterCount(filters);
  const shown: Exercise[] = results.slice(0, limit);

  return (
    <section aria-labelledby="library-title">
      <h2 id="library-title" className="sr-only">
        Exercise library
      </h2>
      <div className="sticky top-0 z-20 -mx-1 mb-3 bg-[color-mix(in_oklab,var(--bg),transparent_8%)] px-1 pt-1 pb-2 backdrop-blur-md">
        <div className="relative">
          <Search
            className="text-fg-3 pointer-events-none absolute top-1/2 left-4 size-[18px] -translate-y-1/2"
            aria-hidden
          />
          <Input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${list.length || 200}+ exercises`}
            aria-label="Search exercises"
            className="pr-11 pl-11"
            autoFocus={autoFocus}
            enterKeyHint="search"
          />
          {q ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label="Clear search"
              className="text-fg-2 hover:text-fg absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-xl"
            >
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <Button
            size="sm"
            variant={count ? "primary" : "secondary"}
            onClick={() => setFiltersOpen(true)}
            aria-label={`Filters${count ? `, ${count} active` : ""}`}
          >
            <SlidersHorizontal /> Filters{count ? ` · ${count}` : ""}
          </Button>
          <div className="w-[150px]">
            <NativeSelect
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              aria-label="Sort exercises"
              className="h-9 rounded-xl text-sm"
            >
              <option value="az">A–Z</option>
              <option value="used">Most used</option>
              <option value="recent">Recently used</option>
            </NativeSelect>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Segmented
              size="sm"
              label="Layout"
              value={layout}
              onChange={setLayout}
              options={[
                {
                  value: "list",
                  label: (
                    <>
                      <List className="inline size-4" aria-hidden />
                      <span className="sr-only">List</span>
                    </>
                  ),
                },
                {
                  value: "grid",
                  label: (
                    <>
                      <LayoutGrid className="inline size-4" aria-hidden />
                      <span className="sr-only">Cards</span>
                    </>
                  ),
                },
              ]}
            />
          </div>
        </div>
      </div>

      <div className="text-fg-2 mb-2 flex items-center justify-between text-sm">
        <p aria-live="polite">
          {loading ? "Loading…" : `${results.length} exercise${results.length === 1 ? "" : "s"}`}
        </p>
        <Link
          href="/exercise/new"
          className="text-accent-ink hover:bg-surface-2 inline-flex h-9 items-center gap-1.5 rounded-xl px-2 font-medium"
        >
          <Plus className="size-4" aria-hidden /> Custom exercise
        </Link>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-2xl" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <EmptyState
          icon="list"
          title="No exercises match"
          body={
            q
              ? `Nothing for “${q}”. Try a muscle (“lats”) or a piece of kit (“kettlebell”).`
              : "Loosen a filter or two."
          }
          action={
            <div className="flex gap-2">
              {count ? (
                <Button onClick={() => setFilters(EMPTY_FILTERS)}>Clear filters</Button>
              ) : null}
              <LinkButton href="/exercise/new" variant="primary">
                Create “{q || "custom"}”
              </LinkButton>
            </div>
          }
        />
      ) : layout === "list" ? (
        <ul className="-mx-2 divide-y divide-[var(--border)]">
          {shown.map((e) => (
            <li key={e.id}>
              <ExerciseRow e={e} />
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-3">
          {shown.map((e) => (
            <li key={e.id} className="flex">
              <ExerciseCard e={e} />
            </li>
          ))}
        </ul>
      )}
      {limit < results.length ? <div ref={sentinel} className="h-10" aria-hidden /> : null}

      <Sheet
        open={filtersOpen}
        onOpenChange={setFiltersOpen}
        title="Filters"
        description={`${results.length} matching`}
        headerAction={
          count ? (
            <Button size="sm" variant="ghost" onClick={() => setFilters(EMPTY_FILTERS)}>
              Reset
            </Button>
          ) : undefined
        }
      >
        <SwitchRow
          id="f-available"
          label="Only kit I have"
          description="Uses the equipment from your profile"
          checked={filters.availableOnly}
          onCheckedChange={(v) => setFilters({ ...filters, availableOnly: v })}
        />
        <SwitchRow
          id="f-custom"
          label="Only my custom exercises"
          checked={filters.customOnly}
          onCheckedChange={(v) => setFilters({ ...filters, customOnly: v })}
        />
        <div className="h-4" />
        <FilterGroup
          title="Category"
          options={CATEGORIES}
          value={filters.categories}
          onChange={(v) => setFilters({ ...filters, categories: v })}
          label={(c) => CATEGORY_LABELS[c]}
        />
        <FilterGroup
          title="Muscle"
          options={MUSCLES.map((m) => m.id)}
          value={filters.muscles}
          onChange={(v) => setFilters({ ...filters, muscles: v })}
          label={(m) => MUSCLES.find((x) => x.id === m)!.name}
        />
        <FilterGroup
          title="Equipment"
          options={EQUIPMENT}
          value={filters.equipment}
          onChange={(v) => setFilters({ ...filters, equipment: v })}
          label={(q) => EQUIPMENT_LABELS[q]}
        />
        <FilterGroup
          title="Difficulty"
          options={[1, 2, 3] as const}
          value={filters.difficulty}
          onChange={(v) => setFilters({ ...filters, difficulty: v })}
          label={(d) => DIFFICULTY_LABELS[d]}
        />
        <FilterGroup
          title="Movement pattern"
          options={MOVEMENT_PATTERNS}
          value={filters.patterns}
          onChange={(v) => setFilters({ ...filters, patterns: v })}
          label={(p) => PATTERN_LABELS[p]}
        />
        <FilterGroup
          title="Mechanic"
          options={["compound", "isolation"] as const}
          value={filters.mechanic}
          onChange={(v) => setFilters({ ...filters, mechanic: v })}
          label={(m) => (m === "compound" ? "Compound" : "Isolation")}
        />
        <div className="sticky bottom-0 -mx-5 bg-gradient-to-t from-[var(--surface-1)] px-5 pt-4 pb-1">
          <Button
            variant="primary"
            size="lg"
            className="w-full"
            onClick={() => setFiltersOpen(false)}
          >
            Show {results.length} exercises
          </Button>
        </div>
      </Sheet>
    </section>
  );
}
