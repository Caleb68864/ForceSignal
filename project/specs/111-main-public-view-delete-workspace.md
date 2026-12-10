# Spec 111 - Mount `PublicStatusView`, delete the old Match console workspace

Task: L111
Depends: 104, 110
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.setup.test.tsx src/ForceSignal.Web/src/main.play.test.tsx src/ForceSignal.Web/src/main.shell.test.tsx src/ForceSignal.Web/src/main.debrief.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.publicStatus.test.tsx
Requires: src/ForceSignal.Web/src/main.publicStatus.test.tsx

## Goal

In `main.tsx` the branch `session ? (<div className="workspace" ...><section className="panel board" aria-label="Match console">...)` is what is left of the old UI. Since Phases 3 and 4 it can be reached only (a) from the public display during setup or after the battle (`publicMode` is true; the Menu offers Public Display on every screen), or (b) for a moment while a stored session's snapshot is still loading (`snapshot` is null). Replace it with `PublicStatusView` (spec 110), then delete everything that only the old workspace used.

## Read

- `project/specs/README-cleanup.md`; reports `104.md`, `110.md`.
- `src/ForceSignal.Web/src/main.tsx`: the chain of branches after the ground view mounts (search `session ? (` / `aria-label="Match console"`), the `publicMode` state and uses, `activeView` / `setActiveView` / `activeViewKey`, `editingShipId`, `mapFocusShipId`, and the helpers the old workspace's ship grid called (`focusedFirstShips`, `previewCourse`, `DamageMeter`, `ShipEditor`).
- The existing public-display tests: `main.play.test.tsx` (`test_11_public_display_shows_only_the_map`), `main.autoReveal.test.tsx` (`test_10_...`), `main.shell.test.tsx` (`test_12_...`); and `main.setup.test.tsx` near `queryByLabelText('Match console')`.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx`
- `src/ForceSignal.Web/src/components/ShipCard.tsx` (only to delete an export that nothing references any more; the shared field groups stay)
- `src/ForceSignal.Web/src/main.publicStatus.test.tsx` (new)
- Existing `main*.test.tsx`, only where an assertion is made false by the removal and its intent is kept (the report names each test and why; expected: few or none)
- `project/specs/reports/111.md`

Must not change: `PublicStatusView.*`, `style.css` or any CSS (spec 112 removes the dead rules), `components/play/*`, `components/setup/*`, `lib/*` (report a lib export that becomes unused instead of deleting it; its test would have to go).

## Behaviour

1. **Mount.** Replace the old `session ? (...)` fall-through with `session ? <PublicStatusView snapshot={snapshot} /> : null`, wrapped the way neighbouring branches are (a `<div className="workspace" style={{ gridTemplateColumns: 'minmax(0, 1fr)' }}>`, so spacing stays; it may be a `Suspense` with a `null` fallback if you make `PublicStatusView` lazy like the other screens: do that, it is tiny and keeps the entry down). The earlier branches (`SetupScreen`, `PlayScreen`, public map, `DebriefScreen`) are untouched, so only the cases (a) and (b) above reach it.
2. **Delete the dead code.** Remove from `main.tsx` everything that is now unreferenced: the old JSX, the `activeView` state with its `BattleView` import, `normalizeBattleView` use and the effect writing `activeViewKey` (leave the constant and the normaliser where they live if other files use them; if nothing does, report them under "Found and left" and do not delete a lib file); `editingShipId` if only the old grid used it (check the `ships={{ ... profile: { editingShipId, onEdit } }}` prop of `PlayScreen` first: keep what it still needs); `focusedFirstShips`, `previewCourse`, `DamageMeter`, `ShipEditor` imports and helpers used only there. `tsc` (unused locals and imports are errors) and `eslint` are the check. Anything that `PlayScreen`, `SetupScreen` or the menu still uses stays.
3. In `ShipCard.tsx`, delete an exported component or function only if a grep over `src/` finds no other reference (tests included). Record each deletion in the report with its grep.
4. The public toggle in the menu still sets `setActiveView('map')`: with `activeView` gone remove that call (the public play screen already shows the map on its own branch).
5. Behaviour that must not change: the public display during play is the map only; Exit Public Display returns to the normal screen; the menu offers Public Display exactly as before.

## Tests (7) in `main.publicStatus.test.tsx`

Whole app, jsdom (harness copied from `main.setup.test.tsx` or `main.shell.test.tsx`).

1. `test_01_public_display_during_setup_shows_the_status_view_and_no_setup_controls` (open the menu, press Public Display: the region named "Public display" is shown with the player and fleet names; no Ready, Add ship or Edit button)
2. `test_02_exit_public_display_returns_to_the_setup_board`
3. `test_03_public_display_after_the_battle_shows_battle_over_and_no_debrief_buttons`
4. `test_04_a_stored_session_shows_the_loading_line_until_the_snapshot_arrives` (a pending `get`; the region says "Loading the match..."; resolving it shows the setup board)
5. `test_05_public_display_during_play_is_still_only_the_map` (nothing named Match console, no orders panel)
6. `test_06_nothing_labelled_match_console_is_rendered_in_any_screen` (setup, play, debrief, loading)
7. `test_07_public_display_posts_nothing` (no `post` call from opening or closing it)

## Acceptance

Tests 01 to 07 pass; every Verify file passes (changed old tests listed in the report, none weakened); `main.tsx` has no `Match console` text, no `.ship-grid` or `.columns` markup; `tsc`, `eslint` clean; the report lists the line count of `main.tsx` before and after.

## Not to do

No CSS edits. No change to Full Thrust play, setup or debrief behaviour, the ground mounts, or the route wiring from spec 104. No lazy ground views (spec 121).
