import { describe, expect, it } from "vitest";
import {
  breakdown,
  buildSegments,
  compareSplits,
  hyroxSuggestions,
  resolveDivision,
  segmentsFor,
  splitsFromMarks,
  weakestStation,
} from "@/lib/hyrox";

describe("hyrox", () => {
  it("has 16 race segments plus Roxzone transitions", () => {
    const all = buildSegments();
    expect(all.filter((s) => s.kind !== "roxzone")).toHaveLength(16);
    expect(segmentsFor(false)).toHaveLength(16);
    expect(segmentsFor(true).length).toBe(all.length);
  });

  it("turns taps into splits and a breakdown", () => {
    const segs = segmentsFor(false);
    const start = 1_000_000;
    const marks = segs.map((_, i) => start + (i + 1) * 240_000);
    const splits = splitsFromMarks(segs, start, marks);
    expect(splits.every((s) => s.ms === 240_000)).toBe(true);
    const b = breakdown(splits);
    expect(b.runMs).toBe(8 * 240_000);
    expect(b.stationMs).toBe(8 * 240_000);
    expect(b.roxzoneMs).toBe(0);
  });

  it("finds the weakest station relative to typical times and compares runs", () => {
    const segs = segmentsFor(false);
    const splits = segs.map((s) => ({
      key: s.key,
      label: s.label,
      kind: s.kind,
      ms: s.key === "station-sled-pull" ? 600_000 : 240_000,
    }));
    expect(weakestStation(splits)?.key).toBe("station-sled-pull");
    const prev = splits.map((s) => ({ ...s, ms: s.ms + 10_000 }));
    expect(compareSplits(splits, prev).every((d) => d === -10_000)).toBe(true);
    expect(hyroxSuggestions(splits)[0].title).toContain("Sled Pull");
  });

  it("flags a fading second half", () => {
    const segs = segmentsFor(false);
    let run = 0;
    const splits = segs.map((s) => ({
      key: s.key,
      label: s.label,
      kind: s.kind,
      ms: s.kind === "run" ? (++run > 4 ? 330_000 : 270_000) : 240_000,
    }));
    expect(hyroxSuggestions(splits).some((x) => x.title.includes("fade"))).toBe(true);
  });

  it("applies edited division weights", () => {
    expect(resolveDivision("open-men", { "open-men": { sledPushKg: 140 } }).sledPushKg).toBe(140);
    expect(resolveDivision("open-men").sledPushKg).toBe(152);
  });
});
