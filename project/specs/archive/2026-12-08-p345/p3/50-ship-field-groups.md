# Spec 50 - Split the ship form into four field groups (work package 3.4, part 1)

Task: L50
Depends: none
Locks: shipcard
Verify: src/ForceSignal.Web/src/components/shipFieldGroups.test.tsx src/ForceSignal.Web/src/components/shipFormBounds.test.tsx
Requires: src/ForceSignal.Web/src/components/shipFieldGroups.test.tsx

## Goal

`ShipProfileFields` in `ShipCard.tsx` is one 200-line form. Split it into four exported field groups so the new ship editor (spec 51) can show them one step at a time, and expose two helpers the editor needs. Nothing visible changes in the existing play-phase editor.

## Read

- `project/specs/README.md`: "Territory". `ShipCard.tsx` is shared with another agent's Phase 4 work: **change only what is listed below**, keep the diff small and local, and do not move or reformat anything else.
- `src/ForceSignal.Web/src/components/ShipCard.tsx`: `ShipProfileFields` (search `export function ShipProfileFields`), `ShipEditor` (its `useState<ShipForm>` seed) and `captureShipState`.
- `src/ForceSignal.Web/src/components/shipFormBounds.test.tsx` (must still pass as it is).

## Allowed files

- `src/ForceSignal.Web/src/components/ShipCard.tsx`
- `src/ForceSignal.Web/src/components/shipFieldGroups.test.tsx` (new)
- `project/specs/reports/50.md`

## Behaviour

Add these exports to `ShipCard.tsx`. Each takes the same props as `ShipProfileFields` (`{ form: ShipForm; onChange: (form: ShipForm) => void; rules?: RulesProfile }`) and **returns a fragment** (no wrapper element), so the caller supplies the `.profile-fields` wrapper:

1. `ShipIdentityFields`: the presets strip, Ship name, Class, Ship icon, Points (NPV), Thrust. (Thrust sits here because the step is "identity and drive".)
2. `ShipHullFields`: Hull boxes, Armor boxes, Screens, Firecons, Point defence, Fighter bays, Damage control, and the fighter-group fields (Fighter status, Endurance used, Endurance max, Max range) that show only when `isFighterGroupForm(form)`.
3. `ShipWeaponFields`: the whole weapons editor block (`div.weapon-editor`) as it is now.
4. `ShipStartFields`: Start velocity, Course, Position X, Position Y.

Move the existing JSX, labels, `title` attributes, clamps and comments into these four **unchanged** (same label text, same `min`/`max`, same `wholeNumberFrom`/`numberFrom` calls). `ShipProfileFields` becomes `<div className="profile-fields"><ShipIdentityFields .../><ShipStartFields .../><ShipHullFields .../><ShipWeaponFields .../></div>` with the same props passed through. Field order inside the old form changes slightly (Points and Thrust come with identity); that is accepted.

Also export:

- `shipFormFromShip(ship: Ship): ShipForm`: the object `ShipEditor` currently builds inside its `useState` initialiser, moved out into this function (same field mapping, `fleetName: ''`, `faction: ''`, `fleetColor: '#47f1ff'`, weapons default to one `newWeaponMount()` when the ship has none). `ShipEditor` calls it: `useState<ShipForm>(() => shipFormFromShip(ship))`.
- `captureShipState` (already exists; add `export`, no other change).

No new numbers, no default values for rules. Do not touch any other component in the file.

## Tests (8), `shipFieldGroups.test.tsx` (jsdom; titles `test_NN_...`)

1. `test_01_the_identity_group_has_name_class_icon_points_thrust_and_the_presets`
2. `test_02_the_hull_group_has_hull_armor_screens_firecons_point_defence_bays_and_damage_control`
3. `test_03_fighter_group_fields_show_only_for_a_fighter_group_form`: use an icon key or form flag that `isFighterGroupForm` accepts (read it).
4. `test_04_the_weapon_group_adds_and_removes_a_mount`
5. `test_05_the_start_group_has_velocity_course_and_both_positions`
6. `test_06_a_group_change_calls_on_change_with_the_whole_form_merged`
7. `test_07_the_full_form_still_shows_every_label_the_four_groups_show`
8. `test_08_shipFormFromShip_maps_the_ship_and_defaults_one_blank_mount_when_it_has_none`, and `captureShipState` differs when `currentVelocity` differs.

## Acceptance

Tests 01 to 08 pass; `shipFormBounds.test.tsx`, `contentPolicy.render.test.tsx` and `src/main.test.tsx` still pass (the last only if it runs in under 2 minutes; otherwise name the one test file that exercises `ShipEditor` and run that); `tsc`, `eslint` clean; the diff to `ShipCard.tsx` is the split plus the two helpers.
