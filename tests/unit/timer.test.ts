import { describe, expect, it } from "vitest";
import { buildPhases, DEFAULT_CONFIGS, positionAt, totalSeconds } from "@/lib/timer";

describe("interval timer", () => {
  it("builds Tabata as 8 work and 7 rest phases after the countdown", () => {
    const phases = buildPhases(DEFAULT_CONFIGS.tabata);
    expect(phases[0].kind).toBe("prep");
    expect(phases.filter((p) => p.kind === "work")).toHaveLength(8);
    expect(phases.filter((p) => p.kind === "rest")).toHaveLength(7);
    expect(totalSeconds(phases)).toBe(10 + 8 * 20 + 7 * 10);
  });

  it("builds EMOM minutes and skips a trailing rest on the last custom round", () => {
    expect(buildPhases(DEFAULT_CONFIGS.emom).filter((p) => p.kind === "work")).toHaveLength(12);
    const custom = buildPhases(DEFAULT_CONFIGS.custom);
    expect(custom[custom.length - 1].kind).toBe("work");
    expect(custom.filter((p) => p.kind === "rest")).toHaveLength(3);
  });

  it("derives the current phase from elapsed time", () => {
    const phases = buildPhases(DEFAULT_CONFIGS.tabata);
    const a = positionAt(phases, 5);
    expect(a.phase?.kind).toBe("prep");
    expect(a.remaining).toBe(5);
    const b = positionAt(phases, 10 + 20 + 3);
    expect(b.phase?.kind).toBe("rest");
    expect(b.phase?.round).toBe(1);
    expect(b.next?.kind).toBe("work");
    expect(positionAt(phases, 10_000).done).toBe(true);
  });

  it("counts up for For Time", () => {
    const phases = buildPhases(DEFAULT_CONFIGS.fortime);
    const p = positionAt(phases, 10 + 65);
    expect(p.phase?.countUp).toBe(true);
    expect(p.display).toBe(65);
  });
});
