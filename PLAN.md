# Forge build plan

Working checklist for BUILD_SPEC.md. Ticked only after the item has been built **and** verified (lint, typecheck, tests, build).

## Phase 1 — Foundation
- [ ] Project setup (Next.js App Router, TS strict, Tailwind v4, ESLint, Prettier)
- [ ] Design tokens (dark + light, 4 accents), grain + radial gradients, typography (display + Inter, tabular nums)
- [ ] Theming (dark/light/system, accent picker, reduced motion)
- [ ] Layout shell: mobile bottom tab bar with animated pill, desktop collapsible sidebar, safe areas
- [ ] Zod schemas for every record; Dexie schema with versioned migrations
- [ ] Repository interfaces + Dexie implementation (soft deletes, updatedAt)
- [ ] Seed data loader (exercises JSON → IndexedDB, versioned)
- [ ] Calc library + unit tests: e1RM, volume, PR detection, fatigue/recovery, calories, plate calc, progression, streaks
- [ ] Scripts: lint, typecheck, test, e2e, build, ci

## Phase 2 — Explore
- [ ] Original SVG body map, front + back, 25 regions, accessible names
- [ ] 3D flip (button, swipe, F key)
- [ ] Hover glow + tooltip (name, count, last trained); click pulse
- [ ] Side panel (desktop) / draggable bottom sheet (mobile); group headers select sub-regions
- [ ] Heatmap mode (load colours, neglected dotted outline + hint) and list view
- [ ] Multi-select (shift-click / long-press) → exercises hitting all
- [ ] Keyboard order + screen-reader labels
- [ ] Exercise library 200+ (list/card, filters, fuzzy search, sort)
- [ ] Command palette (Ctrl/Cmd+K): exercises, routines, actions
- [ ] Exercise detail: mini-map hero, tabs (How to, Form cues, Mistakes, History, Substitutes), Favourite/Add to routine/Start now
- [ ] Custom exercises CRUD
- [ ] Swap flow (substitutes ranked, equipment-filtered)

## Phase 3 — Plan
- [ ] Favourite lists (emoji, colour), inline create from picker
- [ ] Routine builder: dnd-kit reorder, supersets/circuits, per-item targets, duplicate/delete with undo
- [ ] Routine from favourites list (one tap)
- [ ] Weekly planner; Home "Today" card
- [ ] Programs with auto deload every 4th week; templates: PPL, Upper/Lower, Full-body 3x, Hyrox 12-week, 5k, Appendix A starter
- [ ] Estimated duration for every routine

## Phase 4 — Train
- [ ] Live workout mode: full screen, ≥56px targets, Wake Lock
- [ ] Prefill from last session (ghost text) + progression chip
- [ ] One tap / swipe right completes set; haptic; auto rest timer
- [ ] Rest timer ring, ±15s, sound + vibration, background notification, persists across navigation
- [ ] Steppers (long-press accelerate), plate calculator, set type, RPE, note
- [ ] Live PR detection + celebration
- [ ] Add/skip/swap/reorder mid-workout
- [ ] Crash-proof resume from IndexedDB
- [ ] Workout summary + shareable image card
- [ ] Readiness check-in
- [ ] Cardio logging with pace + HR zones
- [ ] Interval timer builder (EMOM, AMRAP, Tabata, For Time, custom) + full-screen timer
- [ ] Hyrox: editable division config, race simulator (16 segments + Roxzone), results, weakest station, suggestions

## Phase 5 — Progress
- [ ] Bento grid with stagger, count-up numbers
- [ ] Week ring, volume, active minutes, calories, streak
- [ ] Muscle heatmap for period
- [ ] Per-exercise chart (weight / e1RM / volume, PR markers, trend line)
- [ ] Big lifts tracker vs 4 weeks ago
- [ ] Weekly volume by muscle group + balance score
- [ ] Calendar heatmap (6 months)
- [ ] Body weight (7-day MA), measurements, progress photo slider (local only)
- [ ] Cardio: weekly distance, pace trend, best times
- [ ] Hyrox trend; PR feed
- [ ] Date range filter; tap point → session; accessible summaries

## Phase 6 — Coach
- [ ] /api/coach streaming route, server-side key, rate limit, daily limit, token cap
- [ ] Context builder (privacy-minimal)
- [ ] Action cards via tool use (propose_routine, add_to_favourites, suggest_substitute, adjust_weights, schedule_routine) with Preview/Accept/Edit, Zod-validated
- [ ] Chat UI: FAB everywhere, docked desktop / full-screen mobile, markdown, quick replies, inline "Ask coach"
- [ ] Weekly review "Coach's note" (cached, regenerate)
- [ ] Rule-based coach fallback (no key / offline)

## Phase 7 — Polish
- [ ] Onboarding (< 60 s, skippable steps, templates incl. Appendix A, baselines)
- [ ] Gamification: weekly streaks, rings, badges, consistency level, unlock animation, badge cabinet
- [ ] Demo mode (separate DB, 12 weeks of history, ?demo=1)
- [ ] Settings: units, bar, plates, rest defaults, theme, accent, haptics, sounds, reduced motion, max HR
- [ ] Export JSON + CSV; import JSON with preview; delete all
- [ ] PWA: manifest, icons, Serwist offline, notifications, offline banner
- [ ] Optional Supabase auth + sync + SQL migrations with RLS
- [ ] Security headers (CSP etc.)
- [ ] Motion polish, a11y pass (axe), performance pass
- [ ] Screenshots of every screen at 390 + 1440 reviewed

## Phase 8 — Ship
- [ ] README, SETUP.md, deploy instructions
- [ ] Final full test run (lint, typecheck, unit, e2e, build)
