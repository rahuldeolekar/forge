# Forge

**A fitness tracker, exercise atlas and AI coach for people who lift.** Forge is a local-first
Progressive Web App: everything you log lives on your device, it works offline in the gym, and it
installs to your phone's home screen. You don't need an account, a server or an API key to use it.

| Home | Explore | Workout | Progress |
| --- | --- | --- | --- |
| ![Home](docs/screenshots/home-390.png) | ![Explore](docs/screenshots/explore-body-map-390.png) | ![Workout](docs/screenshots/workout-390.png) | ![Progress](docs/screenshots/progress-390.png) |

![Progress on desktop](docs/screenshots/progress-1440.png)

Every screen is captured at 390 px and 1440 px in [`docs/screenshots`](docs/screenshots).

## What it does

- **Explore:** an original, tappable SVG body map (front and back, 30+ muscles) with a recovery
  heatmap. Tap a muscle to see what it does and the exercises that train it.
- **Library:** 209 hand-written exercises with cues, mistakes, equipment, difficulty and
  substitutes. You can add your own exercises, search everything and keep favourite lists.
- **Train:** a weekly planner, ready-made programs (including the Appendix A starter plan with
  deloads), and a routine builder with drag-and-drop and supersets.
- **Live workout mode:**
  - big steppers and swipe-to-complete sets;
  - a rest timer that keeps running in the background;
  - a plate calculator, a readiness check-in and live PR celebrations;
  - a summary and share card when you finish.
- **Progress:**
  - bento stats, a muscle heatmap and big lifts compared with four weeks ago;
  - per-exercise charts (weight, e1RM, volume);
  - weekly sets by muscle group with a balance score and a six-month consistency calendar;
  - body weight with a 7-day average, measurements, private progress photos, cardio trends and a PR feed.
- **Cardio and timers:** cardio logging with pace and heart-rate zones. Interval timers for EMOM,
  AMRAP, Tabata, For Time and custom formats, with beeps, haptics and wake lock.
- **Hyrox:** an editable division config and a full race simulator (8 runs, 8 stations and
  Roxzone) with one-tap splits. Results show your weakest station and specific suggestions.
- **AI coach (optional):**
  - streaming chat that knows your recent training;
  - can propose routines, substitutes and weight changes as cards you accept or edit;
  - writes a weekly "Coach's note";
  - without a key, or offline, a rule-based coach takes over.
- **Motivation:** weekly streaks, rings, a consistency level and a badge cabinet.
- **Your data:**
  - JSON and CSV export, import with a preview (merge or replace) and delete-all;
  - a demo mode that keeps sample data in a separate database;
  - optional sign-in and cloud sync through your own Supabase project.

> This app offers general fitness guidance, not medical advice.

## Quick start

```bash
npm install
```

```bash
npm run dev
```

Open http://localhost:3000. To explore with 12 weeks of sample history, open
http://localhost:3000/?demo=1; open `/?demo=0` to leave demo mode.

Everything else is optional. To install Forge on your phone, turn on the AI coach, deploy it or set
up sync, see [SETUP.md](SETUP.md).

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Development server (Turbopack) |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint, including the React Compiler rules |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest unit tests (calculations, data layer, import/export, timers, Hyrox) |
| `npm run e2e` | Playwright end-to-end and axe accessibility tests against a production build |
| `npm run screenshots` | Regenerates `docs/screenshots` at 390 px and 1440 px |
| `npm run gen:exercises` | Rebuilds `data/exercises.json` from `scripts/exercises/*.mjs` |
| `npm run ci` | format check, lint, typecheck, unit tests, build and e2e |

`npm run e2e` starts its own production server on port 3100. It builds first only if `.next` has no
build, so run `npm run build` after changing code.

## Stack

- **App:** Next.js 16 (App Router, Turbopack), React 19 and TypeScript.
- **Styling and motion:** Tailwind CSS 4 with CSS-variable design tokens, Radix primitives and Motion.
- **Data:** Dexie (IndexedDB) for all user data, Zod for validation and Zustand for small persisted UI state.
- **Charts and offline:** Recharts for charts, Serwist for the service worker and offline cache.
- **Coach:** `@anthropic-ai/sdk` on a single server route. The key never reaches the browser.
- **Sync:** `@supabase/supabase-js`, optional and off unless configured.
- **Tests:** Vitest with fake-indexeddb, Playwright and axe-core.

The reasons behind these choices are in [DECISIONS.md](DECISIONS.md).

## Project layout

```
app/            routes (one folder per screen) and /api/coach
components/     UI, grouped by feature (workout, progress, hyrox, coach, …)
lib/            domain logic: calc/, db/, ai/, sync/, workout/, stores/
data/           exercises, muscles, programs, Hyrox standards (editable JSON)
scripts/        exercise generator, icon generator, e2e server
supabase/       SQL migration for optional sync (with row-level security)
tests/          unit/ (Vitest) and e2e/ (Playwright + axe)
```

## Privacy

- There are no analytics, trackers, third-party scripts or remote fonts.
- Your data stays in your browser's IndexedDB unless you turn on sync yourself.
- The coach receives a compact training summary, never your name, photos or measurements.
  [DECISIONS.md](DECISIONS.md#ai-coach) lists exactly what is sent.

## Roadmap

- Apple Health and Health Connect import (body weight, cardio, heart rate).
- Bluetooth heart-rate straps during cardio and Hyrox simulations.
- Velocity-based training: log bar speed and auto-regulate load.
- Shared routines by link, and coach-to-athlete sharing for small groups.
- More program templates (5/3/1-style waves, powerbuilding, marathon base).
- Real-time sync conflict UI (today it's last-write-wins per record).
- Localisation and more unit options (stone for body weight).
- On-device exercise demo animations (original 2D illustrations).

## Documentation

- [SETUP.md](SETUP.md): running locally, installing on a phone, the AI coach, Vercel, Supabase,
  backups and demo mode.
- [DECISIONS.md](DECISIONS.md): architecture and product decisions, with the reasons.
- [CREDITS.md](CREDITS.md): sources and licences.
- [PROGRESS.md](PROGRESS.md): what's done, what's next and known issues.
- [PLAN.md](PLAN.md): the build checklist.
