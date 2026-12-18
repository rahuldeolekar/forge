import { beforeEach, describe, expect, it } from "vitest";
import { getDb } from "@/lib/db/db";
import { ensureSeeded, resetSeedState } from "@/lib/db/seed";
import { repos } from "@/lib/db/repos";
import {
  collectChanges,
  mergeRemote,
  syncNow,
  type RemoteRow,
  type SyncProvider,
} from "@/lib/sync";
import type { Routine } from "@/lib/schemas";

/** An in-memory stand-in for the Supabase table: one row per (table, id), newest write wins. */
function memoryProvider(
  store = new Map<string, RemoteRow>(),
): SyncProvider & { store: Map<string, RemoteRow> } {
  return {
    name: "memory",
    store,
    getUser: async () => ({ id: "u1" }),
    signIn: async () => {},
    signOut: async () => {},
    onAuthChange: () => () => {},
    push: async (rows) => {
      for (const r of rows) store.set(`${r.table_name}/${r.id}`, r);
    },
    pull: async (since) =>
      [...store.values()]
        .filter((r) => r.updated_at >= since)
        .sort((a, b) => a.updated_at - b.updated_at),
  };
}

const routine = (
  over: Partial<Routine> = {},
): Omit<Routine, "id" | "createdAt" | "updatedAt"> & { id: string } => ({
  id: "r1",
  name: "Push Day",
  description: "",
  colour: "volt",
  scheduledDays: [0],
  blocks: [],
  ...over,
});

beforeEach(async () => {
  await getDb().delete();
  await getDb().open();
  resetSeedState();
  await ensureSeeded();
});

describe("sync", () => {
  it("pushes the user's own changes but never the seeded exercise library", async () => {
    await repos.routines.create(routine());
    const rows = await collectChanges(0);
    const tables = rows.map((r) => r.table_name);
    expect(tables).toContain("routines");
    expect(tables).toContain("settings");
    expect(tables).not.toContain("exercises");
  });

  it("keeps whichever copy of a record was edited last", async () => {
    const local = await repos.routines.create(routine());
    const older: RemoteRow = {
      table_name: "routines",
      id: "r1",
      data: { ...local, name: "Older remote", updatedAt: local.updatedAt - 1000 },
      updated_at: local.updatedAt - 1000,
      deleted_at: null,
    };
    expect((await mergeRemote([older])).applied).toBe(0);
    expect((await repos.routines.get("r1"))?.name).toBe("Push Day");

    const newer = {
      ...older,
      data: { ...local, name: "Newer remote", updatedAt: local.updatedAt + 1000 },
      updated_at: local.updatedAt + 1000,
    };
    expect((await mergeRemote([newer])).applied).toBe(1);
    expect((await repos.routines.get("r1"))?.name).toBe("Newer remote");
  });

  it("skips rows that fail validation instead of trusting the server", async () => {
    const bad: RemoteRow = {
      table_name: "routines",
      id: "evil",
      data: { id: "evil", name: 42 },
      updated_at: Date.now(),
      deleted_at: null,
    };
    expect(await mergeRemote([bad])).toEqual({ applied: 0, skipped: 1 });
    expect(await repos.routines.get("evil")).toBeUndefined();
  });

  it("carries deletes and round-trips between two devices", async () => {
    const provider = memoryProvider();
    await repos.routines.create(routine());
    await syncNow(provider);
    expect(provider.store.has("routines/r1")).toBe(true);

    // Second device: a fresh database that pulls everything.
    await getDb().delete();
    await getDb().open();
    resetSeedState();
    await ensureSeeded();
    const second = await syncNow(provider);
    expect(second.pulled).toBeGreaterThan(0);
    expect((await repos.routines.get("r1"))?.name).toBe("Push Day");

    // Delete there, sync, and the tombstone reaches the server.
    await new Promise((r) => setTimeout(r, 5));
    await repos.routines.remove("r1");
    await syncNow(provider);
    expect(provider.store.get("routines/r1")?.deleted_at).toBeTypeOf("number");
  });
});
