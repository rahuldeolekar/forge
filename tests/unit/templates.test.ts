import { describe, expect, it } from "vitest";
import exercises from "@/data/exercises.json";
import { PROGRAM_TEMPLATES } from "@/data/templates";
import { buildProgramWeeks, currentProgramWeek, routinesForDay, applyDeload } from "@/lib/programs";
import type { Program, Routine } from "@/lib/schemas";

const ids = new Set(exercises.map((e) => e.id));

describe("program templates", () => {
  it("only reference real exercises", () => {
    for (const p of PROGRAM_TEMPLATES)
      for (const r of p.routines)
        for (const b of r.blocks)
          for (const it of b.items)
            expect(ids.has(it.exerciseId), `${r.key}: ${it.exerciseId}`).toBe(true);
  });
  it("schedule only references routines in the template", () => {
    for (const p of PROGRAM_TEMPLATES) {
      const keys = new Set(p.routines.map((r) => r.key));
      for (const k of Object.values(p.schedule)) expect(keys.has(k)).toBe(true);
    }
  });
  it("includes the required templates", () => {
    const keys = PROGRAM_TEMPLATES.map((p) => p.key);
    for (const k of ["starter", "ppl", "upper-lower", "full-body", "hyrox-12", "5k"])
      expect(keys).toContain(k);
  });
  it("deloads every 4th week", () => {
    const t = PROGRAM_TEMPLATES.find((p) => p.key === "hyrox-12")!;
    const weeks = buildProgramWeeks(t, Object.fromEntries(t.routines.map((r) => [r.key, r.key])));
    expect(weeks).toHaveLength(12);
    expect(weeks.filter((w) => w.deload).map((w) => w.index)).toEqual([3, 7, 11]);
    expect(weeks[0].focus).toMatch(/Base/);
    expect(weeks[11].focus).toMatch(/Taper/);
  });
});

describe("program scheduling", () => {
  const base = { createdAt: 0, updatedAt: 0, description: "", colour: "#fff", blocks: [] };
  const routines: Routine[] = [
    { ...base, id: "a", name: "A", scheduledDays: [0], programId: "p" },
    { ...base, id: "b", name: "B", scheduledDays: [2] },
  ];
  const start = new Date(2026, 0, 5).getTime(); // Monday
  const program: Program = {
    id: "p",
    createdAt: 0,
    updatedAt: 0,
    name: "P",
    description: "",
    active: true,
    startedAt: start,
    weeks: [
      { index: 0, deload: false, days: [{ day: 0, routineId: "a" }] },
      { index: 1, deload: true, days: [{ day: 0, routineId: "a" }] },
    ],
  };
  it("finds the current week", () => {
    expect(currentProgramWeek(program, start + 86_400_000).index).toBe(0);
    expect(currentProgramWeek(program, start + 8 * 86_400_000).week?.deload).toBe(true);
    expect(currentProgramWeek(program, start + 30 * 86_400_000).finished).toBe(true);
    expect(currentProgramWeek(program, start - 86_400_000).index).toBe(0);
  });
  it("returns today's routines", () => {
    expect(routinesForDay(routines, [program], 0, start).map((r) => r.id)).toEqual(["a"]);
    expect(routinesForDay(routines, [program], 2, start).map((r) => r.id)).toEqual(["b"]);
    expect(routinesForDay(routines, [], 1, start)).toEqual([]);
  });
  it("deload removes a set and 10%", () => {
    const d = applyDeload({
      id: "x",
      exerciseId: "e",
      sets: 4,
      repMin: 5,
      repMax: 5,
      restSec: 60,
      targetWeightKg: 100,
    });
    expect(d.sets).toBe(3);
    expect(d.targetWeightKg).toBe(90);
    expect(
      applyDeload({ id: "x", exerciseId: "e", sets: 1, repMin: 5, repMax: 5, restSec: 60 }).sets,
    ).toBe(1);
  });
});
