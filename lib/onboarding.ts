import { repos } from "@/lib/db/repos";
import { setOnboardedHint } from "@/lib/db/db";
import { ensureSeeded } from "@/lib/db/seed";
import { applyProgramTemplate } from "@/lib/programs";
import { EQUIPMENT_PRESETS } from "@/data/equipment";
import type { Goal, Settings } from "@/lib/schemas";

export const DISCLAIMER = "This app offers general fitness guidance, not medical advice.";

export const GOAL_LABELS: Record<Goal, string> = {
  muscle: "Build muscle",
  general: "Get stronger",
  "fat-loss": "Lose fat",
  endurance: "Endurance",
  hyrox: "Hyrox",
};

/** Which program template best matches each goal. "starter" is the owner's Appendix A plan. */
export const GOAL_TEMPLATE: Record<Goal, string> = {
  muscle: "ppl",
  "fat-loss": "full-body",
  endurance: "5k",
  hyrox: "hyrox-12",
  general: "starter",
};

export interface OnboardingAnswers {
  settings: Partial<Settings>;
  templateKey: string | null;
  /** Optional first-session weights (kg) keyed by exercise id. */
  baselines?: Record<string, number>;
}

/** Apply onboarding answers: settings, then the chosen program, then any baseline weights. */
export async function completeOnboarding(a: OnboardingAnswers): Promise<void> {
  // Onboarding can be answered before the app's boot finishes; make sure seeding can't overwrite it.
  await ensureSeeded();
  const patch: Partial<Settings> = { ...a.settings, onboarded: true };
  if (patch.equipmentPreset && patch.equipmentPreset !== "custom")
    patch.equipment = [...EQUIPMENT_PRESETS[patch.equipmentPreset].equipment];
  await repos.settings.update(patch);
  setOnboardedHint(true);
  if (!a.templateKey) return;
  const program = await applyProgramTemplate(a.templateKey);
  if (!a.baselines) return;
  const routines = (await repos.routines.all()).filter((r) => r.programId === program.id);
  for (const r of routines) {
    let changed = false;
    const blocks = r.blocks.map((b) => ({
      ...b,
      items: b.items.map((it) => {
        const kg = a.baselines?.[it.exerciseId];
        if (kg && kg > 0) {
          changed = true;
          return { ...it, targetWeightKg: kg };
        }
        return it;
      }),
    }));
    if (changed) await repos.routines.update(r.id, { blocks });
  }
}

/** "Skip setup": sensible defaults, no program, straight into the app. */
export async function skipOnboarding(): Promise<void> {
  await ensureSeeded();
  await repos.settings.update({ onboarded: true });
  setOnboardedHint(true);
}
