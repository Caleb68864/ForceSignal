# Spec 77 - Remove the play code the old workspace no longer reaches (work packages 4.1 to 4.5)

Task: L77
Depends: 76
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.play.test.tsx src/ForceSignal.Web/src/main.debrief.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx
Requires: project/specs/p4/reports/77.md

## Goal

After specs 72 and 73 the old workspace in `main.tsx` is reached only in **FleetSetup** (Phase 3 replaces it wholesale
in another worktree). Everything in it that exists only for play is dead: it still ships in the entry chunk, and it
makes the file harder for Phase 3 to rebase over. Remove exactly that, and nothing else.

## Read

- `project/specs/p4/README.md`: "Not ours" (Phase 3 owns the setup part of `main.tsx`: do **not** touch it).
- `project/specs/p4/reports/72.md`, `73.md`.
- `src/ForceSignal.Web/src/main.tsx`: the old workspace (`<div className="workspace" ...>`), the ship card inside `ship-grid`, `shipCardMode`, `cardPhaseKey`/`applyCardPhase`, the `FleetOrdersTable` lazy import and block, the `BattleOverPanel` import and block.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit: deletions and the imports they orphan)
- `src/ForceSignal.Web/src/components/BattleOverPanel.tsx` (delete it: write the report line `deleted BattleOverPanel.tsx`; if you cannot delete files, empty the export and say so)
- `project/specs/p4/reports/77.md`

Must not change: tests (unless a test imports a removed name: then the smallest edit and a report line), `components/setup/*`, `style.css` (its `.battle-over` rules stay; say so in "Needs from others").

## Behaviour

Delete, in `main.tsx`:

1. The `BattleOverPanel` import and its `snapshot?.battleOver ? ... : null` block.
2. The `FleetOrdersTable` lazy import and its block in the old workspace (the play screen owns it).
3. Inside the old ship card, every block guarded by `showPlayControls` (the helm module, the order form with Lock/Reveal, the Fire console, the Damage section, and the card tabs `Helm`/`Fire`/`Damage`), and the `showPlayControls` / `cardMode` / `shipThrust` / `maxTurn` / `firingDraft` values that only they used. In FleetSetup `showPlayControls` was always false, so nothing visible changes there. Keep: the header, alerts, `card-actions` (Focus, Edit Stats, Duplicate, Remove, Repair All only if still reachable in FleetSetup: it is not, so remove it), `ShipEditor`, readouts, the `Damage report` block for other players' ships if it is reachable in FleetSetup (it is: keep it), footer, result line.
4. `shipCardMode` state, `setShipCardMode`, `cardPhaseKey`, `applyCardPhase` and its effect (the play screen does this now). The FleetSetup path never used them.
5. Imports, helpers and handlers that become unused (`tsc` with unused locals as errors tells you): for example `CourseCompass`, `FiringConsole`, `DamageControl`, `DamageControlPanel`, `plotAtFullThrust`, `firingDraftFor` callers. A handler still used by the play branch (`commit`, `reveal`, `fireWeapon`, `updateDamage`, `plotAtFullThrust`...) **stays**.
6. Nothing else. In particular leave `activeView`, the `view-tabs` nav, `PlayMap`/log views and the setup workflow where they are: they are FleetSetup's until Phase 3.

If a deletion would orphan something Phase 3 plausibly uses, leave it and list it under "Needs from others".

## Tests

No new numbered tests. `tsc` and `eslint` with unused locals as errors are the check, and every Verify test still passes.

## Acceptance

`main.tsx` is smaller by the removed blocks (give the line counts before and after); every Verify file passes; `tsc`, `eslint` clean; `BattleOverPanel.tsx` is gone and nothing imports it.

## Not to do

Do not edit the setup workflow, `tableRulesPoints`, the fleet controls, the ship editor wiring or `style.css`. Do not rename anything.
