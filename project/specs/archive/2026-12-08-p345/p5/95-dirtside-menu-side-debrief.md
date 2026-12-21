# Spec 95 - Dirtside: the game menu, this phone's side, and the debrief (work packages 5.3, 5.5, Phase 2 leftover)

Task: L95
Depends: 94
Locks: groundviews
Verify: src/ForceSignal.Web/src/components/ground/DirtsideView.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideMenu.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssault.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideAssaultFocus.test.tsx src/ForceSignal.Web/src/components/ground/GroundEndAndCode.test.tsx src/ForceSignal.Web/src/components/ground/GroundShellStatus.test.tsx src/ForceSignal.Web/src/components/ground/GroundFeedbackBar.test.tsx src/ForceSignal.Web/src/components/ground/GroundMultiDevice.test.tsx src/ForceSignal.Web/src/components/ground/GroundRosterEdit.test.tsx src/ForceSignal.Web/src/components/ground/GroundSetupOrder.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideSetupBoard.test.tsx src/ForceSignal.Web/src/components/ground/DirtsideActivation.test.tsx src/ForceSignal.Web/src/lib/contentPolicy.test.ts
Requires: src/ForceSignal.Web/src/components/ground/DirtsideMenu.test.tsx

## Goal

Exactly what spec 94 did for StarGrunt, for Dirtside. Read `project/specs/94-stargrunt-menu-side-debrief.md` and `reports/94.md` first and follow them point by point (props, lazy menu and debrief, removal of `Finish Game` / `Leave Game` from the page, side through `groundNextStep`, the debrief in place of the play body).

## Read

- `project/specs/README-p5.md`; spec 94 and its report; reports 81, 82, 85, 86, 87, 91, 93.
- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx`: `groundNextStep({...}, 'platoon')`, `leave()`, `Finish Game` / `Leave Game`, the concluded line, `GroundNextStep`.

## Allowed files

- `src/ForceSignal.Web/src/components/ground/DirtsideView.tsx` (edit); `src/ForceSignal.Web/src/components/ground/DirtsideMenu.test.tsx` (new)
- Existing tests in Verify, only where an assertion is made false by this change and its intent is kept (the report names each).
- `project/specs/reports/95.md`

Must not change: `StarGruntView.tsx`, the new components, `lib/*`, `main.tsx`.

## Behaviour

Same as spec 94, with these differences only:
- The storage key is `dirtsideGameKey`; the debrief and log helpers are `debriefFromDirtside`; the next-step unit word stays `platoon`; `turn.activatingSide` is the activated platoon's side. Dirtside's snapshot has no `firstActivationChooser`.
- The menu's read-only numbers are Dirtside's three summary lines (chit pot, die tables, firer walk), each in warning style where the board's card says `attention`.
- `leave()` here also clears the message (`say('')`) as it does today.

## Tests (11) in `DirtsideMenu.test.tsx`

The same eleven as spec 94 (`test_01` to `test_11`, same titles), written for `DirtsideView`; test 09 asserts units remaining are counted in platoons with an element left.

## Acceptance

Tests 01 to 11 exist and pass; every Verify file passes (changed old tests listed, none weakened); `tsc`, `eslint` clean; no new text names a winner.

## Not to do

No change to `main.tsx`. No StarGrunt. No server call is added or changed.
