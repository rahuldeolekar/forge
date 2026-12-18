/**
 * The rule-based coach: works with no API key and no network. It reads the same
 * CoachContext the AI coach gets and answers common questions from it.
 */
import type { CoachContext } from "./context";
import type { CoachAction, Exercise, MuscleId } from "@/lib/schemas";
import { MUSCLES } from "@/data/muscles";
import { isAvailable } from "@/data/equipment";

export const SAFETY_LINE =
  "Forge offers general fitness guidance, not medical advice. If something hurts, stop and check in with a physio or doctor.";

export interface CoachTip {
  id: string;
  title: string;
  body: string;
  /** A question to hand to the coach for a deeper answer. */
  ask?: string;
  href?: string;
  hrefLabel?: string;
}

const list = (xs: string[], n = 3) => {
  const items = xs.slice(0, n).map((x) => x.toLowerCase());
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
};

function stalledLifts(ctx: CoachContext) {
  return ctx.lifts.filter(
    (l) => l.e1rmNowKg && l.e1rm4WeeksAgoKg && l.e1rmNowKg <= l.e1rm4WeeksAgoKg && l.sessions >= 4,
  );
}
function risingLifts(ctx: CoachContext) {
  return ctx.lifts
    .filter((l) => l.e1rmNowKg && l.e1rm4WeeksAgoKg && l.e1rmNowKg > l.e1rm4WeeksAgoKg)
    .map((l) => ({ ...l, gain: (l.e1rmNowKg ?? 0) - (l.e1rm4WeeksAgoKg ?? 0) }))
    .sort((a, b) => b.gain - a.gain);
}

/** Ranked, data-grounded tips. The first one is the "Coach tip" on Home. */
export function coachTips(ctx: CoachContext): CoachTip[] {
  const tips: CoachTip[] = [];
  const hasHistory = ctx.recentSessions.length > 0;

  if (!hasHistory) {
    tips.push({
      id: "start",
      title: "Start where you are",
      body: ctx.week.todaysRoutine
        ? `${ctx.week.todaysRoutine.name} is on today. Pick weights you could lift two or three more times — the first weeks are about owning the movements.`
        : "Log your first session and the coach will start spotting patterns: recovery, progress, gaps.",
      ask: "How should I pick my starting weights?",
    });
    return tips;
  }

  if (ctx.week.deloadWeek) {
    tips.push({
      id: "deload",
      title: "Deload week",
      body: "Weights are 10% lighter with one fewer set. It's not a week off — it's how the next block goes up. Use it to polish technique.",
      ask: "Why do deload weeks help?",
    });
  }

  const todays = ctx.week.todaysRoutine;
  if (todays && ctx.recovery.high.length) {
    tips.push({
      id: "recovering",
      title: `${ctx.recovery.high[0]} still recovering`,
      body: `Your ${list(ctx.recovery.high)} took a lot of work recently. If ${todays.name} hits them, keep the first sets a touch lighter and let the top set decide.`,
      ask: `My ${list(ctx.recovery.high, 2)} feel worked — how should I adjust ${todays.name}?`,
    });
  }

  const rising = risingLifts(ctx)[0];
  if (rising) {
    tips.push({
      id: `rising-${rising.id}`,
      title: `${rising.name} is moving`,
      body: `Estimated 1RM is up ${rising.gain.toFixed(1)} kg on four weeks ago (${rising.e1rm4WeeksAgoKg} → ${rising.e1rmNowKg} kg). Keep the same rep range while it keeps climbing.`,
      ask: `How do I keep my ${rising.name.toLowerCase()} progressing?`,
    });
  }

  const stalled = stalledLifts(ctx)[0];
  if (stalled) {
    tips.push({
      id: `stalled-${stalled.id}`,
      title: `${stalled.name} has levelled off`,
      body: `No change in estimated 1RM over four weeks. Try a new rep range for three weeks (e.g. 4×5 heavier, or 3×10 lighter), and check sleep before blaming the program.`,
      ask: `My ${stalled.name.toLowerCase()} has stalled. What should I change?`,
    });
  }

  if (ctx.recovery.neglected.length) {
    tips.push({
      id: "neglected",
      title: "A few muscles are waiting",
      body: `${list(ctx.recovery.neglected).replace(/^./, (c) => c.toUpperCase())} haven't been trained in over a week. Two or three sets at the end of a session is plenty.`,
      ask: `Build me a short session for my ${list(ctx.recovery.neglected, 4)}.`,
      href: "/explore?mode=heat",
      hrefLabel: "See heatmap",
    });
  }

  const left = ctx.week.target - ctx.week.sessionsThisWeek;
  if (left > 0) {
    tips.push({
      id: "week",
      title: `${left} to go this week`,
      body: `${ctx.week.sessionsThisWeek} of ${ctx.week.target} sessions done.${ctx.week.streakWeeks > 0 ? ` Finish the week to keep your ${ctx.week.streakWeeks}-week streak.` : " Hit the target to start a streak."}`,
    });
  } else {
    tips.push({
      id: "week-done",
      title: "Week target met",
      body: `${ctx.week.sessionsThisWeek} sessions in. Anything extra today is a bonus — an easy walk or mobility work counts as recovery.`,
    });
  }

  if (ctx.hyrox?.weakestStation) {
    tips.push({
      id: "hyrox",
      title: `Race focus: ${ctx.hyrox.weakestStation}`,
      body: `Relative to your other stations, ${ctx.hyrox.weakestStation.toLowerCase()} costs you the most time. Practise it fresh once a week and under fatigue once a week.`,
      ask: `How do I get faster at ${ctx.hyrox.weakestStation.toLowerCase()}?`,
      href: "/hyrox",
      hrefLabel: "Hyrox",
    });
  }
  return tips;
}

/** A tip that changes daily but is stable within a day. */
export function tipOfTheDay(ctx: CoachContext): CoachTip | undefined {
  const tips = coachTips(ctx);
  if (!tips.length) return undefined;
  // Priority tips (deload, recovery) always lead; otherwise rotate.
  if (["deload", "recovering", "start"].includes(tips[0].id)) return tips[0];
  const day = Math.floor(Date.parse(ctx.today) / 86_400_000);
  return tips[day % tips.length];
}

export interface RuleReply {
  text: string;
  actions: CoachAction[];
  quickReplies: string[];
}

const PAIN =
  /\b(pain|hurt|hurts|injur|tweak|strain|sprain|sharp|numb|tingl|swollen|swelling|popped|dizzy|chest pain)\w*/i;

/** Pick up to `n` exercises for a muscle using the athlete's equipment, compounds first. */
function pickFor(
  m: MuscleId,
  exercises: Exercise[],
  equipment: string[],
  used: Set<string>,
  n = 1,
): Exercise[] {
  return exercises
    .filter(
      (e) =>
        e.primaryMuscles.includes(m) &&
        !used.has(e.id) &&
        (e.category === "strength" || e.category === "core") &&
        isAvailable(e.equipment, equipment as never) &&
        (e.trackingType === "weight_reps" || e.trackingType === "reps"),
    )
    .sort(
      (a, b) =>
        (a.mechanic === "compound" ? 0 : 1) - (b.mechanic === "compound" ? 0 : 1) ||
        a.difficulty - b.difficulty,
    )
    .slice(0, n);
}

export function ruleBasedReply(
  message: string,
  ctx: CoachContext,
  exercises: Exercise[],
): RuleReply {
  const m = message.toLowerCase();
  const actions: CoachAction[] = [];

  if (PAIN.test(m)) {
    return {
      text: "I'm sorry you're dealing with that. **Please stop any exercise that causes pain** and get it looked at by a physiotherapist or doctor — I can't assess injuries.\n\nWhile you wait, you can keep training the parts of you that feel fine, and choose movements that are completely pain-free. When you're cleared, I can help you build back up gradually.",
      actions,
      quickReplies: ["What can I train today?", "Show me my recovery"],
    };
  }

  if (/(diet|calorie|fast|cut|bulk|lose weight|weight loss|fat loss|eat)/.test(m)) {
    const bw = ctx.bodyweight;
    return {
      text: `Steady beats extreme. For fat loss, a modest daily deficit with protein at every meal and your strength training kept in place protects muscle; for gaining, a small surplus is enough.${bw ? `\n\nYour latest weigh-in is **${bw.latestKg} kg**${bw.changeOver4WeeksKg !== undefined ? ` (${bw.changeOver4WeeksKg > 0 ? "+" : ""}${bw.changeOver4WeeksKg} kg over four weeks)` : ""}. A change of roughly 0.25–0.5% of bodyweight a week is a sustainable pace.` : "\n\nLog your weight a few mornings a week in Progress → Body and I'll track the trend for you."}\n\nFor a personalised nutrition plan, a registered dietitian is the right person.`,
      actions,
      quickReplies: ["How's my training this week?", "What should I train today?"],
    };
  }

  if (/(stall|plateau|stuck|not progress|no progress)/.test(m)) {
    const s = stalledLifts(ctx);
    const r = risingLifts(ctx);
    return {
      text: s.length
        ? `These have levelled off over the last four weeks: ${s.map((l) => `**${l.name}** (e1RM ~${l.e1rmNowKg} kg)`).join(", ")}.\n\nWhat usually works:\n- **Change the rep range** for 3 weeks (heavier 4–6 or lighter 10–12).\n- **Add one back-off set** at 85–90% of your top set.\n- **Check recovery** — sleep and readiness scores often explain a stall better than the program.\n\n${r.length ? `Good news: **${r[0].name}** is up ${r[0].gain.toFixed(1)} kg, so the overall program is working.` : ""}`
        : `Nothing is truly stalled right now.${r.length ? ` **${r[0].name}** is up ${r[0].gain.toFixed(1)} kg e1RM in four weeks.` : ""} A lift needs about four sessions over a month before I'd call it a plateau.`,
      actions,
      quickReplies: ["What should I train today?", "Is my volume balanced?"],
    };
  }

  if (/(balance|volume|sets per|how many sets|imbalanc)/.test(m)) {
    const entries = Object.entries(ctx.weeklySetsByGroup).filter(([g]) => g !== "Neck");
    const low = entries.filter(([, v]) => v < 6).map(([g]) => g);
    return {
      text: `Working sets in the last 7 days by muscle group:\n\n${entries.map(([g, v]) => `- **${g}**: ${v}`).join("\n")}\n\nAround **10–20 sets per group per week** suits most people building muscle.${low.length ? ` ${low.join(", ")} ${low.length === 1 ? "is" : "are"} on the low side.` : " You're in a good range across the board."}`,
      actions,
      quickReplies: ["Build me a session for what's lagging", "What should I train today?"],
    };
  }

  if (/(hyrox|race|station|wall ball|sled)/.test(m)) {
    return {
      text: ctx.hyrox
        ? `Your last simulation took **${ctx.hyrox.latestTotalMin} min**${ctx.hyrox.weakestStation ? `, and **${ctx.hyrox.weakestStation}** cost you the most time relative to the rest` : ""}.\n\n- Train the weakest station twice a week: once fresh for technique, once after a 1 km run.\n- Keep **compromised running** (run straight after a station) in every week.\n- Pace the first 4 km at a speed you could hold for the full race.`
        : "Run a race simulation from the Hyrox tab and I'll find your weakest station.\n\nA solid base: three runs a week (one easy, one intervals, one compromised run after stations), plus two strength sessions with lunges, sled-style pushes and wall balls.",
      actions,
      quickReplies: ["What should I train today?", "How's my training this week?"],
    };
  }

  const wantsSession =
    /(build|make|create|give me|plan).*(session|workout|routine)|lagging|neglect|waiting/.test(m);
  if (wantsSession) {
    // Overdue muscles first, topped up with fully recovered ones, to make a 4–5 exercise session.
    const overdue = MUSCLES.filter((x) => ctx.recovery.neglected.includes(x.name)).map((x) => x.id);
    const fresh = MUSCLES.filter(
      (x) => !ctx.recovery.high.includes(x.name) && !ctx.recovery.moderate.includes(x.name),
    ).map((x) => x.id);
    const targets: MuscleId[] = [...new Set([...overdue, ...fresh])].filter((x) => x !== "neck");
    const used = new Set<string>();
    const covered = new Set<MuscleId>();
    const picks: Exercise[] = [];
    for (const t of targets) {
      if (picks.length >= 5) break;
      if (covered.has(t)) continue;
      const [e] = pickFor(t, exercises, ctx.profile.equipment, used);
      if (!e) continue;
      used.add(e.id);
      picks.push(e);
      e.primaryMuscles.forEach((m) => covered.add(m));
    }
    // Compounds first, the way a session is normally ordered.
    picks.sort((a, b) => (a.mechanic === "compound" ? 0 : 1) - (b.mechanic === "compound" ? 0 : 1));
    const named = overdue.length ? overdue : targets.slice(0, 4);
    if (picks.length) {
      actions.push({
        type: "propose_routine",
        name: ctx.recovery.neglected.length ? "Catch-up session" : "Fresh-muscle session",
        description: `Built from muscles that are ${ctx.recovery.neglected.length ? "overdue" : "recovered"}.`,
        items: picks.map((e) => ({
          exerciseId: e.id,
          sets: 3,
          repMin: e.mechanic === "compound" ? 6 : 10,
          repMax: e.mechanic === "compound" ? 10 : 15,
          restSec: e.mechanic === "compound" ? 120 : 75,
        })),
      });
      return {
        text: `Here's a short session aimed at your ${list(
          named.map((t) => MUSCLES.find((x) => x.id === t)!.name),
          5,
        )}${overdue.length ? ", topped up with muscles that are fully recovered" : ""}. Every exercise uses kit you have. Preview it, tweak it, and save it as a routine.`,
        actions,
        quickReplies: ["Is my volume balanced?", "What should I train today?"],
      };
    }
  }

  if (/(today|train|what should|readiness|tired|recover)/.test(m)) {
    const t = ctx.week.todaysRoutine;
    const fresh = MUSCLES.filter(
      (x) =>
        !ctx.recovery.high.includes(x.name) &&
        !ctx.recovery.moderate.includes(x.name) &&
        x.id !== "neck",
    ).map((x) => x.name);
    return {
      text: `${t ? `**${t.name}** is on the plan today (${t.exercises.slice(0, 4).join(", ")}${t.exercises.length > 4 ? "…" : ""}).` : "Nothing is scheduled today."}\n\n${ctx.recovery.high.length ? `Still recovering: ${list(ctx.recovery.high, 4)}.` : "Nothing is heavily loaded right now."} ${fresh.length ? `Fresh: ${list(fresh, 5)}.` : ""}\n\n${ctx.week.deloadWeek ? "It's a deload week, so keep everything a notch lighter." : t ? "If you slept badly, keep the plan but stop each exercise a rep or two earlier than usual." : "A session for fresh muscles, or easy cardio, would both fit."}`,
      actions,
      quickReplies: wantsSession
        ? []
        : ["Build me a session for what's lagging", "Is my volume balanced?"],
    };
  }

  // Default: a quick state-of-play summary.
  const rising = risingLifts(ctx)[0];
  return {
    text: `Here's where you are:\n\n- **This week:** ${ctx.week.sessionsThisWeek} of ${ctx.week.target} sessions${ctx.week.streakWeeks ? `, ${ctx.week.streakWeeks}-week streak` : ""}.\n${ctx.week.program ? `- **Program:** ${ctx.week.program.name}, week ${ctx.week.program.week} of ${ctx.week.program.of}${ctx.week.deloadWeek ? " (deload)" : ""}.\n` : ""}${rising ? `- **Progress:** ${rising.name} e1RM up ${rising.gain.toFixed(1)} kg in four weeks.\n` : ""}${ctx.recentPRs[0] ? `- **Latest PR:** ${ctx.recentPRs[0].exercise}, ${ctx.recentPRs[0].type.toLowerCase()} ${ctx.recentPRs[0].value}.\n` : ""}${ctx.recovery.neglected.length ? `- **Waiting:** ${list(ctx.recovery.neglected, 4)}.\n` : ""}\nI'm the offline coach, so I answer from your data with built-in rules. Add an Anthropic API key (see SETUP.md) for open-ended conversation.`,
    actions,
    quickReplies: [
      "What should I train today?",
      "Build me a session for what's lagging",
      "Have I stalled on anything?",
    ],
  };
}

/** The weekly "Coach's note" when the AI coach isn't available. */
export function ruleBasedNote(ctx: CoachContext): string {
  if (!ctx.recentSessions.length) {
    return "Welcome in. This week is about showing up and learning the movements — leave a couple of reps in the tank on every set, and log everything so I can start spotting patterns for you.";
  }
  const parts: string[] = [];
  const w = ctx.week;
  parts.push(
    w.sessionsThisWeek >= w.target
      ? `${w.sessionsThisWeek} sessions this week — target met${w.streakWeeks > 1 ? `, and that's ${w.streakWeeks} weeks in a row` : ""}.`
      : `${w.sessionsThisWeek} of ${w.target} sessions so far this week${w.streakWeeks ? `, with a ${w.streakWeeks}-week streak on the line` : ""}.`,
  );
  const rising = risingLifts(ctx)[0];
  if (rising)
    parts.push(
      `${rising.name} is the standout: estimated 1RM up ${rising.gain.toFixed(1)} kg on a month ago.`,
    );
  else if (ctx.recentPRs[0])
    parts.push(
      `Latest PR: ${ctx.recentPRs[0].exercise} (${ctx.recentPRs[0].type.toLowerCase()}, ${ctx.recentPRs[0].value}).`,
    );
  const stalled = stalledLifts(ctx)[0];
  if (w.deloadWeek)
    parts.push(
      "It's a deload week, so lighter loads are the plan — use them to sharpen technique.",
    );
  else if (stalled)
    parts.push(
      `Next focus: ${stalled.name} has levelled off, so try a different rep range for the next three weeks.`,
    );
  else if (ctx.recovery.neglected.length)
    parts.push(`Next focus: give your ${list(ctx.recovery.neglected, 3)} a few direct sets.`);
  if (ctx.recovery.high.length)
    parts.push(
      `Your ${list(ctx.recovery.high, 2)} worked hard recently — sleep and protein do the rest.`,
    );
  return parts.join(" ");
}
