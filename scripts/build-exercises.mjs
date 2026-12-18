// Builds data/exercises.json from the hand-authored modules in scripts/exercises/.
// Run with: npm run gen:exercises. Fails loudly on duplicate ids or broken substitute links.
import { writeFileSync } from "node:fs";
import chestShoulders from "./exercises/chest-shoulders.mjs";
import backArms from "./exercises/back-arms.mjs";
import legs from "./exercises/legs.mjs";
import conditioning from "./exercises/conditioning.mjs";
import coreMobility from "./exercises/core-mobility.mjs";

const all = [...chestShoulders, ...backArms, ...legs, ...conditioning, ...coreMobility];

const BREATHING = {
  compound:
    "Take a big breath and brace your midsection before each rep; breathe out as you pass the hardest part of the lift.",
  isolation:
    "Breathe out as you lift and in as you lower, keeping a steady rhythm throughout the set.",
  cardio:
    "Find a rhythm: nose breathing at easy efforts, mouth and nose together as intensity rises.",
  core: "Breathe out fully as you brace or curl; during holds take short, steady breaths — never hold your breath.",
  mobility: "Slow nasal breathing; let each exhale take you a little deeper into the position.",
  explosive: "Breathe out sharply on the explosive part and recover your breath on the reset.",
  carry:
    "Brace and take short, steady breaths behind a tight midsection; don't hold your breath for the whole carry.",
};

const SAFETY = {
  heavy:
    "Use collars, and safety pins or a spotter when training heavy or close to failure. Stop if you feel sharp or joint pain.",
  strength:
    "Use a load you can control through the full range. Stop the set if you feel sharp or joint pain.",
  cardio:
    "Build volume gradually (roughly 10% a week). Stop if you feel dizzy, chest pain or unusual breathlessness.",
  plyometric:
    "Land softly on a stable, non-slip surface. Limit volume and progress slowly, especially with knee, ankle or Achilles issues.",
  mobility:
    "Work to mild tension, never pain. Ease off at once if you feel tingling, numbness or sharp pain.",
  core: "Keep the lower back neutral and stop if you feel back pain rather than muscular effort.",
  hiit: "Scale the intensity to your fitness and keep form crisp when tired. Stop if you feel dizzy or unwell.",
  hyrox:
    "Pace the station to your fitness and keep form tidy under fatigue. Stop if you feel dizzy, chest pain or sharp pain.",
};

function breathing(e) {
  if (e.br) return e.br;
  if (e.c === "mobility") return BREATHING.mobility;
  if (e.c === "cardio") return BREATHING.cardio;
  if (e.c === "plyometric" || (e.c === "hiit" && e.t !== "time")) return BREATHING.explosive;
  if (e.pat === "carry" && e.c !== "core") return BREATHING.carry;
  if (e.c === "core") return BREATHING.core;
  if (e.pat === "gait") return BREATHING.cardio;
  return e.m === "c" ? BREATHING.compound : BREATHING.isolation;
}

function safety(e) {
  if (e.safe) return e.safe;
  if (e.heavy) return SAFETY.heavy;
  return SAFETY[e.c] ?? SAFETY.strength;
}

const ids = new Set();
const errors = [];
for (const e of all) {
  if (ids.has(e.id)) errors.push(`duplicate id ${e.id}`);
  ids.add(e.id);
}
const out = all.map((e) => {
  for (const s of e.sub) if (!ids.has(s)) errors.push(`${e.id}: unknown substitute ${s}`);
  if (e.sub.includes(e.id)) errors.push(`${e.id}: substitutes itself`);
  return {
    id: e.id,
    name: e.n,
    aliases: e.al,
    category: e.c,
    equipment: e.eq,
    primaryMuscles: e.p,
    secondaryMuscles: e.s.filter((m) => !e.p.includes(m)),
    movementPattern: e.pat,
    mechanic: e.m === "c" ? "compound" : "isolation",
    difficulty: e.d,
    trackingType: e.t,
    formCues: e.cues,
    commonMistakes: e.mis,
    setup: e.setup,
    breathing: breathing(e),
    safetyNotes: safety(e),
    substitutes: e.sub,
    metValue: e.met,
    isCustom: false,
    ...(e.perSide ? { perSide: true } : {}),
    ...(e.hyrox ? { hyroxStation: true } : {}),
  };
});

if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}
writeFileSync(
  new URL("../data/exercises.json", import.meta.url),
  JSON.stringify(out, null, 1) + "\n",
);
const byCat = out.reduce((m, e) => ((m[e.category] = (m[e.category] ?? 0) + 1), m), {});
console.log(`Wrote ${out.length} exercises`, byCat);
