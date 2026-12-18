import { EQUIPMENT } from "@/lib/constants";
import type { Equipment, EquipmentPreset } from "@/lib/schemas";

export const EQUIPMENT_LABELS: Record<Equipment, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbells",
  kettlebell: "Kettlebells",
  cable: "Cable machine",
  machine: "Machines",
  "smith-machine": "Smith machine",
  bodyweight: "Bodyweight",
  band: "Bands",
  bench: "Bench",
  "pull-up-bar": "Pull-up bar",
  "dip-station": "Dip station",
  "ez-bar": "EZ bar",
  "trap-bar": "Trap bar",
  landmine: "Landmine",
  sled: "Sled",
  sandbag: "Sandbag",
  "wall-ball": "Wall ball",
  "medicine-ball": "Medicine ball",
  rower: "Rower",
  "ski-erg": "SkiErg",
  bike: "Bike",
  "assault-bike": "Assault bike",
  treadmill: "Treadmill",
  "stair-climber": "Stair climber",
  box: "Plyo box",
  "battle-ropes": "Battle ropes",
  "ab-wheel": "Ab wheel",
  "jump-rope": "Jump rope",
  plate: "Weight plates",
  pool: "Pool",
  "foam-roller": "Foam roller",
};

export const EQUIPMENT_PRESETS: Record<
  Exclude<EquipmentPreset, "custom">,
  { label: string; description: string; equipment: Equipment[] }
> = {
  "commercial-gym": {
    label: "Commercial gym",
    description: "Full gym: racks, machines, cables, cardio kit",
    equipment: [...EQUIPMENT],
  },
  "home-dumbbells": {
    label: "Home dumbbells",
    description: "Dumbbells, a bench, bands and a pull-up bar",
    equipment: [
      "dumbbell",
      "bodyweight",
      "band",
      "bench",
      "pull-up-bar",
      "jump-rope",
      "foam-roller",
      "plate",
    ],
  },
  "bodyweight-only": {
    label: "Bodyweight only",
    description: "No kit — just you (and maybe a bar to hang from)",
    equipment: ["bodyweight", "pull-up-bar"],
  },
};

/** Items that can stand in for one another when checking availability. */
const EQUIVALENTS: Partial<Record<Equipment, Equipment[]>> = {
  kettlebell: ["dumbbell"],
  "ez-bar": ["barbell"],
  "wall-ball": ["medicine-ball"],
  "medicine-ball": ["wall-ball"],
  plate: ["dumbbell"],
  box: ["bench"],
};

/** An exercise is available when every piece of its equipment (or an equivalent) is available. */
export function isAvailable(required: Equipment[], available: Equipment[]): boolean {
  const have = new Set<Equipment>(available);
  have.add("bodyweight");
  return required.every((e) => have.has(e) || (EQUIVALENTS[e] ?? []).some((alt) => have.has(alt)));
}
