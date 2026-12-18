# Decisions

These are choices made while building Forge without stopping to ask. The yardstick for each was a
serious lifter using the app on a phone in the gym: one hand, sweaty, between sets, often with poor
signal. Each entry says what was decided, why, and what was given up.

## Architecture

**Local-first, with IndexedDB (Dexie) as the source of truth.**
- *Why:* gyms have bad signal, logging a set must never wait on a network, and the brief requires
  the app to run with zero accounts.
- *How:* every screen reads from Dexie with `useLiveQuery`, so the UI updates the moment data
  changes, in any tab.
- *Trade-off:* data lives on one device unless you export or turn on sync, so Settings encourages
  regular exports.

**Next.js 16 App Router, with screens rendered on the client.**
- Routes are static shells (`cacheComponents` on) that hydrate and read local data, so the only
  server code is `/api/coach`.
- Pages that read search params (such as `/exercise?id=`) use query strings instead of dynamic
  segments, so every screen can be prerendered and precached for offline use.

**Storage conventions:**
- weights are stored in kilograms and converted for display;
- times are epoch milliseconds, and body-metric dates are `YYYY-MM-DD` strings so time zones can't
  shift a weigh-in to another day;
- deletes are soft (`deletedAt`) so sync and import can carry them.

**Personal records are derived data.**
- `personalRecords` holds current bests and is rebuilt per exercise after edits, deletes or imports.
- The first-ever set of an exercise is never a PR, because there's nothing to beat. Celebrating
  every first set would make PRs meaningless.

**Small UI state lives in persisted Zustand stores, not the database.** This covers the active rest
timer, interval timer, Hyrox race and UI preferences, so a reload or app switch mid-set loses
nothing.

**Demo mode uses a separate database (`forge-demo`).**
- Your real data is never mixed with or overwritten by sample data.
- It's toggled with `?demo=1` / `?demo=0`, which reloads the app, so no screen can hold a handle to
  the wrong database.
- A banner stays visible while it's on, with a one-tap exit.

## Design

**Original visual identity.**
- Dark by default, which suits a gym, with a light theme, an electric-lime accent and three
  alternative accents.
- Inter for text and Barlow Condensed for numbers and headings, because big tabular numbers are
  readable at arm's length.
- No brand assets from any other product.

**Phone first.**
- Steppers, set rows and primary actions are at least 44 px tall.
- The primary action sits in the thumb zone.
- Swipe-to-complete has a button equivalent.
- Desktop gets a sidebar, wider grids and a docked coach panel instead of a stretched phone layout.

**Original SVG body map.** It was drawn from scratch, front and back, with each muscle a separate
labelled region. Every region is a real button with an accessible name, and the map is also
available as a list.

**Charts use one categorical order** (`--series-1..3`). Identity is never shown by colour alone:
there are legends, labels and text summaries. Recharts' built-in keyboard layer is off because it
created hidden focus targets that axe flagged. Each chart has a written summary instead.

## Accessibility

- Target: WCAG 2.2 AA. The axe suite runs on every route in both themes, at 390 px and 1440 px,
  plus onboarding, the routine builder, a live workout, the timer and the Hyrox race. It fails on any
  serious or critical issue.
- Contrast: the dark theme's tertiary text was raised to `#8a919d` so it clears 4.5:1 on every
  surface it sits on.
- Visible labels and accessible names always match (WCAG 2.5.3). Icon-only abbreviations are hidden
  from screen readers, with the full text given separately.
- Reduced motion follows the OS by default and can be forced on in Settings. Haptics and sounds can
  each be turned off.

## AI coach

**Server-side only.** The key is read by `app/api/coach/route.ts` and never reaches the browser.
With no key, the route reports "off" and the client uses a rule-based coach (`lib/ai/rules.ts`),
which also runs offline. So the coach never leaves you with a dead button.

**Model and request shape:**
- The default model is `claude-sonnet-5-5`, as the brief asks; override it with `ANTHROPIC_MODEL`.
- Replies stream as NDJSON so text appears as it's written.
- Effort is `low` for chat, to keep replies fast and cheap, and `medium` for the weekly note.
- The system prompt and tools are a stable, cached prefix, and the user's fresh training context
  rides on the latest message, so the prompt cache keeps working.
- The server-side refusal fallback (`fallbacks: "default"`) is on: if the model declines on safety
  grounds, the API reruns the request on a fallback model inside the same call, instead of leaving
  the user with an error.

**Actions are proposals, never side effects.**
- The coach's tools (`propose_routine`, `add_to_favourites`, `suggest_substitute`, `adjust_weights`
  and `schedule_routine`) only produce cards.
- Each card is validated with Zod on the server and again on the client, and only exercise IDs from
  the catalogue or your custom exercises are accepted.
- Nothing changes until you tap Accept, and you can Edit first.

**Privacy-minimal context** (`lib/ai/context.ts`).
- *Sent:* your goal, experience, training days, units, equipment and optional age, sex and body
  weight. Also recent session summaries, top lifts with e1RM trends, recent PRs, weekly sets per
  muscle group, recovery, body-weight trend and your weakest Hyrox station.
- *Never sent:* your name, photos, measurements, raw set-by-set history, or other chat threads.
  Workout notes are sent only if you allow it in Settings.

**Cost guards:**
- 1,500 output tokens per reply, 3 tool rounds at most, 8 messages a minute and
  `AI_DAILY_MESSAGE_LIMIT` (default 50) a day per client.
- These limits are in memory, so on serverless each instance counts separately. SETUP.md tells
  you to set a Console spend limit as the real ceiling.

## Sync (optional)

**One table of JSON records** (`forge_records`, keyed by user, table and ID).
- *Why:* the client schema is validated with Zod on every pull, so it can evolve without database
  migrations, and one row-level-security policy covers everything.
- *Trade-off:* you can't query individual fields on the server, and nothing needs to.

**Last-write-wins per record**, using `updatedAt`.
- Pushes go in chunks of 500.
- Pulls overlap the previous pull by 5 minutes, to tolerate clock skew between devices.
- Deletes travel as `deletedAt`.
- *Trade-off:* simultaneous edits of the same record on two devices keep the newer one. For a
  single person's training log that's the right call; a merge UI is on the roadmap.

**Other sync choices:**
- Sign-in is by magic link, so there are no passwords to store.
- Progress photos are never synced or exported. They are the most sensitive data and the largest.
- Sync is code-split: `@supabase/supabase-js` loads only if Supabase is configured.

## Security

**Headers:** CSP, `X-Content-Type-Options`, `X-Frame-Options: DENY`, a strict Referrer-Policy, a
Permissions-Policy with camera, microphone and geolocation off, COOP, and HSTS in production.

**CSP:**
- It allows `'unsafe-inline'` for scripts. Next.js puts small inline bootstrap scripts in statically
  prerendered pages. Nonces would force every page to render dynamically, which breaks offline
  precaching and costs performance.
- The risk is limited because there are no third-party scripts, `connect-src` is `'self'` (plus the
  Supabase origin only if configured), and `object-src`, `base-uri` and `frame-ancestors` are locked
  down.
- No user content is ever rendered as HTML: coach markdown goes through `react-markdown` without
  raw HTML.

**Imports are untrusted input.** A backup file is parsed, version-checked and validated with Zod
before anything is written. Invalid files are rejected with a clear message and change nothing.

**No trackers, analytics or remote fonts.** Fonts are self-hosted at build time by `next/font`.

## Training logic

**Starter plan (Appendix A):**
- Rest is 2–3 minutes on the first lift of a day and 60–90 seconds otherwise.
- Every 4th week is a deload: −10% weight and one set fewer (minimum one).
- Onboarding baselines (deadlift 100 kg, bench 62.5 kg, back squat 75 kg) become target weights in
  the plan's routines, and you can edit them.

**Other rules:**
- e1RM uses the Epley formula. Volume counts working sets only; warm-ups are excluded.
- Weekly sets per muscle count 1 for a primary muscle and 0.5 for a secondary one, which drives the
  balance score and the recovery map.

**Hyrox standards are editable data** (`data/hyrox.json`), and each division can be overridden in
the app. Standards change between seasons, so they should never be hard-coded. See CREDITS.md for
the source caveat.

## Performance

These are measured with Lighthouse in mobile mode; [PROGRESS.md](PROGRESS.md) has the numbers.

- **First visit paints from HTML.**
  - A tiny inline script in `<head>` sends a first-time visitor straight to `/onboarding` before
    any JavaScript loads, using a localStorage hint that's kept in step with the database.
  - Onboarding renders without waiting for the IndexedDB boot.
  - Before this, Home booted, found no profile, then redirected, which put LCP around 6 s on a
    throttled phone.
- **Overlays load after the first paint.** The coach dock (with its markdown renderer), the command
  palette and the celebration layers are a separate chunk, loaded once the app is ready.
- **Heavy screens render in a transition.** Progress renders from `useDeferredValue`, so React can
  split the work and keep input responsive.
- **Charts mount as they near the screen, one at a time** (`components/ui/when-visible.tsx`).
  - Recharts measures itself in layout effects, which React can't split, so mounting a dozen
    charts at once made one long block (about 650 ms on a throttled phone).
  - Each chart now waits until it's within about 320 px of the viewport, then mounts in its own
    task, behind a skeleton of the same height, so nothing shifts.
  - The text summary and table view are always rendered, so screen readers lose nothing.
- **Recharts is split out.** The drawings live in `components/charts/plots.tsx` and load lazily, so
  the Progress and Exercise screens don't download or parse Recharts until a chart is about to
  show. The exercise chart sits in the History tab, so most visits never load it at all.
- **Plain enumerations live in `lib/constants.ts`**, outside the Zod schemas. Before, the database
  and defaults imported lists like `EQUIPMENT` from `lib/schemas`, which built every Zod schema at
  startup on every page.
- **Date labels reuse cached `Intl.DateTimeFormat` instances.** `toLocaleDateString` builds a new
  formatter on every call, and the six-month calendar alone needed about 180 of them.
- **Zod runs jitless.** Its eval probe would be blocked by the CSP and shows up as a browser issue,
  and our payloads are small enough that compiled parsers wouldn't help.
- **The Hyrox page paints in one go** once its results load, so cards don't jump (it had a CLS of
  0.32 on mobile before).

## Testing

- **Unit tests** (Vitest with fake-indexeddb) cover the calculations, repositories, import and
  export, timers and Hyrox maths.
- **End-to-end tests** (Playwright) run against a production build, because that's what users get,
  including the service-worker-free path.
- **Screenshots** are generated in demo mode so every screen has realistic content.
