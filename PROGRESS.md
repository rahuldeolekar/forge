# Progress

_Last updated: 18 December 2026_

## Status

Every item in [PLAN.md](PLAN.md) is ticked, and the brief's Definition of Done is met, with the
caveats listed under "Known issues" below. `npm run ci` passes end to end: format check, lint,
typecheck, 93 unit tests, a production build, and 15 Playwright tests.

## Done

- **Foundations:** Next.js 16 PWA shell, design tokens with dark and light themes and four accents,
  UI primitives, a local-first Dexie data layer with Zod schemas, and 209 original exercises.
- **Explore:** an original SVG body map (front and back) with a recovery heatmap, a muscle panel and
  a searchable library with filters.
- **Exercises:** a detail page with history chart, PRs and substitutes; custom exercises; favourite
  lists.
- **Train:** weekly planner, programs (including Appendix A with 4th-week deloads and baselines),
  routine builder with drag-and-drop and supersets.
- **Live workout:**
  - steppers, swipe-to-complete and a background rest timer with notifications;
  - supersets, plate calculator, readiness check-in and PR celebration;
  - summary and share card.
- **Progress:** bento stats, muscle heatmap, big lifts, per-exercise chart, weekly sets with balance
  score, calendar, body weight, measurements, private photos, cardio, Hyrox trend and PR feed.
- **Cardio and timers:** cardio logging with pace and HR zones; EMOM, AMRAP, Tabata, For Time and
  custom timers, which save to your log.
- **Hyrox:** editable division standards, a full race simulator with Roxzone, results with the
  weakest station and suggestions, history, and a 12-week program.
- **AI coach:**
  - streaming route with tool-based action cards, Zod-validated on both ends;
  - weekly note, refusal fallback, and rate, daily and token limits;
  - rule-based offline coach.
- **Polish:**
  - onboarding in under a minute, with the disclaimer;
  - streaks, rings, levels and a badge cabinet;
  - settings, and JSON/CSV export with import preview and delete-all;
  - optional Supabase sync with row-level security, demo mode with banner, and security headers.
- **Docs:** README, SETUP, DECISIONS, CREDITS, this file, and screenshots of every screen at 390 px
  and 1440 px in `docs/screenshots`.

## Verified

| Check | Result |
| --- | --- |
| ESLint (including React Compiler rules), `tsc`, Prettier | Clean |
| Unit tests (Vitest) | 93 passed |
| E2E: onboarding → muscle → favourite → routine → 3-set workout → PR → dashboard | Passed |
| E2E: full Hyrox simulation, export → import into a fresh device (plus bad-file rejection), demo on/off | Passed |
| axe (WCAG 2.0/2.1/2.2 A+AA): 13 routes × 2 themes × 2 viewports, plus onboarding, timer, race, routine builder, workout | 0 serious or critical |
| Production build | 28 routes; only `/api/coach` is dynamic; 85 precached entries |
| No CSP violations or console errors on 9 main routes with demo data | Confirmed |

**Lighthouse mobile** (simulated throttling, production build). Scores are Performance /
Accessibility / Best Practices.

| Page | Score |
| --- | --- |
| First visit (`/` → onboarding) | 94 / 100 / 100 |
| Home, with 12 weeks of demo data | 97–100 / 100 / 100 |
| Explore, Train, Body, Hyrox, Coach, Settings (demo data), median of 3 | 89–98 / 100 / 100 |
| Progress, with 12 weeks of demo data, median of 3 | 87 / 100 / 100 |
| Exercise detail (bench press, 12 weeks of history), median of 3 | 94 / 100 / 100 |

Runs in the build container varied by up to ±15 points between identical runs, so treat
single-digit differences as noise.

**Main-thread blocking, measured live** (4× CPU throttle, 390 px screen, 12 weeks of demo data,
median of 5 loads). This is steadier than Lighthouse's simulation.

| Screen | Before the chart work | Now |
| --- | --- | --- |
| Progress: total blocking | ~650 ms | ~45 ms |
| Progress: longest task | ~676 ms | ~85 ms |
| Exercise detail: total blocking | ~35 ms | ~15 ms |

## Known issues and limits

- **Progress scores below 90 on Lighthouse in this container** (median 87), even though the live
  blocking above is about 45 ms. Most of what Lighthouse still counts is one 250–500 ms
  "unattributable" task at about 0.6 s into the load. It isn't in any of Forge's scripts, and it also
  appeared on light pages such as Home. It's most likely this headless test setup rather than the
  app, but that's unconfirmed. Check with PageSpeed Insights or a real phone once deployed.
- **The AI coach hasn't been run against the live API in this build** because no key was available.
  Unit tests cover the client's streaming parser (chunk reassembly, action validation, error and
  offline handling), the route's no-key response and the rule-based fallback. The request sent to
  Anthropic is type-checked against the SDK but hasn't run for real. Do one real chat after adding your key
  (SETUP.md §3).
- **Supabase sync hasn't been run against a live Supabase project** because no account was
  available. The sync engine itself is unit-tested against an in-memory backend: last-write-wins,
  rejecting invalid rows, delete tombstones, and a round trip between two fresh devices. That test
  caught, and led to fixing, a missing `updatedAt` index (schema version 2). The Supabase adapter and
  SQL migration follow Supabase's documented APIs but are untested. Try it once with two browsers
  (SETUP.md §5).
- **Hyrox standards need verifying.** The official sites couldn't be reached from the build
  environment, so `data/hyrox.json` was written from general knowledge. Check it against the current
  rulebook (CREDITS.md).
- **Coach rate limits are per server instance** (in memory). On serverless they're approximate, so
  your Anthropic Console spend limit is the hard cap.
- **Rest-timer notifications fire while the app is open or backgrounded,** not after the OS has
  killed it. Web Push would need a server and is on the roadmap.
- **Progress photos stay on the device:** they aren't in exports or sync, by design.

## Next

See the roadmap in [README.md](README.md#roadmap). Highest value first:

1. Health app import.
2. Bluetooth heart-rate straps.
3. A conflict UI for sync.
