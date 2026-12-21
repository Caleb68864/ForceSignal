# Spec 57 - Phase 2 leftovers: a one-row app header, and the dead CSS

Task: L57
Depends: none
Verify: src/ForceSignal.Web/src/components/AppHeader.test.tsx src/ForceSignal.Web/src/styleDeadRules.test.ts
Requires: src/ForceSignal.Web/src/styleDeadRules.test.ts

## Goal

1. On a 390 px phone the app header wraps to two rows when the room chip is long. It must stay **one row** (48 to 56 px tall, 64 px at the very most) with back arrow, title, room chip, link state, How to play and Menu all present.
2. Phase 2 left the old `.topbar`, `.side` and banner rules in `style.css`. Remove the ones that can no longer match anything.

## Read

- `src/ForceSignal.Web/src/components/AppHeader.tsx`, `AppHeader.css`, `AppHeader.test.tsx`; `src/ForceSignal.Web/src/components/RoomCode.tsx` (what a room code looks like: words joined by dashes, so it can be 25 characters or more).
- `src/ForceSignal.Web/src/style.css`: search `.topbar`, `.side`, `.side-actions`, `banner`, `next-step`, `topbar-status`. Also grep every `.tsx`/`.ts` file under `src/` and `e2e-ground/` and `scripts/` for each class name before removing its rules.
- `src/ForceSignal.Web/e2e-ground/touchTargets.spec.ts` (controls are at least 44 px square; the header's buttons stay that size).

## Allowed files

- `src/ForceSignal.Web/src/components/AppHeader.tsx`, `AppHeader.css`, `AppHeader.test.tsx`
- `src/ForceSignal.Web/src/style.css` (deletions of dead rules only)
- `src/ForceSignal.Web/src/styleDeadRules.test.ts` (new)
- `project/specs/reports/57.md`

## Behaviour

**Header.** Keep every string, class name, role and `aria-label` the current tests and the e2e specs use (`link-state live|reconnecting|offline` with text `Link live`, `Reconnecting`, `Link lost`; `help-open` with `aria-label="How to play"`; `app-header-menu` with `aria-label="Game menu"`; `room-chip`; `Exit Public Display`). Changes:

- Put the back arrow, title block, chip, link state, help and menu in one `<div className="app-header-row">` that is `display: flex; flex-wrap: nowrap; align-items: center; gap: 8px; width: 100%`. `.app-header` itself stays sticky and becomes a column so `.app-header-extra` (the optional status note) can still sit on its own row **below** the main row.
- The title block takes the free space (`flex: 1 1 0; min-width: 0`) and truncates. The room chip is `flex: 0 1 auto; min-width: 44px; max-width: 42%` with `overflow: hidden; text-overflow: ellipsis; white-space: nowrap`, and gets `title={roomCode}` so the full code is a tap away (it opens the menu, where the code is shown whole).
- Under 520 px wide: the link state shrinks to a 12 px coloured dot (keep the text in the DOM for assistive tech: `font-size: 0` and `width: 12px; height: 12px; padding: 0; border-radius: 50%; background: currentColor`; keep `title`), and `How to play` shrinks to a 44 px round button showing `?` (hide the text with `font-size: 0` and draw the `?` with `::before`; the `aria-label` stays). The system label (`app-header-system`) hides under 380 px as it does today. `Menu` keeps its text.
- Nothing wraps: no `flex-wrap: wrap` on the main row. The buttons keep `min-height: 44px; min-width: 44px`.

**Dead CSS.** For each rule block in `style.css` whose selectors mention `.topbar`, `.topbar-status`, `.side`, `.side-actions` or the old next-step banner, check whether any element can still carry those classes (grep `src/**/*.tsx`, `src/**/*.ts`, and the e2e and smoke files; remember class names built from strings). Remove a rule when **every** selector in its list is dead; when a list mixes dead and live selectors, remove only the dead selectors. Do **not** remove anything the current `ActionBar`, `AppHeader`, `GameMenu` or ground views use (the `.next-step`, `.next-step-guide`, `.next-step-notice`, `.next-step-action`, `.command-blocker`, `.link-state` families are live). Also remove the comment that introduces a removed block. Leave `.stargrunt-roster-side` and `.side-b` alone (a different, live class). Report the number of lines removed and list every removed selector.

## Tests

`AppHeader.test.tsx` (extend; keep the existing 10 and add, numbers continue):
1. `test_11_the_controls_sit_in_one_nowrap_row_and_the_extra_note_is_outside_it`
2. `test_12_the_room_chip_carries_the_full_code_as_its_title`
3. `test_13_the_help_and_link_controls_keep_their_accessible_names`

`styleDeadRules.test.ts` (node environment; reads `style.css` with `node:fs`):
4. `test_01_style_css_has_no_topbar_or_side_selectors`: no selector token matching `/\.topbar\b/` or `/(^|[\s,>+~])\.side(\b|-actions)/` (the live `.stargrunt-roster-side` and `.side-b` do not count; write the regex so they do not match).
5. `test_02_the_live_action_bar_and_header_classes_are_still_styled_somewhere`: `.next-step` or `ActionBar.css` carries `.next-step-guide`, and `AppHeader.css` carries `.app-header-row`.

## Acceptance

Tests pass; `tsc`, `eslint` clean; the e2e-ground and scripts files are untouched; the report lists removed selectors. You cannot measure the header in a browser: say so; the setup e2e (spec 58) asserts its height.
