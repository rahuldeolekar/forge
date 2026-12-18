import { describe, expect, it } from "vitest";
import { epley1RM, weightForReps } from "@/lib/calc/e1rm";
import {
  setVolume,
  totalVolume,
  volumeByExercise,
  volumeByMuscle,
  setsByMuscle,
  startOfWeek,
  weeklyVolume,
  isWorkingSet,
} from "@/lib/calc/volume";
import { detectSetPRs, computeRecords, type PRSet, prLabel } from "@/lib/calc/prs";
import {
  muscleLoad,
  rpeFactor,
  decay,
  loadBand,
  neglectedMuscles,
  lastTrainedByMuscle,
  heatColour,
} from "@/lib/calc/recovery";
import { estimateCalories, estimateSessionCalories } from "@/lib/calc/calories";
import { calculatePlates } from "@/lib/calc/plates";
import { suggestProgression } from "@/lib/calc/progression";
import { weeklyStreak, consistencyLevel, weeksMetCount, sessionsPerWeek } from "@/lib/calc/streaks";
import {
  pacePerUnit,
  speedKmh,
  formatPace,
  heartRateZones,
  zoneFor,
  estimatedMaxHr,
} from "@/lib/calc/cardio";
import {
  kgToLb,
  lbToKg,
  roundTo,
  displayWeight,
  toKg,
  formatWeight,
  kmToMi,
} from "@/lib/calc/units";
import {
  formatDuration,
  formatMs,
  formatMinutes,
  compactNumber,
  relativeDays,
  mondayIndex,
  isoDate,
  greeting,
} from "@/lib/calc/format";
import { estimateRoutineSeconds, setWorkSeconds } from "@/lib/calc/duration";

const H = 3_600_000;
const D = 24 * H;

describe("e1rm", () => {
  it("applies Epley", () => {
    expect(epley1RM(100, 5)).toBeCloseTo(116.667, 2);
    expect(epley1RM(60, 8)).toBeCloseTo(76, 5);
  });
  it("returns the weight for a single", () => expect(epley1RM(140, 1)).toBe(140));
  it("is null outside 1–12 reps or bad input", () => {
    expect(epley1RM(100, 13)).toBeNull();
    expect(epley1RM(100, 0)).toBeNull();
    expect(epley1RM(0, 5)).toBeNull();
    expect(epley1RM(NaN, 5)).toBeNull();
  });
  it("inverts", () => {
    expect(weightForReps(116.667, 5)).toBeCloseTo(100, 1);
    expect(weightForReps(100, 1)).toBe(100);
  });
});

describe("volume", () => {
  const ex = {
    bench: { primaryMuscles: ["mid-chest" as const], secondaryMuscles: ["triceps" as const] },
  };
  const sets = [
    { exerciseId: "bench", weight: 60, reps: 8, setType: "working", completedAt: 0 },
    { exerciseId: "bench", weight: 40, reps: 10, setType: "warmup", completedAt: 0 },
    { exerciseId: "bench", weight: 50, reps: 10, setType: "drop", completedAt: 0 },
    { exerciseId: "unknown", weight: 10, reps: 10, setType: "working", completedAt: 0 },
  ];
  it("excludes warm-ups", () => {
    expect(isWorkingSet("warmup")).toBe(false);
    expect(setVolume(sets[1])).toBe(0);
    expect(setVolume({ weight: -5, reps: 3, setType: "working" })).toBe(0);
    expect(totalVolume(sets)).toBe(480 + 500 + 100);
  });
  it("groups by exercise and muscle", () => {
    expect(volumeByExercise(sets).bench).toBe(980);
    const vm = volumeByMuscle(sets, ex);
    expect(vm["mid-chest"]).toBe(980);
    expect(vm.triceps).toBe(490);
    const sm = setsByMuscle(sets, ex);
    expect(sm["mid-chest"]).toBe(2);
    expect(sm.triceps).toBe(1);
  });
  it("buckets by week (Monday start)", () => {
    const wed = new Date(2026, 0, 7, 15).getTime(); // Wed 7 Jan 2026
    expect(new Date(startOfWeek(wed, 1)).getDate()).toBe(5);
    expect(new Date(startOfWeek(wed, 0)).getDate()).toBe(4);
    const wv = weeklyVolume([
      { exerciseId: "x", weight: 10, reps: 10, setType: "working", completedAt: wed },
    ]);
    expect(wv.get(startOfWeek(wed))).toBe(100);
  });
});

describe("PR detection", () => {
  const mk = (
    id: string,
    weight: number,
    reps: number,
    t: number,
    extra: Partial<PRSet> = {},
  ): PRSet => ({
    id,
    sessionId: `s${t}`,
    exerciseId: "bench",
    weight,
    reps,
    setType: "working",
    completedAt: t,
    ...extra,
  });
  const history = [mk("a", 60, 8, 1), mk("b", 62.5, 5, 2), mk("c", 60, 6, 3)];

  it("first ever set is not a PR", () => expect(detectSetPRs(mk("n", 100, 5, 9), [])).toEqual([]));
  it("warm-ups are never PRs", () =>
    expect(detectSetPRs(mk("n", 100, 5, 9, { setType: "warmup" }), history)).toEqual([]));
  it("detects heaviest and e1rm", () => {
    const prs = detectSetPRs(mk("n", 67.5, 5, 9), history);
    expect(prs).toContain("heaviest");
    expect(prs).toContain("e1rm");
  });
  it("detects reps at a given weight", () => {
    const prs = detectSetPRs(mk("n", 60, 9, 9), history);
    expect(prs).toContain("reps");
    expect(prs).toContain("e1rm");
    expect(prs).not.toContain("heaviest");
  });
  it("no PR for an equal set", () => expect(detectSetPRs(mk("n", 60, 8, 9), history)).toEqual([]));
  it("detects session volume PR", () =>
    expect(
      detectSetPRs(mk("n", 50, 5, 9), history, {
        sessionVolumeSoFar: 2000,
        bestPriorSessionVolume: 1500,
      }),
    ).toEqual(["volume"]));
  it("bodyweight reps PR", () => {
    const h = [mk("a", 0, 10, 1), mk("b", 0, 12, 2)];
    expect(detectSetPRs(mk("n", 0, 13, 9), h)).toEqual(["reps"]);
  });
  it("fastest pace PR for comparable distances only", () => {
    const h = [mk("a", 0, 0, 1, { distanceM: 5000, durationSec: 1500 })];
    expect(detectSetPRs(mk("n", 0, 0, 9, { distanceM: 5000, durationSec: 1450 }), h)).toEqual([
      "fastest",
    ]);
    expect(detectSetPRs(mk("n", 0, 0, 9, { distanceM: 1000, durationSec: 200 }), h)).toEqual([]);
  });
  it("timed hold PR", () => {
    const h = [mk("a", 0, 0, 1, { durationSec: 45 })];
    expect(detectSetPRs(mk("n", 0, 0, 9, { durationSec: 60 }), h)).toEqual(["reps"]);
  });
  it("computes records", () => {
    const recs = computeRecords([
      ...history,
      mk("w", 20, 10, 4, { setType: "warmup" }),
      mk("bw", 0, 15, 5),
      mk("run", 0, 0, 6, { distanceM: 1000, durationSec: 240 }),
    ]);
    const by = Object.fromEntries(recs.map((r) => [r.type, r]));
    expect(by.heaviest.value).toBe(62.5);
    expect(by.e1rm.value).toBeCloseTo(76, 1);
    expect(by.reps.value).toBe(15);
    expect(by.fastest.value).toBeCloseTo(0.24, 5);
    expect(by.volume.value).toBe(480);
  });
});

describe("recovery / training load", () => {
  const ex = {
    squat: { primaryMuscles: ["quads" as const], secondaryMuscles: ["glutes" as const] },
    curl: { primaryMuscles: ["biceps" as const], secondaryMuscles: [] },
  };
  const now = 1_000 * D;
  it("rpe factor is clamped", () => {
    expect(rpeFactor()).toBe(1);
    expect(rpeFactor(8)).toBe(1);
    expect(rpeFactor(10)).toBe(1.25);
    expect(rpeFactor(1)).toBe(0.4);
  });
  it("decays by half-life", () => {
    expect(decay(48, 48)).toBeCloseTo(0.5);
    expect(decay(-1, 48)).toBe(1);
  });
  it("loads muscles with primary/secondary weighting and decay", () => {
    const sets = Array.from({ length: 5 }, () => ({
      exerciseId: "squat",
      setType: "working",
      completedAt: now,
    }));
    const load = muscleLoad(sets, ex, now);
    expect(load.quads).toBe(50);
    expect(load.glutes).toBe(25);
    expect(load.biceps).toBe(0);
    const later = muscleLoad(sets, ex, now + 48 * H);
    expect(later.quads).toBe(25);
    const small = muscleLoad(
      [{ exerciseId: "curl", setType: "working", completedAt: now }],
      ex,
      now + 36 * H,
    );
    expect(small.biceps).toBe(5);
  });
  it("caps at 100 and ignores warm-ups/unknown", () => {
    const sets = Array.from({ length: 30 }, () => ({
      exerciseId: "squat",
      setType: "working",
      completedAt: now,
    }));
    sets.push(
      { exerciseId: "squat", setType: "warmup", completedAt: now },
      { exerciseId: "nope", setType: "working", completedAt: now },
    );
    expect(muscleLoad(sets, ex, now).quads).toBe(100);
  });
  it("bands, neglect, last trained, colours", () => {
    expect(loadBand(0)).toBe("fresh");
    expect(loadBand(20)).toBe("light");
    expect(loadBand(50)).toBe("moderate");
    expect(loadBand(90)).toBe("high");
    const lt = lastTrainedByMuscle(
      [
        { exerciseId: "squat", completedAt: now - D, setType: "working" },
        { exerciseId: "squat", completedAt: now - 2 * D, setType: "working" },
        { exerciseId: "x", completedAt: now, setType: "working" },
        { exerciseId: "curl", completedAt: now, setType: "warmup" },
      ],
      ex,
    );
    expect(lt.quads).toBe(now - D);
    expect(lt.biceps).toBeUndefined();
    const neg = neglectedMuscles(lt, now);
    expect(neg).toContain("biceps");
    expect(neg).not.toContain("quads");
    expect(heatColour(0)).toBe("rgb(42, 47, 56)");
    expect(heatColour(100)).toBe("rgb(255, 45, 85)");
    expect(heatColour(40)).toBe("rgb(255, 176, 32)");
    expect(heatColour(500)).toBe("rgb(255, 45, 85)");
  });
});

describe("calories", () => {
  it("MET × kg × hours", () => {
    expect(estimateCalories(6, 80, 3600)).toBe(480);
    expect(estimateCalories(0, 80, 3600)).toBe(0);
  });
  it("session weighted MET", () => {
    expect(
      estimateSessionCalories(
        [
          { met: 6, sets: 2 },
          { met: 3, sets: 2 },
        ],
        80,
        3600,
      ),
    ).toBe(360);
    expect(estimateSessionCalories([], 80, 3600)).toBe(0);
  });
});

describe("plate calculator", () => {
  it("loads greedily per side", () => {
    const r = calculatePlates(100, 20);
    expect(r.perSide).toEqual([25, 15]);
    expect(r.exact).toBe(true);
  });
  it("handles small jumps", () => expect(calculatePlates(62.5, 20).perSide).toEqual([20, 1.25]));
  it("reports remainder when not achievable", () => {
    const r = calculatePlates(61, 20);
    expect(r.exact).toBe(false);
    expect(r.achieved).toBe(60);
    expect(r.remainder).toBe(1);
  });
  it("bar only or less", () => {
    expect(calculatePlates(20, 20).exact).toBe(true);
    expect(calculatePlates(15, 20).perSide).toEqual([]);
  });
  it("respects limited pairs", () => {
    const r = calculatePlates(120, 20, [20, 20, 10], true);
    expect(r.perSide).toEqual([20, 20, 10]);
    const r2 = calculatePlates(140, 20, [20, 10], true);
    expect(r2.achieved).toBe(80);
  });
});

describe("progression", () => {
  const s = (weight: number, reps: number, setType = "working") => ({ weight, reps, setType });
  it("increases when all sets hit the top", () => {
    expect(suggestProgression([[s(60, 8), s(60, 8), s(60, 8)]], 6, 8, "upper")).toMatchObject({
      kind: "increase",
      weight: 62.5,
    });
    expect(suggestProgression([[s(100, 8)]], 6, 8, "lower")).toMatchObject({
      kind: "increase",
      weight: 105,
    });
  });
  it("holds after one short session", () =>
    expect(suggestProgression([[s(60, 5), s(60, 6)]], 6, 8, "upper")).toMatchObject({
      kind: "hold",
      weight: 60,
    }));
  it("deloads 10% after two short sessions", () =>
    expect(suggestProgression([[s(100, 4)], [s(100, 5)]], 6, 8, "lower")).toMatchObject({
      kind: "deload",
      weight: 90,
    }));
  it("repeats inside the range", () =>
    expect(suggestProgression([[s(60, 7), s(60, 6)]], 6, 8, "upper")).toMatchObject({
      kind: "repeat",
    }));
  it("ignores warm-ups and returns null with no data", () => {
    expect(suggestProgression([[s(20, 10, "warmup")]], 6, 8, "upper")).toBeNull();
    expect(suggestProgression([], 6, 8, "upper")).toBeNull();
  });
  it("custom increment", () =>
    expect(suggestProgression([[s(20, 12)]], 8, 12, "upper", 2)).toMatchObject({ weight: 22 }));
});

describe("weekly streaks + level", () => {
  const now = new Date(2026, 5, 17, 12).getTime(); // Wed 17 June 2026
  const weekAgo = (n: number, dayOffset = 0) => now - n * 7 * D + dayOffset * D;
  it("counts consecutive met weeks and does not break on an unfinished week", () => {
    const times = [weekAgo(1), weekAgo(1, -1), weekAgo(2), weekAgo(2, -1), weekAgo(3)];
    const r = weeklyStreak(times, 2, now);
    expect(r.current).toBe(2);
    expect(r.currentWeekMet).toBe(false);
    expect(r.thisWeek).toBe(0);
  });
  it("includes the current week once met", () => {
    const times = [now, now - H, weekAgo(1), weekAgo(1, -1)];
    expect(weeklyStreak(times, 2, now).current).toBe(2);
  });
  it("tracks best streak", () => {
    const times = [weekAgo(10), weekAgo(9), weekAgo(8), weekAgo(5)];
    const r = weeklyStreak(times, 1, now);
    expect(r.best).toBe(3);
    expect(r.current).toBe(0);
    expect(sessionsPerWeek(times).size).toBe(4);
    expect(weeksMetCount(times, 1)).toBe(4);
  });
  it("levels on consistency", () => {
    expect(consistencyLevel(0)).toMatchObject({ level: 1, title: "Starter" });
    expect(consistencyLevel(1).level).toBe(2);
    expect(consistencyLevel(3).level).toBe(3);
    expect(consistencyLevel(4).progress).toBeCloseTo(1 / 3);
    expect(consistencyLevel(100).title).toBe("Forged");
  });
});

describe("cardio", () => {
  it("pace and speed", () => {
    expect(pacePerUnit(5000, 1500)).toBe(300);
    expect(pacePerUnit(0, 10)).toBeNull();
    expect(pacePerUnit(1609.344, 480, "mi")).toBeCloseTo(480);
    expect(speedKmh(10000, 3600)).toBe(10);
    expect(speedKmh(0, 1)).toBeNull();
    expect(formatPace(300)).toBe("5:00 /km");
    expect(formatPace(359.6)).toBe("6:00 /km");
    expect(formatPace(null)).toBe("–");
  });
  it("hr zones", () => {
    const z = heartRateZones(200);
    expect(z[0]).toMatchObject({ zone: 1, min: 100, max: 120 });
    expect(z[4].max).toBe(200);
    expect(zoneFor(150, 200)?.zone).toBe(3);
    expect(zoneFor(90, 200)).toBeNull();
    expect(zoneFor(220, 200)?.zone).toBe(5);
    expect(zoneFor(0, 200)).toBeNull();
    expect(estimatedMaxHr(30)).toBe(187);
  });
});

describe("units + formatting", () => {
  it("converts weight", () => {
    expect(kgToLb(100)).toBeCloseTo(220.462, 2);
    expect(lbToKg(225)).toBeCloseTo(102.06, 1);
    expect(roundTo(61.3, 2.5)).toBe(62.5);
    expect(roundTo(5, 0)).toBe(5);
    expect(displayWeight(100, "lb")).toBe(220.5);
    expect(displayWeight(62.5, "kg")).toBe(62.5);
    expect(toKg(220.462, "lb")).toBeCloseTo(100, 2);
    expect(toKg(50, "kg")).toBe(50);
    expect(formatWeight(62.5, "kg")).toBe("62.5 kg");
    expect(formatWeight(60, "kg")).toBe("60 kg");
    expect(formatWeight(100, "lb")).toBe("220.5 lb");
    expect(formatWeight(1.25, "kg")).toBe("1.25 kg");
    expect(kmToMi(1.609344)).toBeCloseTo(1);
  });
  it("formats time and numbers", () => {
    expect(formatDuration(65)).toBe("1:05");
    expect(formatDuration(3725)).toBe("1:02:05");
    expect(formatDuration(5, { forceHours: true })).toBe("0:00:05");
    expect(formatMs(90_000)).toBe("1:30");
    expect(formatMinutes(55 * 60)).toBe("55 min");
    expect(formatMinutes(120 * 60)).toBe("2 h");
    expect(formatMinutes(95 * 60)).toBe("1 h 35 min");
    expect(compactNumber(950)).toBe("950");
    expect(compactNumber(1500)).toBe("1.5k");
    expect(compactNumber(12500)).toBe("13k");
    expect(compactNumber(2_000_000)).toBe("2M");
  });
  it("relative days, dates, greeting", () => {
    const now = new Date(2026, 5, 17, 12).getTime();
    expect(relativeDays(now, now)).toBe("today");
    expect(relativeDays(now - D, now)).toBe("yesterday");
    expect(relativeDays(now - 3 * D, now)).toBe("3 days ago");
    expect(relativeDays(now - 10 * D, now)).toBe("last week");
    expect(relativeDays(now - 21 * D, now)).toBe("3 weeks ago");
    expect(relativeDays(now - 90 * D, now)).toBe("3 months ago");
    expect(mondayIndex(now)).toBe(2);
    expect(isoDate(now)).toBe("2026-06-17");
    expect(greeting(3)).toBe("Late one");
    expect(greeting(9)).toBe("Good morning");
    expect(greeting(14)).toBe("Good afternoon");
    expect(greeting(20)).toBe("Good evening");
  });
});

describe("routine duration", () => {
  it("estimates straight sets", () => {
    expect(setWorkSeconds({ sets: 3, restSec: 90, repMax: 10 })).toBe(45);
    expect(setWorkSeconds({ sets: 3, restSec: 90, durationSec: 30, perSide: true })).toBe(60);
    // 120 base + 3×45 + 2×90 + 60
    expect(
      estimateRoutineSeconds([{ type: "single", items: [{ sets: 3, restSec: 90, repMax: 10 }] }]),
    ).toBe(495);
  });
  it("estimates supersets with one rest per round", () => {
    const s = estimateRoutineSeconds([
      {
        type: "superset",
        items: [
          { sets: 3, restSec: 60, repMax: 10 },
          { sets: 3, restSec: 90, repMax: 10 },
        ],
      },
    ]);
    // 120 + 3×(45+45+10) + 2×90 + 60
    expect(s).toBe(660);
    expect(estimateRoutineSeconds([{ type: "single", items: [] }])).toBe(120);
  });
});

describe("PR labels", () => {
  it("calls a timed hold's record its longest time, not most reps", () => {
    expect(prLabel("reps", { reps: 0, durationSec: 69 })).toBe("Longest time");
    expect(prLabel("reps", { reps: 16 })).toBe("Most reps");
    expect(prLabel("heaviest", { reps: 5 })).toBe("Heaviest weight");
  });
});
