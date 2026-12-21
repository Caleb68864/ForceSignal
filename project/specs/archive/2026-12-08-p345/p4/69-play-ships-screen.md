# Spec 69 - The Ships screen (work package 4.4)

Task: L69
Depends: none
Verify: src/ForceSignal.Web/src/components/play/ShipsScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/play/ShipsScreen.tsx src/ForceSignal.Web/src/components/play/ShipsScreen.css src/ForceSignal.Web/src/components/play/ShipsScreen.test.tsx

## Goal

Own ships first, then the opponent's. A ship's card shows its state, its damage and (own ships) damage entry with the
existing single-slot Undo Damage; the ship's profile is shown read-only, because profiles lock once play starts.
This spec **moves** the damage and record parts of today's ship card into a component. The helm and fire parts have
their own screens.

## Read

- `project/specs/p4/README.md`: "Binding names / Play components" (`ShipsScreenProps`), "Markup that existing tests and e2e rely on".
- `src/ForceSignal.Web/src/main.tsx`: the `ship-grid` block (search `ship-grid`): `article.ship-card` header, `.ship-alerts`, `.card-actions` (Focus), `.ship-readouts`, the `damage-grid` for own ships (`DamageControl` rows, the quick actions: Repair, Firecon Hit, Drive Hit, Weapon Hit, Systems Up, Destroy with its `window.confirm`, Undo Damage; and `DamageControlPanel` in `OrderEntry`/`OrdersLocked`), the `Damage report` (`DamageMeter`s and the privacy line) for others' ships, the `footer`, the `Moves to V` result line.
- `src/ForceSignal.Web/src/components/ShipCard.tsx`: `DamageControl`, `DamageMeter`, `DamageControlPanel`.
- `src/ForceSignal.Web/src/lib/rules.ts`: `focusedFirstShips`. `src/ForceSignal.Web/src/lib/playStarted.ts`: `shipProfilesLocked`.
- `src/ForceSignal.Web/e2e-ground/fullThrustLayout.spec.ts` (the first test reads `article.ship-card.compact`, `.ship-alerts span`, `.card-actions button` heights).

## Allowed files

- `src/ForceSignal.Web/src/components/play/ShipsScreen.tsx` (new), `ShipsScreen.css` (new), `ShipsScreen.test.tsx` (new)
- `project/specs/p4/reports/69.md`

Must not change: `ShipCard.tsx`, `main.tsx`, `style.css`, `e2e-ground/*`.

## Behaviour

`ShipsScreen(props: ShipsScreenProps)` renders `<section class="ships-screen" aria-label="Ships">`:

1. Two groups, each with a small heading: `Your ships` (ships whose id is in `ownedShipIds`; **none** in public mode, i.e. when `visibleOwnedShipIds` is empty they are shown as the opponent group) and `Opposing ships`. A group with no ships is omitted. Order inside the group: `focusedFirstShips(ships, focusShipId, firstOwnId, ownedShipIds)` as today, or snapshot order if that helper does not fit; say which.
2. Each ship is `<article class="ship-card [focused] [compact]">`. **Same markup and class names as the existing card** for: `.ship-header` (Ship record label, name, `className ?? 'Unclassified'` and `Thrust N`, and the `Operational` / `Destroyed` state), `.ship-alerts` (the same chips and wording, including `Orders locked` / `Awaiting orders` only in `OrderEntry`, `OrdersLocked`, `Reveal`), `.ship-readouts` (Velocity, Course, Screens, Pos; **drop** the `Next` readout: it belongs to plotting), the `footer` (`Locked`/`Unlocked`, `Revealed`/`Hidden`, `Failed`), and the `Moves to V{n}, C{n}` line when a movement result exists.
3. The focused ship (or, when none is focused, the first own ship) is **expanded**; every other ship is `.compact` (header, alerts, a `Focus` button inside `.card-actions`, nothing else). `Focus` calls `onFocusShip(ship.id)`; the focused card's button reads `Focused` and is disabled.
4. **Own ship, expanded** (`visibleOwnedShipIds` has it): the damage entry: `<div class="damage-grid card-module" aria-label="{name} damage controls">` with the same `DamageControl` rows (Hull, Armor, Firecon, Drive, Weapons) and quick actions as today, wired to props: a `DamageControl` change -> `onDamage(ship, { field: value })` with the same field names the old code uses; `Repair` (only in `OrderEntry`/`OrdersLocked`) -> `onRepairAll(ship)`; `Firecon Hit` / `Drive Hit` / `Weapon Hit` / `Systems Up` -> `onDamage` with the same patches as the old code; `Destroy` keeps its `window.confirm(\`Mark ${ship.name} destroyed? This fills its hull damage.\`)` then `onDamage(ship, { hullDamage: ship.hullMax })`; `Undo Damage` (`disabled={!damageUndoLabel || busy}`; show the label as its `title`) -> `onUndoDamage`. In `OrderEntry`/`OrdersLocked`, `DamageControlPanel` with `onRepair={(jobs) => onAttemptRepairs(ship, jobs)}`. All buttons `disabled={busy}` as before. A destroyed ship shows only the damage record (as today).
5. **Opposing ship, expanded**: the `Damage report` block exactly as today (`DamageMeter` rows, and the line `Opponent order remains hidden until reveal.` under the same condition).
6. **Profile, read-only**: for every expanded card, `<details class="ship-profile"><summary>Profile</summary>...` listing from the snapshot only: class, thrust rating, hull, armor, screens, fire control, point defense systems, fighter bays, damage control parties when present, points value, and each weapon (`name`, `attackDice`D, `maxRange`, arcs joined). Whatever the ship does not have is simply left out; never print a default. Under the summary line add `Profiles are locked once play starts.` No editing control anywhere in it.
7. No helm, no fire controls, no Lock / Reveal here.

## Tests (12) in `ShipsScreen.test.tsx` (`// @vitest-environment jsdom`)

Invented fixture ships and snapshot (comment says so); `vi.spyOn(window, 'confirm')` where needed.

1. `test_01_own_ships_come_first_with_headings`
2. `test_02_public_mode_shows_every_ship_as_opposing`
3. `test_03_only_the_focused_card_is_expanded`: `article.ship-card.compact` count, and the expanded card has `.damage-grid`.
4. `test_04_focus_button`: compact card `Focus` calls `onFocusShip`; the focused one reads `Focused` and is disabled.
5. `test_05_card_markup_the_e2e_relies_on`: `.ship-alerts span`, `.card-actions button`, `.ship-readouts`, `footer` exist on a compact own card.
6. `test_06_damage_buttons_call_onDamage`: Firecon Hit and a `DamageControl` increment.
7. `test_07_destroy_asks_first`: declined confirm -> no call; accepted -> `onDamage(ship, { hullDamage: hullMax })`.
8. `test_08_undo_damage_follows_the_undo_label`: disabled without a label, enabled with one, calls `onUndoDamage`.
9. `test_09_repair_is_offered_between_turns_only`: `Repair` and the repair panel in `OrderEntry`, absent in `Firing`.
10. `test_10_opposing_ship_gets_a_read_only_report`: `Damage report`, meters, no `.damage-grid`, the hidden-order line in `OrderEntry` for an unrevealed order.
11. `test_11_profile_is_read_only_and_leaves_out_what_is_missing`: weapons listed; no inputs or edit buttons inside `.ship-profile`; a ship without point defense shows no point-defense line.
12. `test_12_a_destroyed_ship_shows_only_its_damage_record`

## Acceptance

Tests 01 to 12 pass; `tsc`, `eslint` clean.

## Not to do

Do not edit or delete the old card in `main.tsx` (spec 77 does). No new rule or default. No edit control for a ship profile.
