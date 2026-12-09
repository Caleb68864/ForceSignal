# Spec 70 - The play screen: bottom tabs (work package 4.1)

Task: L70
Depends: 60, 67, 68, 69
Verify: src/ForceSignal.Web/src/components/play/PlayScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/play/PlayScreen.tsx src/ForceSignal.Web/src/components/play/PlayScreen.css src/ForceSignal.Web/src/components/play/PlayScreen.test.tsx

## Goal

One component lays out the play screen: the active tab's content, and four bottom tabs (the phase tab, Play Map,
Ships, Log) fixed under the Phase 2 action bar. The phase tab is selected on every phase change. This component is the
lazy chunk the app loads when play starts; it owns the three screens of specs 67 to 69.

## Read

- `project/specs/p4/README.md`: "Screens and tabs", "Binding names / Play components" (`PlayScreenProps`), "Markup that existing tests and e2e rely on".
- `src/ForceSignal.Web/src/lib/playTabs.ts` (spec 60), `components/play/OrdersScreen.tsx`, `FireScreen.tsx`, `ShipsScreen.tsx` (specs 67 to 69: their prop types).
- `src/ForceSignal.Web/src/components/ActionBar.css` (the bar is `position: fixed; bottom: 0; z-index: 30`; its notice is positioned above it) and `AppHeader.css`.
- `src/ForceSignal.Web/src/main.tsx`: the old `view-tabs` nav and the `activeView` map effect.

## Allowed files

- `src/ForceSignal.Web/src/components/play/PlayScreen.tsx` (new), `PlayScreen.css` (new), `PlayScreen.test.tsx` (new)
- `project/specs/p4/reports/70.md`

Must not change: the three screens, `main.tsx`, `style.css`, `ActionBar.css`.

## Behaviour

`PlayScreen(props: PlayScreenProps)`:

1. Renders `<div class="play-screen" data-tab="{tab}">` holding, in order: the active tab's panel, then `<nav class="view-tabs play-tabs" aria-label="Battle views">` with four `<button type="button">` in `playTabOrder`, named by `playTabLabel(tab, snapshot.phase)`, the active one with `class="active"` and `aria-current="page"`.
2. **Tab state**: `const key = playPhaseKey(snapshot, meId)`; keep `{ key, tab }` in state, initially `{ key, tab: 'phase' }`; during render, when the stored key differs from `key`, set state to `{ key, tab: tabAfterChange(tab, storedKey, key) }` (the derived-state pattern; no effect). Clicking a tab sets the tab and keeps the key.
3. **Panels** (only the active one is mounted): `phase` -> `phaseTabKind(snapshot.phase) === 'fire'` ? `<FireScreen {...fire} />` : the `checklist` node, then `<OrdersScreen {...orders} />`; `map` -> `props.map` inside `<div class="play-panel play-map-panel">`; `ships` -> `<ShipsScreen {...ships} />`; `log` -> `props.log`.
4. **Stacking**. `PlayScreen.css` makes the tab bar `position: fixed; left: 0; right: 0; bottom: 0; height: var(--play-tabs-height)` with `--play-tabs-height: 52px` declared on `.play-screen`, `z-index: 31`, `padding-bottom: env(safe-area-inset-bottom)` (add it to the height with `calc`), a top border `var(--line)`, background `var(--panel)`, four equal columns, each button at least 44 px high with `var(--amber)` for the active one. It lifts the action bar: `.shell[data-screen="play"] .next-step.action-bar { bottom: var(--play-tabs-height-total, 52px); }` and gives the screen bottom padding so nothing hides behind the two bars: `.play-screen { padding-bottom: calc(var(--sticky-clearance, 96px) + var(--play-tabs-height-total, 52px)); }`. Define `--play-tabs-height-total` on `:root`-level selector `.shell[data-screen="play"]` as `calc(52px + env(safe-area-inset-bottom))`. Print: hide the tab bar.
5. Mobile first at 390 px; at 720 px and wider the content may be centred with a max width (use the width the other screens use) but the bars stay full width.
6. The component imports its three screens statically (the app lazy-loads `PlayScreen` as a whole); it imports no map or Pixi module.

## Tests (9) in `PlayScreen.test.tsx` (`// @vitest-environment jsdom`)

Render with invented `OrdersScreenProps` / `FireScreenProps` / `ShipsScreenProps` objects (vi.fn callbacks) and plain `<div>` nodes for `map`, `log`, `checklist`.

1. `test_01_four_tabs_in_order_named_for_the_phase`: `Orders, Play Map, Ships, Log` in `OrderEntry`; `Fire, Play Map, Ships, Log` in `Firing`.
2. `test_02_the_phase_tab_is_selected_first`: `aria-current="page"` on the first; the Orders screen is on screen with the checklist before it.
3. `test_03_firing_shows_the_fire_screen`
4. `test_04_choosing_a_tab_swaps_the_panel`: Play Map -> the `map` node is on screen and the orders screen is not; Ships and Log likewise.
5. `test_05_the_players_tab_survives_a_rerender_in_the_same_phase`: rerender with a changed `snapshot.version` only.
6. `test_06_a_new_phase_selects_the_phase_tab`: on Ships, rerender with the next phase -> the phase tab.
7. `test_07_the_firing_turn_passing_to_me_selects_the_phase_tab`: on Map during `Firing` with `firingParticipantId` the other player; rerender with it set to me -> the Fire tab.
8. `test_08_a_new_turn_selects_the_phase_tab`
9. `test_09_only_the_active_panel_is_mounted`: the Ships screen's heading is absent while on the Log tab.

## Acceptance

Tests 01 to 09 pass; `tsc`, `eslint` clean.

## Not to do

No server call, no storage, no hash route. Do not import `PlayMap`, `BattleLog` or `map/pixi` (they arrive as nodes).
