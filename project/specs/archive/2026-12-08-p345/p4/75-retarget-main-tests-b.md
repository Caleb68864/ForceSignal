# Spec 75 - Bring the replot, auto-reveal and card-phase tests in line (work packages 4.1 to 4.3)

Task: L75
Depends: 74
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.play.test.tsx
Requires: project/specs/p4/reports/75.md

## Goal

These three files protect behaviour the owner cares about: re-plotting after Unlock and change (WP 0.2), automatic
reveal (WP 0.4, D3) and the card following the phase (WP 0.3, which the play screen now does with its tabs). Make each
true again against the new screens, same rules as spec 74, **without weakening any assertion**.

## Read

- Everything spec 74 lists, plus `project/specs/p4/reports/74.md`.
- `src/ForceSignal.Web/src/main.replot.test.tsx`, `main.autoReveal.test.tsx`, `main.cardPhase.test.tsx`.

## Allowed files

- `src/ForceSignal.Web/src/main.replot.test.tsx`, `main.autoReveal.test.tsx`, `main.cardPhase.test.tsx` (edit)
- `src/ForceSignal.Web/src/main.tsx` and `components/play/*` **only** to fix a real defect a test exposes; say what and why.
- `project/specs/p4/reports/75.md`

## Behaviour

Same procedure and same four rules as spec 74 (run the three files, list failures, classify each, edit steps to the new
route and keep expectations, never skip or loosen, report `old step -> new step` per test). Specific guidance:

1. **Replot**: after `Unlock and change` the orders are editable again in the helm sheet (and the fleet table), and a second lock posts a commit for an already-committed ship with a new salt. Keep every assertion about the posted hash and the salt.
2. **Auto-reveal**: nothing about it moved: it is an effect in `main.tsx`. Failures here mean a query went through the old card; fix the query.
3. **Card phase**: "the Fire controls are on screen without a click when it is my turn to fire" is now "the Fire tab is selected and the firing console shows". "An order-entry snapshot shows the helm" is now "the Orders tab is selected". "A tab the player picked is not overridden within the same phase" is now "a bottom tab the player picked (Play Map, Ships, Log) stays selected when a snapshot of the same phase arrives, and the phase tab returns when the phase key changes". Keep the focus assertions (the firing ship is the focused/selected ship) against the Fire screen's ship selector and the Ships screen's focused card.

## Acceptance

All Verify files pass; `tsc`, `eslint` clean; one report line per edited test; no deleted assertion without a named equivalent.

## Not to do

No other `main*.test.tsx` (spec 76). No new features.
