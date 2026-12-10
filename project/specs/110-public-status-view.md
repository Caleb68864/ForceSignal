# Spec 110 - `PublicStatusView`: the read-only public display outside play

Task: L110
Depends: none
Verify: src/ForceSignal.Web/src/components/setup/PublicStatusView.test.tsx
Requires: src/ForceSignal.Web/src/components/setup/PublicStatusView.tsx

## Goal

The public display (a shared screen at the table) is only a map during play. During fleet setup, after the battle, and while a stored session's
match is still loading, `main.tsx` falls back to the old "Match console" workspace, which is the last user of that code. Build a small
read-only view to replace it; spec 111 mounts it and deletes the old workspace.

## Read

- `src/ForceSignal.Web/src/types.ts` (`MatchSnapshot`: `name`, `phase`, `battleOver`, `participants` with `displayName`, `role`, `isReady`, `isConnected`; `fleets` with `id`, `name`, `faction`, `ownerParticipantId`; `ships` with `fleetId`, `name`, `className`, `isDestroyed`).
- `src/ForceSignal.Web/src/lib/format.ts` (`formatRulesProfile`, `formatPhase`).
- `src/ForceSignal.Web/src/components/setup/SetupScreen.tsx` and `SetupScreen.css` for the look of a setup page; `src/components/setup/FleetScreen.tsx` for how ships are listed (do not import from them).
- `src/ForceSignal.Web/src/main.tsx`, the old workspace (search `aria-label="Match console"`): its "Participants" and "Fleets" lists are what this view replaces.

## Allowed files

- `src/ForceSignal.Web/src/components/setup/PublicStatusView.tsx`, `PublicStatusView.css`, `PublicStatusView.test.tsx` (all new)
- `project/specs/reports/110.md`

Must not change: `main.tsx`, `style.css`, any existing component.

## Behaviour

`PublicStatusView(props: { snapshot: MatchSnapshot | null })`, root `<section className="public-status" aria-label="Public display">`, imports its own `./PublicStatusView.css` (colour variables only, mobile-first, readable from a distance: large type, no scrolling needed for a normal match). It is read-only: **no buttons, inputs or links**.

1. `snapshot === null`: `<p className="constraint-line" role="status">Loading the match...</p>` (use the same ellipsis style as the neighbouring files).
2. Otherwise: an `<h2>` with the match name; a line saying what is happening: `Fleet setup` when `snapshot.phase === 'FleetSetup'`, `Battle over` when `snapshot.battleOver`, else `formatPhase(snapshot.phase)`; a line with `formatRulesProfile(snapshot.rules)`.
3. A "Players" list: each participant as `displayName`, `role`, `Ready` or `Setting up`, `Online` or `Offline` (as the old workspace read).
4. A "Fleets" list: each fleet (name and faction, `No faction` when empty) with its ships under it: ship name, class (`Unclassified` when empty) and `Destroyed` when so. A fleet with no ships says `No ships yet`.
5. No hidden information: it shows nothing the old workspace did not (names, classes, destroyed flags); never orders or drafts.

## Tests (7) in `PublicStatusView.test.tsx` (`// @vitest-environment jsdom`, `cleanup` after each)

Build a snapshot object in the test with invented names (a builder with just the fields the view reads, cast the way neighbouring tests do).

1. `test_01_loading_when_there_is_no_snapshot`
2. `test_02_setup_shows_the_name_and_fleet_setup`
3. `test_03_players_show_ready_and_online_state`
4. `test_04_fleets_list_their_ships_with_class_and_destroyed`
5. `test_05_a_fleet_without_ships_says_so`
6. `test_06_battle_over_says_so`
7. `test_07_the_view_has_no_buttons_inputs_or_links`

## Acceptance

Tests 01 to 07 pass; `tsc`, `eslint` clean.

## Not to do

No exit button (the header already shows "Exit Public Display"), no SignalR or API call, no use of `localStorage`.
