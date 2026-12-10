# Luna spec queue, 2026-12-08: workflow redesign, Phase 3 (the Full Thrust setup board)

Written 2026-12-08 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree
`/home/caleb/Projects/ForceSignal-p3`, branch `luna/2026-12-08-redesign-p3`, from `origin/master` at `bcdb5d8`
(PR #32, Phases 0, 1 and 2). Run it with
`python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-p3 --jobs 5`.

The source of the work is the UX review in `project/specs/reference/PROPOSAL.md` (section 8 is the phased plan,
section 4.2 the navigation model, section 4.3 the back/edit/undo table). This queue is **Phase 3, work packages
3.1 to 3.6**, plus two Phase 2 leftovers (the AppHeader design pass and the dead CSS). It changes no server code.
The Phase 2 queue is in `archive/2026-12-08-p2/` with its reports; Phase 0+1 is in `archive/2026-12-07/`.

**What Phase 3 is.** While a Full Thrust match is in `FleetSetup`, the old one-page "Match console" (a folded
"Table, rules and points" block, the fleet setup workflow, the shipyard form) is replaced by the **setup board**:
one short screen with four cards (Rules numbers, Table and points, Your force, Players). Each card shows its
state and opens a **full-screen sheet** (Numbers, Table and points, Fleet, and the ship editor in four steps)
that returns to the board. The bottom action bar carries Ready, Not ready and (host, everyone ready) Start battle
with a line saying what it locks. Every other phase keeps its existing body in `main.tsx` (Phases 4 and 5 are being
built in other worktrees and replace those bodies; **do not touch them**).

## Decisions (owner; do not revisit)

- **D1** the host presses Start battle (already built). **D9** a zero-number ship (hull 0, or thrust 0 with no
  weapons) gets a **warning on the board and never blocks Start battle**. The ship profile locks at the first
  locked order; the rules numbers and table lock at Start battle.
- **Content policy.** No rules number is shipped or defaulted: no default hull, thrust, die faces, ranges, table
  sizes in new code. Fixtures use obviously invented values, with a comment. A blank field stays blank.
- D6 (one-line legal notice), D7, D8: not in this queue.

## Territory (other agents are building Phases 4 and 5 at the same time)

Yours: `src/components/setup/` (new), `lib/setupStatus.ts` (new), `src/test/setupFixtures.ts` (new), the setup part
of `main.tsx`, `lib/screen.ts` and `lib/useHashRoute.ts` (setup routes only), `lib/nextStep.ts` and `lib/barModel.ts`
(setup wording and the Start battle line), `ShipCard.tsx` (field groups only), `RulesProfileEditor.tsx` (one prop),
`AppHeader.*`, the dead CSS in `style.css`, and `e2e-ground/setupBoard.spec.ts`.
**Not yours:** `components/play/`, `DebriefScreen`, `BattleOverPanel`, `components/ground/`, `StarGruntView`,
`DirtsideView`, `lib/groundShare.ts`, the ground libs. Whoever merges second rebases.

## Queue

`Locks: maintsx` serialises everything that edits `main.tsx` or a `main*.test.tsx`. `Locks: shipcard` serialises
edits to `components/ShipCard.tsx`. A spec with no lock creates its own new files.

| Spec | Task | WP | Depends | Locks |
|---|---|---|---|---|
| 46 setup-status-lib | `lib/setupStatus.ts` + test, `src/test/setupFixtures.ts` | 3.1 | none | none |
| 47 route-subpaths | `screen.ts` setup sheets and ship sub-route; `useHashRoute` `openPath`, `up` | 3.1 | none | none |
| 48 sheet-and-board | `setup/SetupSheet.tsx`, `setup/SetupBoard.tsx` + css + tests | 3.1 | 46 | none |
| 49 numbers-and-table-sheets | `setup/NumbersSheet.tsx`, `setup/TablePointsSheet.tsx`; editor `defaultOpen` | 3.2 | 48 | none |
| 50 ship-field-groups | `ShipCard.tsx`: four field groups, `shipFormFromShip`, exports | 3.4 | none | shipcard |
| 51 ship-editor-steps | `setup/ShipEditor.tsx` (four steps) + css + test | 3.4 | 48, 50 | none |
| 52 fleet-screen | `setup/FleetScreen.tsx` + css + test | 3.3 | 46, 48 | none |
| 53 setup-screen | `setup/SetupScreen.tsx` (board, routes, lazy sheets) + test | 3.1-3.4 | 47, 49, 51, 52 | none |
| 54 nextstep-board-wording | `nextStep.ts` setup wording, `startLockLine`; `barModel` hint | 3.5 | none | none |
| 55 main-setup-wiring | `main.tsx`: render `SetupScreen`, adapters, remove the old setup JSX and state, bar | 3.1-3.5 | 53, 54 | maintsx |
| 56 main-tests-migrate | migrate `main*.test.tsx` off the old setup UI | 3.1-3.5 | 55 | maintsx |
| 57 header-and-css-cleanup | AppHeader one row at 390 px; delete dead `.topbar`, `.side`, banner CSS | Phase 2 | none | none |
| 58 e2e-setup-board | `e2e-ground/setupBoard.spec.ts` | 3.6 | 55 | none |
| 59 e2e-and-smoke-migrate | update `setupDoors`, `phoneLayout`, other e2e and `scripts/*.py` to the board | 3.6 | 55 | none |
| 99 final-gate | complete suites, bundle, roadmap | all | all (After: all) | none |

## File ownership

| File or folder | Owner(s), in order |
|---|---|
| `lib/setupStatus.ts` (+ test), `src/test/setupFixtures.ts` | 46 |
| `lib/screen.ts`, `lib/useHashRoute.ts` and their tests | 47 |
| `components/setup/SetupSheet.*`, `SetupBoard.*`, `components/setup/types.ts` | 48 |
| `components/setup/NumbersSheet.*`, `TablePointsSheet.*`; `components/RulesProfileEditor.tsx` (+ its test) | 49 |
| `components/ShipCard.tsx`, `components/shipFormBounds.test.tsx` | 50 |
| `components/setup/ShipEditor.*` | 51 |
| `components/setup/FleetScreen.*` | 52 |
| `components/setup/SetupScreen.*` | 53 |
| `lib/nextStep.ts`, `lib/barModel.ts` and their tests | 54 |
| `main.tsx`, `main.setup.test.tsx` (new) | 55 |
| existing `main*.test.tsx` | 56 (55 may add only `main.setup.test.tsx`) |
| `components/AppHeader.*`, `style.css` | 57 |
| `e2e-ground/setupBoard.spec.ts` | 58 |
| other `e2e-ground/*`, `scripts/*.py` | 59 |
| `docs/roadmap.md` | 99 only |
| `project/specs/reports/NN.md` | spec NN |
| `package.json`, `scripts/check-bundle-budget.mjs`, the runner files, `_PREAMBLE.md`, this file, the specs, `reference/` | not edited by any agent |

## Binding names

All paths are under `src/ForceSignal.Web/src/`. Imports of local files carry their extension. Types named here
beat anything you would invent.

### `lib/setupStatus.ts` (spec 46)

```ts
export type SetupCardId = 'rules' | 'table' | 'force' | 'players';
/** todo: I must act. done: complete, and I can still change it. locked: complete, and only the host can change it
 *  (I am a guest). waiting: it needs something from someone else. */
export type SetupCardState = 'todo' | 'done' | 'locked' | 'waiting';
export type SetupCard = { id: SetupCardId; title: string; state: SetupCardState; summary: string; warnings: string[] };
export type SetupPlayer = { id: string; name: string; role: string; isMe: boolean; ready: boolean; online: boolean; shipCount: number; points: number };
export type SetupStatus = { cards: SetupCard[]; players: SetupPlayer[]; warnings: string[]; isHost: boolean; ready: boolean };
export function setupStatus(snapshot: MatchSnapshot, meId: string): SetupStatus;
export function shipSetupWarnings(ship: Ship): string[];
```

`cards` always holds exactly four entries in the order rules, table, force, players, with titles `Rules numbers`,
`Table and points`, `Your force`, `Players`. `warnings` is every card's warnings, in card order, without repeats.
Warning wording is in spec 46.

### `src/test/setupFixtures.ts` (spec 46)

```ts
export function makeParticipant(over?: Partial<Participant>): Participant;
export function makeShip(over?: Partial<Ship>): Ship;
export function makeFleet(over?: Partial<Fleet>): Fleet;
export function makeSnapshot(over?: Partial<MatchSnapshot>): MatchSnapshot;
export const inventedRules: RulesProfile;        // obviously invented numbers; comment says so
```

`makeSnapshot()` is a two-player `FleetSetup` match: participant `p1` (role `Owner`, name `Host`) and `p2` (role
`Player`, name `Guest`), no ships, no fleets, `pointsLimit` 0, table sizes invented, rules `inventedRules`.
`makeShip` gives a ship with every required field present and hull and thrust non-zero (invented), one beam
weapon, `pointsValue` 10.

### `lib/screen.ts` and `lib/useHashRoute.ts` (spec 47)

`sheetsFor('setup')` becomes `['menu', 'help', 'numbers', 'table', 'fleet']`. The other screens are unchanged.
`resolveRoute('setup', '#/setup/fleet/ship/<id>')` is `['setup', 'fleet', 'ship', '<id>']` for any non-empty
`<id>` (the word `new` means a ship that does not exist yet). `ship` is valid only under `fleet` on `setup`.
Every other deeper path falls back as before. `HashRoute` gains:

```ts
openPath: (rest: string[]) => void;   // rest is everything after the screen, e.g. ['fleet', 'ship', id]; always pushes a history entry; ignored when resolveRoute would not accept it
up: () => void;                       // one level toward the screen root; at a sheet root it closes the sheet
```

`closeSheet` closes every level the app pushed (`history.go(-n)`) or replaces the hash with the screen root.

### `components/setup/*` (specs 48 to 53)

```ts
// SetupSheet.tsx (48): the full-screen frame every setup sheet uses.
export function SetupSheet(props: { title: string; onClose: () => void; closeLabel?: string; children: ReactNode; footer?: ReactNode }): ReactElement;
// SetupBoard.tsx (48)
export type BoardTarget = 'numbers' | 'table' | 'fleet';
export function SetupBoard(props: { status: SetupStatus; onOpen: (target: BoardTarget) => void }): ReactElement;
// NumbersSheet.tsx (49)
export function NumbersSheet(props: { rules: RulesProfile; isHost: boolean; hostName: string; onApply: (rules: RulesProfile) => Promise<string | null>; onClose: () => void }): ReactElement;
// TablePointsSheet.tsx (49)
export function TablePointsSheet(props: { width: number; depth: number; pointsLimit: number; myPoints: number; isHost: boolean; onSaveTable: (width: number, depth: number) => Promise<string | null>; onSavePoints: (limit: number) => Promise<string | null>; onClose: () => void }): ReactElement;
// ShipEditor.tsx (51)
export function ShipEditor(props: { ship: Ship | null; fleets: Fleet[]; rules?: RulesProfile; seed: ShipForm; onSave: (form: ShipForm, fleetId: string | null) => Promise<string | null>; onClose: () => void }): ReactElement;
// FleetScreen.tsx (52)
export function FleetScreen(props: { ships: Ship[]; fleets: Fleet[]; pointsLimit: number; library: SavedFleet[]; actions: FleetActions; onAddShip: () => void; onEditShip: (ship: Ship) => void; onClose: () => void }): ReactElement;
// types.ts (48): types only
export type SetupResult = string | null;     // null: it worked. A string is the refusal sentence to show.
export type FleetActions = {
  duplicateShip: (ship: Ship) => Promise<SetupResult>;
  removeShip: (ship: Ship) => Promise<SetupResult>;
  createFleet: (input: { name: string; faction: string; fleetColor: string }) => Promise<SetupResult>;
  renameFleet: (fleet: Fleet, input: { name: string; faction: string }) => Promise<SetupResult>;
  removeFleet: (fleet: Fleet) => Promise<SetupResult>;
  importFleet: (file: File) => Promise<SetupResult>;
  exportFleet: (fleet: Fleet, format: 'json' | 'csv') => void;
  saveFleetToLibrary: (fleet: Fleet) => void;
  bringLibraryFleet: (entry: SavedFleet) => Promise<SetupResult>;
  removeLibraryFleet: (entry: SavedFleet) => void;
};
export type SetupActions = FleetActions & {
  applyRules: (rules: RulesProfile) => Promise<SetupResult>;
  saveTable: (width: number, depth: number) => Promise<SetupResult>;
  savePointsLimit: (limit: number) => Promise<SetupResult>;
  saveShip: (ship: Ship | null, form: ShipForm, fleetId: string | null) => Promise<SetupResult>;
};
// SetupScreen.tsx (53): the board plus whichever sheet the route names.
export function SetupScreen(props: {
  snapshot: MatchSnapshot; meId: string; path: string[]; seed: ShipForm; library: SavedFleet[]; actions: SetupActions;
  openPath: (rest: string[]) => void; up: () => void; closeSheet: () => void;
}): ReactElement;
```

`SetupScreen` is the **only** setup module `main.tsx` imports, and it imports it with `lazy(...)`; it imports the
sheets with `lazy(...)` too.

Sheet and screen text (tests and e2e look for these exact strings):

| Where | Text |
|---|---|
| Board region | `<section aria-label="Setup board">` |
| Board card open buttons | `Enter numbers` / `Edit numbers` / `View numbers`; `Edit table and points` / `View table and points`; `Add ships` / `Edit your force` |
| Sheet titles (`h2`) | `Rules numbers`, `Table and points`, `Your force`, and `Add ship` / `Edit ship` |
| Sheet close button | `aria-label` `Back to the board` (ship editor: `Back to your force`) |
| Guest notice in Numbers and Table sheets | `The host sets these.` |
| Ship editor steps | `Identity and drive`, `Hull and systems`, `Weapons`, `Start position`; buttons `Back`, `Next`, `Save ship` |
| Discard confirm | `Discard your changes to this ship?` |
| Remove ship confirm (unchanged) | `Remove <name> from your fleet? This cannot be undone.` |
| Remove fleet confirm (unchanged) | `Remove <fleet> and its <n> ship(s)? This cannot be undone.` |
| Fleet transfer section | `<details>` with summary `Bring or save a fleet`; buttons `Export JSON`, `Export CSV`, `Save Fleet To Library`, `Import Fleet`, library rows `Bring` and `Remove` |

### Bar wording (spec 54) and wiring (spec 55)

`MatchCommands` gains `startLockLine: string | null`: set only when `start` is `'primary'` or `'secondary'`; the text
is exactly `Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.`
`BarModel.hint` is that line when `start` is `primary` (a blocked start keeps `startBlocker`).

## Test tooling

Baseline at `bcdb5d8`: `npm test` in `src/ForceSignal.Web` (tsc, eslint, vitest) passes; see the final gate for the
count. Web bundle: entry **146.6 of 147 kB** gzip, lazy 164 (`npm run build && npm run check:bundle`). The entry has
almost no headroom: **everything new is lazy** (`SetupScreen` and every sheet), and the old setup JSX leaving
`main.tsx` should net the entry down. Do not edit `scripts/check-bundle-budget.mjs`.

## What can and cannot run here

Playwright (`e2e-ground/*`, `scripts/*.py`) needs a running API, the Vite dev server and Chromium; **no spec in this
queue can run it**. Specs 58 and 59 write or update those files from reading the code; the owner's agent runs them
afterwards and fixes what real browsers show. Say so in the reports.
