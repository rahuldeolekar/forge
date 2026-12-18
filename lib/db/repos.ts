import type { Table } from "dexie";
import { getDb, type ForgeDB } from "./db";
import { DEFAULT_SETTINGS } from "./defaults";
import { uid } from "@/lib/id";
import { computeRecords, type PRSet } from "@/lib/calc/prs";
import type {
  Achievement,
  BaseRecord,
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

/* ------------------------------------------------------------------ */
/* Generic repository interface                                        */
/* ------------------------------------------------------------------ */

export type NewRecord<T extends BaseRecord> = Omit<
  T,
  "id" | "createdAt" | "updatedAt" | "deletedAt"
> & { id?: string };

export interface Repo<T extends BaseRecord> {
  /** All live (non-deleted) records. */
  all(): Promise<T[]>;
  get(id: string): Promise<T | undefined>;
  create(data: NewRecord<T>): Promise<T>;
  put(record: T): Promise<T>;
  bulkPut(records: T[]): Promise<void>;
  update(id: string, patch: Partial<T>): Promise<void>;
  /** Soft delete (sets deletedAt) so the deletion can sync and be undone. */
  remove(id: string): Promise<void>;
  restore(id: string): Promise<void>;
}

type TableGetter<T> = (db: ForgeDB) => Table<T, string>;

export function live<T extends BaseRecord>(records: T[]): T[] {
  return records.filter((r) => !r.deletedAt);
}

function createRepo<T extends BaseRecord>(
  table: TableGetter<T>,
  db: () => ForgeDB = getDb,
): Repo<T> {
  return {
    async all() {
      return live(await table(db()).toArray());
    },
    async get(id) {
      const r = await table(db()).get(id);
      return r && !r.deletedAt ? r : undefined;
    },
    async create(data) {
      const now = Date.now();
      const rec = { ...data, id: data.id ?? uid(), createdAt: now, updatedAt: now } as unknown as T;
      await table(db()).put(rec);
      return rec;
    },
    async put(record) {
      const rec = { ...record, updatedAt: Date.now() };
      await table(db()).put(rec);
      return rec;
    },
    async bulkPut(records) {
      await table(db()).bulkPut(records);
    },
    async update(id, patch) {
      await table(db()).update(id, { ...patch, updatedAt: Date.now() } as never);
    },
    async remove(id) {
      const now = Date.now();
      await table(db()).update(id, { deletedAt: now, updatedAt: now } as never);
    },
    async restore(id) {
      const t = table(db());
      const r = await t.get(id);
      if (r) await t.put({ ...r, deletedAt: undefined, updatedAt: Date.now() });
    },
  };
}

/* ------------------------------------------------------------------ */
/* Domain repositories                                                 */
/* ------------------------------------------------------------------ */

export interface ExerciseRepo extends Repo<Exercise> {
  custom(): Promise<Exercise[]>;
  byIds(ids: string[]): Promise<Exercise[]>;
}

export interface SessionRepo extends Repo<Session> {
  active(): Promise<Session | undefined>;
  completed(from?: number, to?: number): Promise<Session[]>;
}

export interface SetLogRepo extends Repo<SetLog> {
  forSession(sessionId: string): Promise<SetLog[]>;
  forExercise(exerciseId: string): Promise<SetLog[]>;
  inRange(from: number, to?: number): Promise<SetLog[]>;
  /** Hard-delete the logs of a session (used when discarding an unfinished workout). */
  purgeSession(sessionId: string): Promise<void>;
}

export interface RoutineRepo extends Repo<Routine> {
  forDay(day: number): Promise<Routine[]>;
}

export interface PRRepo {
  forExercise(exerciseId: string): Promise<PersonalRecord[]>;
  recent(limit: number): Promise<PersonalRecord[]>;
  /** Recompute cached records for an exercise from its full set history. */
  recompute(exerciseId: string): Promise<PersonalRecord[]>;
}

export interface SettingsRepo {
  get(): Promise<Settings>;
  update(patch: Partial<Settings>): Promise<Settings>;
}

export interface KVRepo {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  remove(key: string): Promise<void>;
}

export function createRepos(db: () => ForgeDB = getDb) {
  const exercises: ExerciseRepo = {
    ...createRepo<Exercise>((d) => d.exercises, db),
    async custom() {
      return live(
        await db()
          .exercises.filter((e) => e.isCustom)
          .toArray(),
      );
    },
    async byIds(ids) {
      return live((await db().exercises.bulkGet(ids)).filter((e): e is Exercise => !!e));
    },
  };

  const sessions: SessionRepo = {
    ...createRepo<Session>((d) => d.sessions, db),
    async active() {
      return live(await db().sessions.where("status").equals("active").toArray()).sort(
        (a, b) => b.startedAt - a.startedAt,
      )[0];
    },
    async completed(from = 0, to = Number.MAX_SAFE_INTEGER) {
      return live(
        await db().sessions.where("startedAt").between(from, to, true, true).toArray(),
      ).filter((s) => s.status === "completed");
    },
  };

  const setLogs: SetLogRepo = {
    ...createRepo<SetLog>((d) => d.setLogs, db),
    async forSession(sessionId) {
      return live(await db().setLogs.where("sessionId").equals(sessionId).toArray()).sort(
        (a, b) => a.order - b.order || a.setIndex - b.setIndex,
      );
    },
    async forExercise(exerciseId) {
      return live(
        await db()
          .setLogs.where("[exerciseId+completedAt]")
          .between([exerciseId, 0], [exerciseId, Number.MAX_SAFE_INTEGER])
          .toArray(),
      );
    },
    async inRange(from, to = Number.MAX_SAFE_INTEGER) {
      return live(await db().setLogs.where("completedAt").between(from, to, true, true).toArray());
    },
    async purgeSession(sessionId) {
      await db().setLogs.where("sessionId").equals(sessionId).delete();
    },
  };

  const routines: RoutineRepo = {
    ...createRepo<Routine>((d) => d.routines, db),
    async forDay(day) {
      return live(await db().routines.toArray()).filter((r) => r.scheduledDays.includes(day));
    },
  };

  const personalRecords: PRRepo = {
    async forExercise(exerciseId) {
      return db().personalRecords.where("exerciseId").equals(exerciseId).toArray();
    },
    async recent(limit) {
      return db().personalRecords.orderBy("date").reverse().limit(limit).toArray();
    },
    async recompute(exerciseId) {
      const sets = await setLogs.forExercise(exerciseId);
      const sessionIds = [...new Set(sets.map((s) => s.sessionId))];
      const sess = await db().sessions.bulkGet(sessionIds);
      const completed = new Set(
        sess.filter((s) => s && s.status !== "discarded" && !s.deletedAt).map((s) => s!.id),
      );
      const prSets: PRSet[] = sets
        .filter((s) => completed.has(s.sessionId))
        .map((s) => ({
          id: s.id,
          sessionId: s.sessionId,
          exerciseId: s.exerciseId,
          weight: s.weight,
          reps: s.reps,
          setType: s.setType,
          durationSec: s.durationSec,
          distanceM: s.distanceM,
          completedAt: s.completedAt,
        }));
      const recs = computeRecords(prSets);
      const now = Date.now();
      const rows: PersonalRecord[] = recs.map((r) => ({
        id: `${exerciseId}:${r.type}`,
        createdAt: now,
        updatedAt: now,
        exerciseId,
        type: r.type,
        value: r.value,
        weightKg: r.weightKg,
        reps: r.reps,
        setLogId: r.setId,
        sessionId: r.sessionId,
        date: r.date,
      }));
      await db().transaction("rw", db().personalRecords, async () => {
        await db().personalRecords.where("exerciseId").equals(exerciseId).delete();
        await db().personalRecords.bulkPut(rows);
      });
      return rows;
    },
  };

  const settings: SettingsRepo = {
    async get() {
      const s = await db().settings.get("settings");
      return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
    },
    async update(patch) {
      const cur = await settings.get();
      const next = { ...cur, ...patch, id: "settings" as const, updatedAt: Date.now() };
      await db().settings.put(next);
      return next;
    },
  };

  const kv: KVRepo = {
    async get<T>(key: string) {
      return (await db().kv.get(key))?.value as T | undefined;
    },
    async set<T>(key: string, value: T) {
      await db().kv.put({ key, value, updatedAt: Date.now() });
    },
    async remove(key) {
      await db().kv.delete(key);
    },
  };

  return {
    exercises,
    favouriteLists: createRepo<FavouriteList>((d) => d.favouriteLists, db),
    routines,
    programs: createRepo<Program>((d) => d.programs, db),
    sessions,
    setLogs,
    bodyMetrics: createRepo<BodyMetric>((d) => d.bodyMetrics, db),
    hyroxSims: createRepo<HyroxSimulation>((d) => d.hyroxSims, db),
    achievements: createRepo<Achievement>((d) => d.achievements, db),
    chatThreads: createRepo<ChatThread>((d) => d.chatThreads, db),
    chatMessages: createRepo<ChatMessage>((d) => d.chatMessages, db),
    personalRecords,
    settings,
    kv,
    /** Progress photos stay on this device only: never exported to the coach or synced. */
    photos: {
      async put(blob: Blob): Promise<string> {
        const id = uid();
        await db().photos.put({ id, blob, createdAt: Date.now() });
        return id;
      },
      async get(id: string): Promise<Blob | undefined> {
        return (await db().photos.get(id))?.blob;
      },
      async remove(id: string): Promise<void> {
        await db().photos.delete(id);
      },
    },
  };
}

export type Repos = ReturnType<typeof createRepos>;

/** Repositories bound to the active database (real or demo). */
export const repos: Repos = createRepos();
