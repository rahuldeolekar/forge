import { getDb, setOnboardedHint, SYNC_TABLES, type SyncTable } from "@/lib/db/db";
import { repos } from "@/lib/db/repos";
import { exportBundleSchema, type ExportBundle } from "@/lib/schemas";

export const EXPORT_VERSION = 1;

/** Everything the user created. Seeded exercises (createdAt 0) are left out: every install already has them. */
export async function buildExport(now = Date.now()): Promise<ExportBundle> {
  const db = getDb();
  const data: Record<string, unknown[]> = {};
  for (const t of SYNC_TABLES) {
    const rows = await db.table(t).toArray();
    data[t] =
      t === "exercises"
        ? rows.filter(
            (r: { createdAt?: number; isCustom?: boolean }) => r.isCustom || (r.createdAt ?? 0) > 0,
          )
        : rows;
  }
  const settings = await repos.settings.get();
  return {
    app: "forge",
    version: EXPORT_VERSION,
    exportedAt: now,
    data: { ...(data as unknown as ExportBundle["data"]), settings },
  };
}

export function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function dateStamp(t = Date.now()) {
  return new Date(t).toISOString().slice(0, 10);
}

function csvCell(v: unknown): string {
  if (v === undefined || v === null) return "";
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(header: string[], rows: unknown[][]): string {
  return [header, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** One row per logged set, in kg and metres, ready for a spreadsheet. */
export async function workoutsCsv(): Promise<string> {
  const [sessions, logs, exercises] = await Promise.all([
    repos.sessions.all(),
    repos.setLogs.all(),
    repos.exercises.all(),
  ]);
  const sMap = new Map(sessions.map((s) => [s.id, s]));
  const eMap = new Map(exercises.map((e) => [e.id, e.name]));
  const rows = logs
    .sort((a, b) => a.completedAt - b.completedAt)
    .map((l) => {
      const s = sMap.get(l.sessionId);
      return [
        new Date(l.completedAt).toISOString(),
        s?.name ?? "",
        s?.kind ?? "",
        eMap.get(l.exerciseId) ?? l.exerciseId,
        l.setIndex + 1,
        l.setType,
        l.weight || "",
        l.reps || "",
        l.rpe ?? "",
        l.durationSec ?? "",
        l.distanceM ?? "",
        l.heartRateAvg ?? "",
        l.prs.join(" "),
      ];
    });
  return toCsv(
    [
      "date",
      "session",
      "kind",
      "exercise",
      "set",
      "set_type",
      "weight_kg",
      "reps",
      "rpe",
      "duration_sec",
      "distance_m",
      "avg_hr",
      "prs",
    ],
    rows,
  );
}

export async function bodyCsv(): Promise<string> {
  const rows = (await repos.bodyMetrics.all())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((m) => [
      m.date,
      m.weightKg ?? "",
      m.bodyFatPct ?? "",
      ...MEASURE_KEYS.map((k) => m.measurements?.[k] ?? ""),
    ]);
  return toCsv(["date", "weight_kg", "body_fat_pct", ...MEASURE_KEYS.map((k) => `${k}_cm`)], rows);
}

const MEASURE_KEYS = ["chest", "waist", "hips", "arm", "thigh"] as const;

export interface ImportPreview {
  bundle: ExportBundle;
  counts: Partial<Record<SyncTable, number>>;
  hasSettings: boolean;
  exportedAt: number;
}

export type ImportParse = { ok: true; preview: ImportPreview } | { ok: false; error: string };

/** Parse and validate an export file without touching the database. */
export function parseImport(text: string): ImportParse {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "That file isn't valid JSON." };
  }
  const parsed = exportBundleSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue?.path?.length ? ` (at ${issue.path.join(".")})` : "";
    return {
      ok: false,
      error: `This doesn't look like a Forge export${where}: ${issue?.message ?? "unknown problem"}.`,
    };
  }
  if (parsed.data.version > EXPORT_VERSION)
    return {
      ok: false,
      error: "This export comes from a newer version of Forge. Update the app first.",
    };
  const counts: Partial<Record<SyncTable, number>> = {};
  for (const t of SYNC_TABLES) counts[t] = parsed.data.data[t].length;
  return {
    ok: true,
    preview: {
      bundle: parsed.data,
      counts,
      hasSettings: !!parsed.data.data.settings,
      exportedAt: parsed.data.exportedAt,
    },
  };
}

/**
 * Write an import. "merge" keeps whichever copy of a record was updated last;
 * "replace" wipes your data first. Personal records are rebuilt afterwards.
 */
export async function applyImport(
  bundle: ExportBundle,
  mode: "merge" | "replace",
): Promise<number> {
  const db = getDb();
  let written = 0;
  await db.transaction(
    "rw",
    [...SYNC_TABLES.map((t) => db.table(t)), db.settings, db.personalRecords],
    async () => {
      if (mode === "replace") {
        for (const t of SYNC_TABLES) {
          // Keep the seeded exercise library; remove only user-created rows.
          if (t === "exercises")
            await db
              .table(t)
              .filter(
                (r: { createdAt?: number; isCustom?: boolean }) =>
                  !!r.isCustom || (r.createdAt ?? 0) > 0,
              )
              .delete();
          else await db.table(t).clear();
        }
        await db.personalRecords.clear();
      }
      for (const t of SYNC_TABLES) {
        const incoming = bundle.data[t] as { id: string; updatedAt: number }[];
        if (!incoming.length) continue;
        const table = db.table(t);
        const existing = new Map(
          (await table.bulkGet(incoming.map((r) => r.id))).map((r, i) => [
            incoming[i].id,
            r as { updatedAt?: number } | undefined,
          ]),
        );
        const rows =
          mode === "replace"
            ? incoming
            : incoming.filter((r) => (existing.get(r.id)?.updatedAt ?? -1) <= r.updatedAt);
        await table.bulkPut(rows);
        written += rows.length;
      }
      if (bundle.data.settings) {
        const cur = await db.settings.get("settings");
        if (mode === "replace" || !cur || cur.updatedAt <= bundle.data.settings.updatedAt)
          await db.settings.put({ ...bundle.data.settings, onboarded: true });
      }
    },
  );
  const exerciseIds = new Set(bundle.data.setLogs.map((l) => l.exerciseId));
  for (const id of exerciseIds) await repos.personalRecords.recompute(id);
  return written;
}

/** Delete everything on this device (the active database) and start fresh. Progress photos included. */
export async function deleteAllData(): Promise<void> {
  const db = getDb();
  await db.delete();
  setOnboardedHint(false);
  localStorage.removeItem("forge:timer");
  localStorage.removeItem("forge:hyrox-race");
  localStorage.removeItem("forge:rest");
}
