/**
 * Optional cloud sync behind a small provider interface. The app is local-first:
 * IndexedDB is always the source the UI reads from, and sync only copies records
 * to and from a remote store. With no provider configured nothing leaves the device.
 */
import type { z } from "zod";
import { getDb, SYNC_TABLES, type SyncTable } from "@/lib/db/db";
import { repos } from "@/lib/db/repos";
import {
  achievementSchema,
  bodyMetricSchema,
  chatMessageSchema,
  chatThreadSchema,
  exerciseSchema,
  favouriteListSchema,
  hyroxSimulationSchema,
  programSchema,
  routineSchema,
  sessionSchema,
  setLogSchema,
  settingsSchema,
} from "@/lib/schemas";

export type RemoteTable = SyncTable | "settings";

export interface RemoteRow {
  table_name: RemoteTable;
  id: string;
  data: unknown;
  updated_at: number;
  deleted_at: number | null;
}

export interface SyncUser {
  id: string;
  email?: string;
}

/** What a remote backend must provide. Supabase is the bundled implementation. */
export interface SyncProvider {
  name: string;
  getUser(): Promise<SyncUser | null>;
  signIn(email: string): Promise<void>;
  signOut(): Promise<void>;
  push(rows: RemoteRow[]): Promise<void>;
  /** Rows changed at or after `since`, oldest first. */
  pull(since: number): Promise<RemoteRow[]>;
  onAuthChange(cb: (user: SyncUser | null) => void): () => void;
}

const SCHEMAS: Record<RemoteTable, z.ZodType> = {
  settings: settingsSchema,
  exercises: exerciseSchema,
  favouriteLists: favouriteListSchema,
  routines: routineSchema,
  programs: programSchema,
  sessions: sessionSchema,
  setLogs: setLogSchema,
  bodyMetrics: bodyMetricSchema,
  hyroxSims: hyroxSimulationSchema,
  achievements: achievementSchema,
  chatThreads: chatThreadSchema,
  chatMessages: chatMessageSchema,
};

const PUSHED_KEY = "sync:lastPushedAt";
const PULLED_KEY = "sync:lastPulledAt";
/** Re-read a few minutes of history on each pull to tolerate small clock differences between devices. */
const OVERLAP_MS = 5 * 60_000;

export function syncConfigured(): boolean {
  return !!(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

let providerPromise: Promise<SyncProvider | null> | null = null;
/** The configured provider, loaded lazily so the Supabase client never ships to local-only users' first paint. */
export function getSyncProvider(): Promise<SyncProvider | null> {
  if (!syncConfigured()) return Promise.resolve(null);
  providerPromise ??= import("./supabase").then((m) => m.createSupabaseProvider());
  return providerPromise;
}

/** Records the user created or changed since the last push. Seeded exercises (updatedAt 0) never sync. */
export async function collectChanges(since: number): Promise<RemoteRow[]> {
  const db = getDb();
  const rows: RemoteRow[] = [];
  for (const t of SYNC_TABLES) {
    const changed = await db.table(t).where("updatedAt").above(Math.max(0, since)).toArray();
    for (const r of changed as { id: string; updatedAt: number; deletedAt?: number }[]) {
      rows.push({
        table_name: t,
        id: r.id,
        data: r,
        updated_at: r.updatedAt,
        deleted_at: r.deletedAt ?? null,
      });
    }
  }
  const settings = await repos.settings.get();
  if (settings.updatedAt > since)
    rows.push({
      table_name: "settings",
      id: "settings",
      data: settings,
      updated_at: settings.updatedAt,
      deleted_at: null,
    });
  return rows;
}

/** Last-write-wins merge of remote rows into IndexedDB. Invalid rows are skipped, never trusted. */
export async function mergeRemote(
  rows: RemoteRow[],
): Promise<{ applied: number; skipped: number }> {
  const db = getDb();
  let applied = 0;
  let skipped = 0;
  const touchedExercises = new Set<string>();
  for (const row of rows) {
    const schema = SCHEMAS[row.table_name];
    const parsed = schema?.safeParse(row.data);
    if (!parsed?.success) {
      skipped++;
      continue;
    }
    const data = parsed.data as { id: string; updatedAt: number; exerciseId?: string };
    const table = db.table(row.table_name);
    const local = (await table.get(row.id)) as { updatedAt?: number } | undefined;
    if (local && (local.updatedAt ?? 0) >= data.updatedAt) continue;
    await table.put(data);
    applied++;
    if (row.table_name === "setLogs" && data.exerciseId) touchedExercises.add(data.exerciseId);
  }
  for (const id of touchedExercises) await repos.personalRecords.recompute(id);
  return { applied, skipped };
}

export interface SyncResult {
  pushed: number;
  pulled: number;
  skipped: number;
  at: number;
}

/** Push local changes, then pull remote ones. Safe to call repeatedly. */
export async function syncNow(provider: SyncProvider): Promise<SyncResult> {
  const startedAt = Date.now();
  const lastPushed = (await repos.kv.get<number>(PUSHED_KEY)) ?? 0;
  const lastPulled = (await repos.kv.get<number>(PULLED_KEY)) ?? 0;

  const outgoing = await collectChanges(lastPushed);
  for (let i = 0; i < outgoing.length; i += 500) await provider.push(outgoing.slice(i, i + 500));
  await repos.kv.set(PUSHED_KEY, startedAt);

  const incoming = await provider.pull(Math.max(0, lastPulled - OVERLAP_MS));
  const { applied, skipped } = await mergeRemote(incoming);
  const newest = incoming.reduce((m, r) => Math.max(m, r.updated_at), lastPulled);
  await repos.kv.set(PULLED_KEY, newest);
  await repos.kv.set("sync:lastSyncAt", startedAt);
  return { pushed: outgoing.length, pulled: applied, skipped, at: startedAt };
}

export async function lastSyncAt(): Promise<number | undefined> {
  return repos.kv.get<number>("sync:lastSyncAt");
}
