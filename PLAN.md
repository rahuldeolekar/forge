# Forge build plan

Working checklist for BUILD_SPEC.md. Ticked only after the item has been built **and** verified (lint, typecheck, tests, build).

## Phase 1 — Foundation
- [x] Project setup (Next.js App Router, TS strict, Tailwind v4, ESLint, Prettier)
- [x] Design tokens (dark + light, 4 accents), grain + radial gradients, typography (display + Inter, tabular nums)
- [x] Theming (dark/light/system, accent picker, reduced motion)
- [x] Layout shell: mobile bottom tab bar with animated pill, desktop collapsible sidebar, safe areas
- [x] Zod schemas for every record; Dexie schema with versioned migrations
- [x] Repository interfaces + Dexie implementation (soft deletes, updatedAt)
- [x] Seed data loader (exercises JSON → IndexedDB, versioned)
- [x] Calc library + unit tests: e1RM, volume, PR detection, fatigue/recovery, calories, plate calc, progression, streaks
- [x] Scripts: lint, typecheck, test, e2e, build, ci

## Phase 2 — Explore
- [x] Original SVG body map, front + back, 25 regions, accessible names
- [x] 3D flip (button, swipe, F key)
- [x] Hover glow + tooltip (name, count, last trained); click pulse
- [x] Side panel (desktop) / draggable bottom sheet (mobile); group headers select sub-regions
- [x] Heatmap mode (load colours, neglected dotted outline + hint) and list view
- [x] Multi-select (shift-click / long-press) → exercises hitting all
- [x] Keyboard order + screen-reader labels
- [x] Exercise library 200+ (list/card, filters, fuzzy search, sort)
- [x] Command palette (Ctrl/Cmd+K): exercises, routines, actions
- [x] Exercise detail: mini-map hero, tabs (How to, Form cues, Mistakes, History, Substitutes), Favourite/Add to routine/Start now
- [x] Custom exercises CRUD
- [x] Swap flow (substitutes ranked, equipment-filtered)

## Phase 3 — Plan
- [x] Favourite lists (emoji, colour), inline create from picker
- [x] Routine builder: dnd-kit reorder, supersets/circuits, per-item targets, duplicate/delete with undo
- [x] Routine from favourites list (one tap)
- [x] Weekly planner; Home "Today" card
- [x] Programs with auto deload every 4th week; templates: PPL, Upper/Lower, Full-body 3x, Hyrox 12-week, 5k, Appendix A starter
- [x] Estimated duration for every routine

## Phase 4 — Train
- [x] Live workout mode: full screen, ≥56px targets, Wake Lock
- [x] Prefill from last session (ghost text) + progression chip
- [x] One tap / swipe right completes set; haptic; auto rest timer
- [x] Rest timer ring, ±15s, sound + vibration, background notification, persists across navigation
- [x] Steppers (long-press accelerate), plate calculator, set type, RPE, note
- [x] Live PR detection + celebration
- [x] Add/skip/swap/reorder mid-workout
- [x] Crash-proof resume from IndexedDB
- [x] Workout summary + shareable image card
- [x] Readiness check-in
- [x] Cardio logging with pace + HR zones
- [x] Interval timer builder (EMOM, AMRAP, Tabata, For Time, custom) + full-screen timer
- [x] Hyrox: editable division config, race simulator (16 segments + Roxzone), results, weakest station, suggestions

## Phase 5 — Progress
- [x] Bento grid with stagger, count-up numbers
- [x] Week ring, volume, active minutes, calories, streak
- [x] Muscle heatmap for period
- [x] Per-exercise chart (weight / e1RM / volume, PR markers, trend line)
- [x] Big lifts tracker vs 4 weeks ago
- [x] Weekly volume by muscle group + balance score
- [x] Calendar heatmap (6 months)
- [x] Body weight (7-day MA), measurements, progress photo slider (local only)
- [x] Cardio: weekly distance, pace trend, best times
- [x] Hyrox trend; PR feed
- [x] Date range filter; tap point → session; accessible summaries

## Phase 6 — Coach
- [x] /api/coach streaming route, server-side key, rate limit, daily limit, token cap
- [x] Context builder (privacy-minimal)
- [x] Action cards via tool use (propose_routine, add_to_favourites, suggest_substitute, adjust_weights, schedule_routine) with Preview/Accept/Edit, Zod-validated
- [x] Chat UI: FAB everywhere, docked desktop / full-screen mobile, markdown, quick replies, inline "Ask coach"
- [x] Weekly review "Coach's note" (cached, regenerate)
- [x] Rule-based coach fallback (no key / offline)

## Phase 7 — Polish
- [x] Onboarding (< 60 s, skippable steps, templates incl. Appendix A, baselines)
- [x] Gamification: weekly streaks, rings, badges, consistency level, unlock animation, badge cabinet
- [x] Demo mode (separate DB, 12 weeks of history, ?demo=1)
- [x] Settings: units, bar, plates, rest defaults, theme, accent, haptics, sounds, reduced motion, max HR
- [x] Export JSON + CSV; import JSON with preview; delete all
- [x] PWA: manifest, icons, Serwist offline, notifications, offline banner
- [x] Optional Supabase auth + sync + SQL migrations with RLS
- [x] Security headers (CSP etc.)
- [ ] Motion polish, a11y pass (axe), performance pass
- [ ] Screenshots of every screen at 390 + 1440 reviewed

## Phase 8 — Ship
- [ ] README, SETUP.md, deploy instructions
- [ ] Final full test run (lint, typecheck, unit, e2e, build)
