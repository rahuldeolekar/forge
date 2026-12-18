import { describe, expect, it } from "vitest";
import { parseImport, toCsv } from "@/lib/data-io";

const bundle = (extra: Record<string, unknown> = {}) =>
  JSON.stringify({ app: "forge", version: 1, exportedAt: 1, data: { sessions: [], ...extra } });

describe("data import/export", () => {
  it("accepts a minimal valid export and counts records", () => {
    const r = parseImport(bundle());
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.preview.counts.sessions).toBe(0);
  });

  it("rejects non-JSON, foreign files and newer versions with clear messages", () => {
    expect(parseImport("not json")).toMatchObject({
      ok: false,
      error: expect.stringContaining("valid JSON"),
    });
    expect(parseImport(JSON.stringify({ app: "other" }))).toMatchObject({
      ok: false,
      error: expect.stringContaining("Forge export"),
    });
    expect(
      parseImport(JSON.stringify({ app: "forge", version: 99, exportedAt: 1, data: {} })),
    ).toMatchObject({ ok: false, error: expect.stringContaining("newer version") });
  });

  it("rejects malformed records instead of importing them", () => {
    const r = parseImport(bundle({ sessions: [{ id: "x", name: 5 }] }));
    expect(r.ok).toBe(false);
  });

  it("escapes CSV cells", () => {
    expect(toCsv(["a", "b"], [["x,y", 'say "hi"']])).toBe('a,b\r\n"x,y","say ""hi"""\r\n');
  });
});
