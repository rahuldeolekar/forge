import { getDb, type ForgeDB } from "./db";
import { DEFAULT_SETTINGS } from "./defaults";
import type { Exercise } from "@/lib/schemas";

/** Bump when data/exercises.json changes so existing installs pick up new seed content. */
export const SEED_VERSION = 3;

let pending: Promise<void> | null = null;

/** Load the seed exercises into IndexedDB once per seed version (custom exercises are untouched). */
export function ensureSeeded(db: ForgeDB = getDb()): Promise<void> {
  if (!pending) {
    pending = (async () => {
      const v = await db.kv.get("seedVersion");
      if (v?.value !== SEED_VERSION) {
        const { default: seeds } = await import("@/data/exercises.json");
        // Seeds carry createdAt/updatedAt = 0 so sync and export ignore them.
        const rows = (seeds as unknown as Exercise[]).map((e) => ({
          ...e,
          createdAt: 0,
          updatedAt: 0,
        }));
        await db.transaction("rw", db.exercises, db.kv, async () => {
          await db.exercises.bulkPut(rows);
          await db.kv.put({ key: "seedVersion", value: SEED_VERSION, updatedAt: Date.now() });
        });
      }
      if (!(await db.settings.get("settings"))) {
        await db.settings.put({ ...DEFAULT_SETTINGS, updatedAt: Date.now() });
      }
    })().catch((err) => {
      pending = null;
      throw err;
    });
  }
  return pending;
}

export function resetSeedState() {
  pending = null;
}
