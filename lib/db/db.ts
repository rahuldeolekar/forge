import Dexie, { type Table } from "dexie";
import type {
  Achievement,
  BodyMetric,
  ChatMessage,
  ChatThread,
  Exercise,
  FavouriteList,
  HyroxSimulation,
  PersonalRecord,
  Program,
  Routine,
  Session,
  SetLog,
  Settings,
} from "@/lib/schemas";

export interface KV {
  key: string;
  value: unknown;
  updatedAt: number;
}
export interface PhotoBlob {
  id: string;
  blob: Blob;
  createdAt: number;
}

export const REAL_DB_NAME = "forge";
export const DEMO_DB_NAME = "forge-demo";
export const DEMO_FLAG_KEY = "forge:demo";

/** Tables that hold user data and take part in export/import and sync. */
export const SYNC_TABLES = [
  "exercises",
  "favouriteLists",
  "routines",
  "programs",
  "sessions",
  "setLogs",
  "bodyMetrics",
  "hyroxSims",
  "achievements",
  "chatThreads",
  "chatMessages",
] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

export class ForgeDB extends Dexie {
  exercises!: Table<Exercise, string>;
  favouriteLists!: Table<FavouriteList, string>;
  routines!: Table<Routine, string>;
  programs!: Table<Program, string>;
  sessions!: Table<Session, string>;
  setLogs!: Table<SetLog, string>;
  bodyMetrics!: Table<BodyMetric, string>;
  photos!: Table<PhotoBlob, string>;
  personalRecords!: Table<PersonalRecord, string>;
  hyroxSims!: Table<HyroxSimulation, string>;
  achievements!: Table<Achievement, string>;
  chatThreads!: Table<ChatThread, string>;
  chatMessages!: Table<ChatMessage, string>;
  settings!: Table<Settings, string>;
  kv!: Table<KV, string>;

  constructor(name: string) {
    super(name);
    // Version 1: initial schema. Add new versions below; never edit a shipped version.
    this.version(1).stores({
      exercises:
        "id, name, category, *primaryMuscles, *secondaryMuscles, *equipment, movementPattern, updatedAt",
      favouriteLists: "id, updatedAt",
      routines: "id, programId, updatedAt",
      programs: "id, updatedAt",
      sessions: "id, startedAt, status, routineId, kind, updatedAt",
      setLogs: "id, sessionId, exerciseId, completedAt, [exerciseId+completedAt], updatedAt",
      bodyMetrics: "id, date, updatedAt",
      photos: "id",
      personalRecords: "id, exerciseId, type, date, [exerciseId+type]",
      hyroxSims: "id, date, updatedAt",
      achievements: "id, &key, unlockedAt",
      chatThreads: "id, updatedAt",
      chatMessages: "id, threadId, createdAt",
      settings: "id",
      kv: "key",
    });
    // Version 2: every synced table needs an updatedAt index so sync can find what changed.
    this.version(2).stores({
      achievements: "id, &key, unlockedAt, updatedAt",
      chatMessages: "id, threadId, createdAt, updatedAt",
    });
  }
}

const instances = new Map<string, ForgeDB>();

export function isDemoMode(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(DEMO_FLAG_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * A localStorage hint that this database has finished onboarding. The root layout reads it in a
 * tiny inline script so a first visit goes straight to /onboarding before any JavaScript loads.
 * The database's own `settings.onboarded` stays the source of truth.
 */
export const onboardedKey = (demo: boolean = isDemoMode()) =>
  `forge:onboarded${demo ? ":demo" : ""}`;

export function setOnboardedHint(on: boolean, demo?: boolean): void {
  try {
    if (on) window.localStorage.setItem(onboardedKey(demo), "1");
    else window.localStorage.removeItem(onboardedKey(demo));
  } catch {
    // Storage blocked: the in-app redirect still works.
  }
}

export function openDb(name: string): ForgeDB {
  let db = instances.get(name);
  if (!db) {
    db = new ForgeDB(name);
    instances.set(name, db);
  }
  return db;
}

/** The active database: the demo database while demo mode is on, otherwise the real one. */
export function getDb(): ForgeDB {
  return openDb(isDemoMode() ? DEMO_DB_NAME : REAL_DB_NAME);
}
