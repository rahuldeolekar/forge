"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import {
  ArrowLeft,
  Check,
  Dumbbell,
  Flame,
  Footprints,
  Heart,
  Home as HomeIcon,
  Sparkles,
  User,
  Warehouse,
} from "lucide-react";
import { completeOnboarding, DISCLAIMER, GOAL_TEMPLATE, skipOnboarding } from "@/lib/onboarding";
import { PROGRAM_TEMPLATES, STARTER_BASELINES } from "@/data/templates";
import { EQUIPMENT_PRESETS } from "@/data/equipment";
import { useExercises, useSettings } from "@/lib/hooks/data";
import { displayWeight, toKg } from "@/lib/calc/units";
import type { EquipmentPreset, Experience, Goal, Settings } from "@/lib/schemas";
import { Button } from "@/components/ui/button";
import { Field, Input, NativeSelect, Segmented } from "@/components/ui/inputs";
import { LogoMark } from "@/components/shell/logo";
import { cn } from "@/lib/utils";

const GOALS: { value: Goal; label: string; hint: string; icon: React.ReactNode }[] = [
  { value: "muscle", label: "Build muscle", hint: "Size and shape", icon: <Dumbbell /> },
  {
    value: "general",
    label: "Get stronger",
    hint: "Strength with some conditioning",
    icon: <Sparkles />,
  },
  { value: "fat-loss", label: "Lose fat", hint: "Keep muscle, drop fat", icon: <Flame /> },
  { value: "endurance", label: "Endurance", hint: "Run, ride, row further", icon: <Footprints /> },
  { value: "hyrox", label: "Hyrox", hint: "Race-ready hybrid fitness", icon: <Heart /> },
];

const PRESET_ICONS: Record<Exclude<EquipmentPreset, "custom">, React.ReactNode> = {
  "commercial-gym": <Warehouse />,
  "home-dumbbells": <HomeIcon />,
  "bodyweight-only": <User />,
};

const STEPS = ["Welcome", "Goal", "Setup", "Units", "Plan"] as const;

function OptionCard({
  selected,
  onClick,
  icon,
  title,
  hint,
  badge,
  testId,
}: {
  selected: boolean;
  onClick: () => void;
  icon?: React.ReactNode;
  title: string;
  hint?: string;
  badge?: string;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onClick}
      data-testid={testId}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border p-4 text-left transition-colors",
        selected
          ? "bg-accent-soft border-[var(--accent-ink)]"
          : "border-line bg-surface-1 hover:bg-surface-2",
      )}
    >
      {icon ? (
        <span
          className={cn(
            "grid size-10 shrink-0 place-items-center rounded-xl [&_svg]:size-5",
            selected ? "bg-accent text-accent-fg" : "bg-surface-3 text-fg",
          )}
        >
          {icon}
        </span>
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="text-fg flex items-center gap-2 font-semibold">
          {title}
          {badge ? (
            <span className="bg-surface-3 text-accent-ink rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap">
              {badge}
            </span>
          ) : null}
        </span>
        {hint ? <span className="text-fg-2 mt-0.5 block text-sm">{hint}</span> : null}
      </span>
      <span
        className={cn(
          "grid size-6 shrink-0 place-items-center rounded-full border",
          selected ? "bg-accent text-accent-fg border-transparent" : "border-line-strong",
        )}
        aria-hidden
      >
        {selected ? <Check className="size-4" /> : null}
      </span>
    </button>
  );
}

export function OnboardingFlow() {
  const router = useRouter();
  const current = useSettings();
  const { map } = useExercises();
  const [step, setStep] = React.useState(0);
  const [busy, setBusy] = React.useState(false);
  const [s, setS] = React.useState<Partial<Settings>>({});
  const [templateKey, setTemplateKey] = React.useState<string | null>(null);
  const [useBaselines, setUseBaselines] = React.useState(true);
  const [baselines, setBaselines] = React.useState<Record<string, string>>({});

  const v = { ...current, ...s } as Settings;
  const set = (patch: Partial<Settings>) => setS((p) => ({ ...p, ...patch }));
  const chosenTemplate = templateKey ?? GOAL_TEMPLATE[v.goal] ?? "starter";
  const baselineValue = (id: string, kg: number) =>
    baselines[id] ?? String(displayWeight(kg, v.units));

  const finish = async (withPlan: boolean) => {
    setBusy(true);
    const kg =
      withPlan && chosenTemplate === "starter" && useBaselines
        ? Object.fromEntries(
            STARTER_BASELINES.map((b) => [
              b.exerciseId,
              toKg(Number(baselineValue(b.exerciseId, b.weightKg)) || 0, v.units),
            ]),
          )
        : undefined;
    await completeOnboarding({
      settings: s,
      templateKey: withPlan && chosenTemplate !== "blank" ? chosenTemplate : null,
      baselines: kg,
    });
    router.replace("/");
  };

  const skipAll = async () => {
    setBusy(true);
    await skipOnboarding();
    router.replace("/");
  };

  const next = () => (step < STEPS.length - 1 ? setStep(step + 1) : void finish(true));

  // Already set up (for example after restoring a backup on another tab): nothing to do here.
  const alreadyOnboarded = current.loaded && current.onboarded && !busy;
  React.useEffect(() => {
    if (alreadyOnboarded) router.replace("/");
  }, [alreadyOnboarded, router]);

  return (
    <div className="bg-bg fixed inset-0 z-[65] overflow-y-auto">
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 pt-[max(16px,env(safe-area-inset-top))] pb-[max(20px,env(safe-area-inset-bottom))]">
        <header className="flex h-12 items-center justify-between">
          {step > 0 ? (
            <Button variant="ghost" size="icon" aria-label="Back" onClick={() => setStep(step - 1)}>
              <ArrowLeft />
            </Button>
          ) : (
            <LogoMark className="size-9" />
          )}
          <div
            className="mx-4 flex flex-1 gap-1.5"
            role="progressbar"
            aria-label="Setup progress"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={step + 1}
            aria-valuetext={`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}
          >
            {STEPS.map((n, i) => (
              <span
                key={n}
                className={cn(
                  "h-1.5 flex-1 rounded-full transition-colors",
                  i <= step ? "bg-accent" : "bg-surface-3",
                )}
              />
            ))}
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => void skipAll()}
            disabled={busy}
            data-testid="onboarding-skip-all"
          >
            Skip
          </Button>
        </header>

        <AnimatePresence mode="wait" initial={false}>
          <motion.main
            key={step}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.22 }}
            className="flex-1 py-6"
          >
            {step === 0 ? (
              <section
                aria-labelledby="ob-title"
                className="flex min-h-[60dvh] flex-col justify-center"
              >
                <p className="text-accent-ink text-sm font-semibold tracking-[0.14em] uppercase">
                  Welcome to Forge
                </p>
                <h1
                  id="ob-title"
                  className="font-display text-fg mt-2 text-5xl leading-[0.95] font-bold uppercase"
                >
                  Train with a plan.
                  <br />
                  See every rep pay off.
                </h1>
                <p className="text-fg-2 mt-4 text-lg">
                  Four quick questions and you&apos;re training. Under a minute, and every step can
                  be skipped.
                </p>
                <div className="mt-8">
                  <Field label="What should we call you? (optional)" htmlFor="ob-name">
                    <Input
                      id="ob-name"
                      value={v.name ?? ""}
                      onChange={(e) => set({ name: e.target.value.slice(0, 60) })}
                      placeholder="First name"
                      autoComplete="given-name"
                    />
                  </Field>
                </div>
                <p
                  className="bg-surface-1 text-fg-2 mt-6 rounded-2xl p-4 text-sm"
                  data-testid="disclaimer"
                >
                  {DISCLAIMER} Talk to a professional before starting if you have an injury or a
                  health condition.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    window.location.assign(new URL("/?demo=1", window.location.origin).href)
                  }
                  className="text-fg-2 hover:text-fg mt-4 min-h-10 self-start text-sm underline underline-offset-4"
                >
                  Just looking? Explore with demo data
                </button>
              </section>
            ) : null}

            {step === 1 ? (
              <section aria-labelledby="ob-goal">
                <h1 id="ob-goal" className="font-display text-fg text-4xl font-bold uppercase">
                  What&apos;s the goal?
                </h1>
                <p className="text-fg-2 mt-1">
                  We&apos;ll suggest a plan and tune the coach to it.
                </p>
                <div role="radiogroup" aria-labelledby="ob-goal" className="mt-6 space-y-2.5">
                  {GOALS.map((g) => (
                    <OptionCard
                      key={g.value}
                      selected={v.goal === g.value}
                      onClick={() => {
                        set({ goal: g.value });
                        setTemplateKey(null);
                      }}
                      icon={g.icon}
                      title={g.label}
                      hint={g.hint}
                      testId={`goal-${g.value}`}
                    />
                  ))}
                </div>
                <h2 className="text-fg mt-8 mb-2 font-semibold">Experience</h2>
                <Segmented<Experience>
                  label="Experience"
                  className="w-full"
                  value={v.experience}
                  onChange={(x) => set({ experience: x })}
                  options={[
                    { value: "beginner", label: "New" },
                    { value: "intermediate", label: "1–3 years" },
                    { value: "advanced", label: "3+ years" },
                  ]}
                />
              </section>
            ) : null}

            {step === 2 ? (
              <section aria-labelledby="ob-setup">
                <h1 id="ob-setup" className="font-display text-fg text-4xl font-bold uppercase">
                  Where do you train?
                </h1>
                <p className="text-fg-2 mt-1">
                  Exercise suggestions only use kit you have. Fine-tune it later in Settings.
                </p>
                <div role="radiogroup" aria-labelledby="ob-setup" className="mt-6 space-y-2.5">
                  {(Object.keys(EQUIPMENT_PRESETS) as Exclude<EquipmentPreset, "custom">[]).map(
                    (k) => (
                      <OptionCard
                        key={k}
                        selected={v.equipmentPreset === k}
                        onClick={() => set({ equipmentPreset: k })}
                        icon={PRESET_ICONS[k]}
                        title={EQUIPMENT_PRESETS[k].label}
                        hint={EQUIPMENT_PRESETS[k].description}
                      />
                    ),
                  )}
                </div>
                <h2 id="ob-days" className="text-fg mt-8 mb-2 font-semibold">
                  Days per week
                </h2>
                <div
                  role="radiogroup"
                  aria-labelledby="ob-days"
                  className="grid grid-cols-7 gap-1.5"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                    <button
                      key={d}
                      type="button"
                      role="radio"
                      aria-checked={v.trainingDaysPerWeek === d}
                      onClick={() => set({ trainingDaysPerWeek: d })}
                      className={cn(
                        "font-display tabular h-12 rounded-xl text-xl font-bold",
                        v.trainingDaysPerWeek === d
                          ? "bg-accent text-accent-fg"
                          : "bg-surface-2 text-fg hover:bg-surface-3",
                      )}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            {step === 3 ? (
              <section aria-labelledby="ob-units">
                <h1 id="ob-units" className="font-display text-fg text-4xl font-bold uppercase">
                  Units & you
                </h1>
                <p className="text-fg-2 mt-1">
                  Body stats are optional. They sharpen calorie and heart-rate estimates and never
                  leave this device unless you turn on sync.
                </p>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-fg mb-2 text-sm font-medium">Weight</p>
                    <Segmented
                      label="Weight unit"
                      className="w-full"
                      value={v.units}
                      onChange={(u) => set({ units: u })}
                      options={[
                        { value: "kg", label: "kg" },
                        { value: "lb", label: "lb" },
                      ]}
                    />
                  </div>
                  <div>
                    <p className="text-fg mb-2 text-sm font-medium">Distance</p>
                    <Segmented
                      label="Distance unit"
                      className="w-full"
                      value={v.distanceUnit}
                      onChange={(u) => set({ distanceUnit: u })}
                      options={[
                        { value: "km", label: "km" },
                        { value: "mi", label: "mi" },
                      ]}
                    />
                  </div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3">
                  <Field label={`Body weight (${v.units})`} htmlFor="ob-weight">
                    <Input
                      id="ob-weight"
                      inputMode="decimal"
                      placeholder="Optional"
                      defaultValue={v.weightKg ? String(displayWeight(v.weightKg, v.units)) : ""}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        set({
                          weightKg:
                            n > 0 ? Math.min(300, Math.max(30, toKg(n, v.units))) : undefined,
                        });
                      }}
                    />
                  </Field>
                  <Field label="Height (cm)" htmlFor="ob-height">
                    <Input
                      id="ob-height"
                      inputMode="numeric"
                      placeholder="Optional"
                      defaultValue={v.heightCm ?? ""}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        set({ heightCm: n >= 100 && n <= 250 ? n : undefined });
                      }}
                    />
                  </Field>
                  <Field label="Year of birth" htmlFor="ob-birth">
                    <Input
                      id="ob-birth"
                      inputMode="numeric"
                      placeholder="Optional"
                      defaultValue={v.birthYear ?? ""}
                      onChange={(e) => {
                        const n = Number(e.target.value);
                        set({ birthYear: n >= 1900 && n <= 2030 ? n : undefined });
                      }}
                    />
                  </Field>
                  <Field label="Sex" htmlFor="ob-sex">
                    <NativeSelect
                      id="ob-sex"
                      value={v.sex}
                      onChange={(e) => set({ sex: e.target.value as Settings["sex"] })}
                    >
                      <option value="unspecified">Prefer not to say</option>
                      <option value="female">Female</option>
                      <option value="male">Male</option>
                    </NativeSelect>
                  </Field>
                </div>
              </section>
            ) : null}

            {step === 4 ? (
              <section aria-labelledby="ob-plan">
                <h1 id="ob-plan" className="font-display text-fg text-4xl font-bold uppercase">
                  Pick a plan
                </h1>
                <p className="text-fg-2 mt-1">
                  Every plan has a lighter deload week built in. Change it any time from Train.
                </p>
                <div role="radiogroup" aria-labelledby="ob-plan" className="mt-6 space-y-2.5">
                  {PROGRAM_TEMPLATES.map((t) => (
                    <OptionCard
                      key={t.key}
                      selected={chosenTemplate === t.key}
                      onClick={() => setTemplateKey(t.key)}
                      title={t.name}
                      hint={`${Object.keys(t.schedule).length} days/week · ${t.weeks} weeks`}
                      badge={
                        t.key === GOAL_TEMPLATE[v.goal]
                          ? "Matches your goal"
                          : t.key === "starter"
                            ? "Recommended"
                            : undefined
                      }
                      testId={`template-${t.key}`}
                    />
                  ))}
                  <OptionCard
                    selected={chosenTemplate === "blank"}
                    onClick={() => setTemplateKey("blank")}
                    title="Blank slate"
                    hint="Build your own routines from the exercise atlas"
                    testId="template-blank"
                  />
                </div>

                {chosenTemplate === "starter" ? (
                  <div className="bg-surface-1 mt-6 rounded-2xl p-4">
                    <label className="text-fg flex items-center gap-3 font-semibold">
                      <input
                        type="checkbox"
                        className="size-5 accent-[var(--accent)]"
                        checked={useBaselines}
                        onChange={(e) => setUseBaselines(e.target.checked)}
                      />
                      Use starting weights for the big lifts
                    </label>
                    {useBaselines ? (
                      <div className="mt-3 grid grid-cols-3 gap-2">
                        {STARTER_BASELINES.map((b) => (
                          <Field
                            key={b.exerciseId}
                            label={`${map[b.exerciseId]?.name ?? b.exerciseId} (${v.units})`}
                            htmlFor={`base-${b.exerciseId}`}
                          >
                            <Input
                              id={`base-${b.exerciseId}`}
                              inputMode="decimal"
                              value={baselineValue(b.exerciseId, b.weightKg)}
                              onChange={(e) =>
                                setBaselines((x) => ({ ...x, [b.exerciseId]: e.target.value }))
                              }
                            />
                          </Field>
                        ))}
                      </div>
                    ) : null}
                    <p className="text-fg-2 mt-2 text-xs">
                      Your first session is prefilled with these, then Forge suggests when to add
                      weight.
                    </p>
                  </div>
                ) : null}
              </section>
            ) : null}
          </motion.main>
        </AnimatePresence>

        <footer className="from-bg via-bg sticky bottom-0 -mx-5 flex gap-3 bg-gradient-to-t to-transparent px-5 pt-6 pb-1">
          {step > 0 && step < STEPS.length - 1 ? (
            <Button variant="ghost" size="lg" onClick={() => setStep(step + 1)}>
              Skip step
            </Button>
          ) : null}
          <Button
            variant="primary"
            size="lg"
            className="flex-1"
            onClick={next}
            disabled={busy}
            data-testid={step === STEPS.length - 1 ? "onboarding-finish" : "onboarding-next"}
          >
            {step === 0
              ? "Get started"
              : step === STEPS.length - 1
                ? chosenTemplate === "blank"
                  ? "Start training"
                  : "Start this plan"
                : "Continue"}
          </Button>
        </footer>
        <p
          className="sr-only"
          aria-live="polite"
        >{`Step ${step + 1} of ${STEPS.length}: ${STEPS[step]}`}</p>
      </div>
    </div>
  );
}
