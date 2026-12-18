"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bot,
  Database,
  Dumbbell,
  Info,
  Monitor,
  Moon,
  Palette,
  RefreshCw,
  Ruler,
  Sun,
  Timer,
  User,
  Wrench,
} from "lucide-react";
import { repos } from "@/lib/db/repos";
import { useSettings } from "@/lib/hooks/data";
import { isDemoMode } from "@/lib/db/db";
import { aiAvailable } from "@/lib/ai/client";
import { DISCLAIMER, GOAL_LABELS } from "@/lib/onboarding";
import { estimatedMaxHr } from "@/lib/calc/cardio";
import { displayWeight, toKg } from "@/lib/calc/units";
import { EQUIPMENT_LABELS, EQUIPMENT_PRESETS } from "@/data/equipment";
import { ACCENTS, EQUIPMENT, GOALS } from "@/lib/constants";
import type { Accent, EquipmentPreset, Settings } from "@/lib/schemas";
import { CardHeader } from "@/components/ui/card";
import { Chip, Field, Input, NativeSelect, Segmented, SwitchRow } from "@/components/ui/inputs";
import { PageHeader } from "@/components/ui/misc";
import { Stepper } from "@/components/workout/stepper";
import { Button } from "@/components/ui/button";
import { DataSection } from "./data-section";
import { SyncSection } from "./sync-section";
import { cn } from "@/lib/utils";

const ACCENT_SWATCH: Record<Accent, { label: string; colour: string }> = {
  volt: { label: "Volt", colour: "#C6FF3D" },
  mint: { label: "Mint", colour: "#3DFFB4" },
  ember: { label: "Ember", colour: "#FF8A3D" },
  iris: { label: "Iris", colour: "#A98BFF" },
};

const PLATE_SETS = {
  kg: [25, 20, 15, 10, 5, 2.5, 1.25, 0.5],
  lb: [45, 35, 25, 10, 5, 2.5],
} as const;

function Section({
  id,
  title,
  icon,
  children,
  subtitle,
}: {
  id: string;
  title: string;
  icon: React.ReactNode;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="card scroll-mt-24 p-5" aria-labelledby={`${id}-title`}>
      <CardHeader title={<span id={`${id}-title`}>{title}</span>} subtitle={subtitle} icon={icon} />
      {children}
    </section>
  );
}

/** A number input that saves on blur, so typing never fights validation. */
function NumberSetting({
  id,
  label,
  value,
  onSave,
  placeholder,
  hint,
}: {
  id: string;
  label: string;
  value: number | undefined;
  onSave: (v: number | undefined) => void;
  placeholder?: string;
  hint?: string;
}) {
  const [draft, setDraft] = React.useState(value === undefined ? "" : String(value));
  const [syncedFor, setSyncedFor] = React.useState(value);
  if (syncedFor !== value) {
    setSyncedFor(value);
    setDraft(value === undefined ? "" : String(value));
  }
  return (
    <Field label={label} htmlFor={id} hint={hint}>
      <Input
        id={id}
        inputMode="decimal"
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          const n = Number(draft);
          onSave(draft.trim() === "" || !Number.isFinite(n) ? undefined : n);
        }}
      />
    </Field>
  );
}

export function SettingsView() {
  const s = useSettings();
  const [ai, setAi] = React.useState<boolean | null>(null);
  const demo = isDemoMode();
  React.useEffect(() => {
    void aiAvailable().then(setAi);
  }, []);

  const save = (patch: Partial<Settings>) => void repos.settings.update(patch);
  const units = s.units;
  const age = s.birthYear ? new Date().getFullYear() - s.birthYear : undefined;
  const plateSet = PLATE_SETS[units];
  const hasPlate = (p: number) => s.platesKg.some((k) => Math.abs(k - toKg(p, units)) < 0.01);
  const togglePlate = (p: number) => {
    const kg = Number(toKg(p, units).toFixed(3));
    const next = hasPlate(p)
      ? s.platesKg.filter((k) => Math.abs(k - kg) >= 0.01)
      : [...s.platesKg, kg];
    save({ platesKg: next.sort((a, b) => b - a) });
  };

  if (!s.loaded) return null;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" subtitle="Everything is saved on this device as you go." />
      <div className="space-y-5">
        <Section
          id="profile"
          title="Profile"
          icon={<User />}
          subtitle="Used for suggestions, calories and heart-rate zones"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Name" htmlFor="set-name">
              <Input
                id="set-name"
                defaultValue={s.name}
                maxLength={60}
                onBlur={(e) => save({ name: e.target.value.trim() })}
                autoComplete="given-name"
              />
            </Field>
            <Field label="Goal" htmlFor="set-goal">
              <NativeSelect
                id="set-goal"
                value={s.goal}
                onChange={(e) => save({ goal: e.target.value as Settings["goal"] })}
              >
                {GOALS.map((g) => (
                  <option key={g} value={g}>
                    {GOAL_LABELS[g]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Experience" htmlFor="set-exp">
              <NativeSelect
                id="set-exp"
                value={s.experience}
                onChange={(e) => save({ experience: e.target.value as Settings["experience"] })}
              >
                <option value="beginner">New to lifting</option>
                <option value="intermediate">1–3 years</option>
                <option value="advanced">3+ years</option>
              </NativeSelect>
            </Field>
            <Field label="Training days per week" htmlFor="set-days">
              <NativeSelect
                id="set-days"
                value={s.trainingDaysPerWeek}
                onChange={(e) => save({ trainingDaysPerWeek: Number(e.target.value) })}
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <NumberSetting
              id="set-bw"
              label={`Body weight (${units})`}
              placeholder="Optional"
              value={s.weightKg ? displayWeight(s.weightKg, units) : undefined}
              onSave={(v) =>
                save({
                  weightKg: v && v > 0 ? Math.min(300, Math.max(30, toKg(v, units))) : undefined,
                })
              }
            />
            <NumberSetting
              id="set-height"
              label="Height (cm)"
              placeholder="Optional"
              value={s.heightCm}
              onSave={(v) => save({ heightCm: v && v >= 100 && v <= 250 ? v : undefined })}
            />
            <NumberSetting
              id="set-birth"
              label="Year of birth"
              placeholder="Optional"
              value={s.birthYear}
              onSave={(v) =>
                save({ birthYear: v && v >= 1900 && v <= 2030 ? Math.round(v) : undefined })
              }
            />
            <Field label="Sex" htmlFor="set-sex">
              <NativeSelect
                id="set-sex"
                value={s.sex}
                onChange={(e) => save({ sex: e.target.value as Settings["sex"] })}
              >
                <option value="unspecified">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
              </NativeSelect>
            </Field>
          </div>
          <Link
            href="/profile"
            className="text-fg-2 hover:text-fg mt-4 inline-flex min-h-10 items-center text-sm underline underline-offset-4"
          >
            Badges and level
          </Link>
        </Section>

        <Section id="units" title="Units" icon={<Ruler />}>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-fg mb-2 text-sm font-medium">Weight</p>
              <Segmented
                label="Weight unit"
                className="w-full"
                value={s.units}
                onChange={(u) => save({ units: u })}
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
                value={s.distanceUnit}
                onChange={(u) => save({ distanceUnit: u })}
                options={[
                  { value: "km", label: "km" },
                  { value: "mi", label: "mi" },
                ]}
              />
            </div>
            <div>
              <p className="text-fg mb-2 text-sm font-medium">Week starts</p>
              <Segmented
                label="First day of the week"
                className="w-full"
                value={String(s.weekStartsOn) as "0" | "1"}
                onChange={(v) => save({ weekStartsOn: v === "0" ? 0 : 1 })}
                options={[
                  { value: "1", label: "Mon" },
                  { value: "0", label: "Sun" },
                ]}
              />
            </div>
          </div>
        </Section>

        <Section
          id="training"
          title="Training"
          icon={<Timer />}
          subtitle="Bar, plates, rest and heart rate"
        >
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-fg font-medium">Barbell weight</p>
              <Stepper
                label="Barbell weight"
                size="md"
                value={displayWeight(s.barWeightKg, units)}
                step={units === "kg" ? 2.5 : 5}
                min={0}
                max={units === "kg" ? 50 : 110}
                unit={units}
                onChange={(v) => save({ barWeightKg: toKg(v, units) })}
              />
            </div>
            <div>
              <p id="plates-label" className="text-fg mb-2 font-medium">
                Plates you have
              </p>
              <div role="group" aria-labelledby="plates-label" className="flex flex-wrap gap-2">
                {plateSet.map((p) => (
                  <Chip key={p} active={hasPlate(p)} onClick={() => togglePlate(p)}>
                    {p} {units}
                  </Chip>
                ))}
              </div>
              <p className="text-fg-2 mt-1.5 text-xs">
                The plate calculator only uses the plates you tick.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-fg font-medium">Rest after big lifts</p>
                <p className="text-fg-2 text-sm">Squats, presses, pulls, hinges</p>
              </div>
              <Stepper
                label="Rest after compound lifts"
                size="md"
                value={s.restCompoundSec}
                step={15}
                min={15}
                max={600}
                decimals={0}
                inputMode="numeric"
                format={(v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`}
                onChange={(v) => save({ restCompoundSec: v })}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-fg font-medium">Rest after isolation work</p>
                <p className="text-fg-2 text-sm">Curls, raises, extensions</p>
              </div>
              <Stepper
                label="Rest after isolation exercises"
                size="md"
                value={s.restIsolationSec}
                step={15}
                min={15}
                max={600}
                decimals={0}
                inputMode="numeric"
                format={(v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`}
                onChange={(v) => save({ restIsolationSec: v })}
              />
            </div>
            <SwitchRow
              id="set-autorest"
              label="Start rest timer automatically"
              description="When you complete a set"
              checked={s.autoStartRest}
              onCheckedChange={(v) => save({ autoStartRest: v })}
            />
            <SwitchRow
              id="set-restnote"
              label="Rest notifications"
              description="Alert when rest ends while the app is in the background"
              checked={s.restNotifications}
              onCheckedChange={async (v) => {
                if (v && "Notification" in window && Notification.permission === "default")
                  await Notification.requestPermission();
                save({ restNotifications: v });
              }}
            />
            <NumberSetting
              id="set-maxhr"
              label="Max heart rate (bpm)"
              value={s.maxHr}
              placeholder={age ? `Estimated ${estimatedMaxHr(age)}` : "e.g. 190"}
              hint={
                s.maxHr
                  ? "Used for your heart-rate zones."
                  : age
                    ? "Leave blank to use the estimate from your age."
                    : "Add your year of birth for an estimate, or enter a measured value."
              }
              onSave={(v) => save({ maxHr: v && v >= 100 && v <= 230 ? Math.round(v) : undefined })}
            />
          </div>
        </Section>

        <Section
          id="equipment"
          title="Equipment"
          icon={<Dumbbell />}
          subtitle="Suggestions and swaps only use what you have"
        >
          <Field label="Preset" htmlFor="set-preset">
            <NativeSelect
              id="set-preset"
              value={s.equipmentPreset}
              onChange={(e) => {
                const preset = e.target.value as EquipmentPreset;
                save(
                  preset === "custom"
                    ? { equipmentPreset: preset }
                    : {
                        equipmentPreset: preset,
                        equipment: [...EQUIPMENT_PRESETS[preset].equipment],
                      },
                );
              }}
            >
              {(Object.keys(EQUIPMENT_PRESETS) as Exclude<EquipmentPreset, "custom">[]).map((k) => (
                <option key={k} value={k}>
                  {EQUIPMENT_PRESETS[k].label}
                </option>
              ))}
              <option value="custom">Custom</option>
            </NativeSelect>
          </Field>
          <div role="group" aria-label="Available equipment" className="mt-4 flex flex-wrap gap-2">
            {EQUIPMENT.map((e) => {
              const on = s.equipment.includes(e);
              return (
                <Chip
                  key={e}
                  active={on}
                  onClick={() =>
                    save({
                      equipmentPreset: "custom",
                      equipment: on ? s.equipment.filter((x) => x !== e) : [...s.equipment, e],
                    })
                  }
                >
                  {EQUIPMENT_LABELS[e]}
                </Chip>
              );
            })}
          </div>
        </Section>

        <Section id="appearance" title="Appearance & feedback" icon={<Palette />}>
          <div className="space-y-5">
            <div>
              <p className="text-fg mb-2 font-medium">Theme</p>
              <Segmented
                label="Theme"
                className="w-full sm:w-auto"
                value={s.theme}
                onChange={(t) => save({ theme: t })}
                options={[
                  {
                    value: "dark",
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Moon className="size-4" aria-hidden />
                        Dark
                      </span>
                    ),
                  },
                  {
                    value: "light",
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Sun className="size-4" aria-hidden />
                        Light
                      </span>
                    ),
                  },
                  {
                    value: "system",
                    label: (
                      <span className="inline-flex items-center gap-1.5">
                        <Monitor className="size-4" aria-hidden />
                        System
                      </span>
                    ),
                  },
                ]}
              />
            </div>
            <div>
              <p id="accent-label" className="text-fg mb-2 font-medium">
                Accent
              </p>
              <div
                role="radiogroup"
                aria-labelledby="accent-label"
                className="flex flex-wrap gap-3"
              >
                {ACCENTS.map((a) => (
                  <button
                    key={a}
                    type="button"
                    role="radio"
                    aria-checked={s.accent === a}
                    onClick={() => save({ accent: a })}
                    data-testid={`accent-${a}`}
                    className={cn(
                      "flex min-h-11 items-center gap-2 rounded-full border px-3 pr-4 text-sm font-medium",
                      s.accent === a
                        ? "border-fg text-fg"
                        : "border-line-strong text-fg-2 hover:text-fg",
                    )}
                  >
                    <span
                      className="size-6 rounded-full ring-1 ring-black/20"
                      style={{ background: ACCENT_SWATCH[a].colour }}
                      aria-hidden
                    />
                    {ACCENT_SWATCH[a].label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="text-fg mb-2 font-medium">Reduce motion</p>
              <Segmented
                label="Reduce motion"
                className="w-full sm:w-auto"
                value={s.reducedMotion}
                onChange={(m) => save({ reducedMotion: m })}
                options={[
                  { value: "system", label: "Match device" },
                  { value: "on", label: "On" },
                  { value: "off", label: "Off" },
                ]}
              />
            </div>
            <SwitchRow
              id="set-haptics"
              label="Haptics"
              description="Vibration on set completion, PRs and timers (supported phones)"
              checked={s.haptics}
              onCheckedChange={(v) => save({ haptics: v })}
            />
            <SwitchRow
              id="set-sounds"
              label="Sounds"
              description="Beeps for timers and set completion"
              checked={s.sounds}
              onCheckedChange={(v) => save({ sounds: v })}
            />
          </div>
        </Section>

        <Section id="coach" title="Coach" icon={<Bot />}>
          <p className="text-fg-2 text-sm" data-testid="ai-status">
            {ai === null
              ? "Checking the coach…"
              : ai
                ? "The AI coach is on. It sees a summary of your training (no name, photos or email), never your raw history."
                : "The AI coach isn't set up on this server, so the built-in rule-based coach answers instead. See SETUP.md to add an API key."}
          </p>
          <div className="mt-2">
            <SwitchRow
              id="set-notes"
              label="Share workout notes with the coach"
              description="Off by default. Notes can hold personal details."
              checked={s.coachSendNotes}
              onCheckedChange={(v) => save({ coachSendNotes: v })}
            />
          </div>
        </Section>

        <Section id="data" title="Your data" icon={<Database />}>
          <DataSection />
        </Section>

        <Section id="sync" title="Sync" icon={<RefreshCw />}>
          <SyncSection />
        </Section>

        <Section
          id="demo"
          title="Demo mode"
          icon={<Wrench />}
          subtitle="12 weeks of sample training in a separate database"
        >
          <p className="text-fg-2 text-sm">
            Your own data is untouched while the demo is on. Turning it off returns you to it.
          </p>
          <Button
            variant={demo ? "primary" : "secondary"}
            className="mt-3"
            data-testid="demo-toggle"
            onClick={() =>
              window.location.assign(
                new URL(demo ? "/?demo=0" : "/?demo=1", window.location.origin).href,
              )
            }
          >
            {demo ? "Turn off demo mode" : "Try demo mode"}
          </Button>
        </Section>

        <Section id="about" title="About & privacy" icon={<Info />}>
          <div className="text-fg-2 space-y-2 text-sm">
            <p className="text-fg font-medium" data-testid="settings-disclaimer">
              {DISCLAIMER}
            </p>
            <p>
              Stop any exercise that causes pain, and see a qualified professional about injuries or
              health conditions.
            </p>
            <p>
              Forge is local-first: your training lives in this browser&apos;s storage. There are no
              trackers or analytics. The coach only receives a compact training summary when you ask
              it something, and only if the server has a key configured.
            </p>
            <p>
              Body map, icons and illustrations are original; exercise descriptions are written for
              Forge. Licences are listed in CREDITS.md.
            </p>
          </div>
        </Section>
      </div>
    </div>
  );
}
