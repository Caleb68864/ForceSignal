# Luna spec queue, 2026-12-08: workflow redesign, Phase 4 (Full Thrust play screens)

Written 2026-12-08 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree
`/home/caleb/Projects/ForceSignal-p4`, branch `luna/2026-12-08-redesign-p4`, from `origin/master` at `bcdb5d8`
(PR #32, Phases 0 to 2). Run it with
`python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-p4 --specs /home/caleb/Projects/ForceSignal-p4/project/specs/p4 --jobs 5`.

The source of the work is `project/specs/reference/PROPOSAL.md` (section 8, Phase 4 table, **WP 4.1 to 4.5**; section 4.2
navigation; section 4.3 back/edit/undo). This queue is those five work packages and nothing else. It changes no
server code. Spec numbers are 60 to 78 and 98 so they never collide with the Phase 2 files (32 to 45, 99) or Phase 3
(46 and up) in `project/specs/`.

**What Phase 4 is.** When the Full Thrust `screenFor` says `play`, the player sees a **play screen**: a phase tab
(Orders while plotting and revealing, Fire while firing), Play Map, Ships and Log as **bottom tabs**, the Phase 2
action bar just above them. The phase tab is selected on every phase change. When it says `debrief`, the player sees
a **debrief screen** with totals, export, snapshot, Home and **Play again**. The screen bodies are new components
under `components/play/` and `components/DebriefScreen.tsx`; `main.tsx` only assembles their props.

## Decisions (owner; do not revisit)

- **D3** (built in Phase 1): reveal is automatic, movement resolves when the last order is revealed, and either player
  may advance once firing is finished. **Ending firing early stays host only** (the game menu's Advance Turn, with its
  confirmation). Phase 4 does not change any of it.
- **A shot is not undoable.** There is no undo control for a shot anywhere. The existing single-slot **damage undo**
  stays (Ships screen, game menu).
- **Debrief reports what happened and says the rulebook decides.** The app never computes a winner. It shows the
  server's own `battleOver.message` (a fact: "X has no ships left" or "The host ended the battle") and counts.
- **No rule numbers are shipped or defaulted.** Nothing in this queue adds a number a rulebook would supply.
- **Play again** (WP 4.5) re-adds this player's fleets **at their original profiles with no damage state**, into a new
  match with the same rules profile, table and points limit. The old match is left as it is.

Standing from earlier: D1 host starts the battle; D4 return to setup before the first locked order; D6 legal notice;
D8 no ground undo; D9 zero-number ships warn and never block.

## Not ours (other agents are working on these right now, in other worktrees)

- **Phase 3 (setup board):** `components/setup/*`, `lib/setupStatus.ts`, the setup part of `main.tsx` (the FleetSetup
  workspace, `tableRulesPoints`, the ship editor wiring), the old `.topbar` and banner rules in `style.css`, the
  `AppHeader` layout, `scripts/two-player-smoke.py`'s setup steps, `e2e-ground/setupBoard.spec.ts`.
- **Phase 5 (ground games):** `components/ground/*`, `StarGruntView`, `DirtsideView`, the ground libs, the ground
  debrief. Do not touch `lib/screen.ts` ground rules.
- **Ours:** `components/play/*` (new), `components/DebriefScreen.tsx` (Full Thrust only; new),
  `lib/play*.ts`, `lib/ordersModel.ts`, `lib/fireModel.ts`, `lib/rematch.ts`, `lib/debriefModel.ts`,
  `components/BattleOverPanel.tsx` (deleted at the end), the play part of `main.tsx`, and the play additions in
  `lib/nextStep.ts` / `lib/barModel.ts`.
- `style.css` is not edited by this queue: each new component brings its own `.css`.

## Screens and tabs

`screenFor` is unchanged (Phase 2): `FleetSetup` -> `setup`; `battleOver` -> `debrief`; any other phase -> `play`.
`main.tsx` keeps rendering the **old workspace** for `setup` (Phase 3 replaces it) and renders the new play screen
for `play` and the new debrief screen for `debrief`.

**PlayScreen layout** (390 px wide phone first): header (existing) -> content of the active tab -> the action bar
(existing, lifted by the tab bar's height) -> the tab bar fixed at the very bottom:

```
 [ Orders | Fire ]   [ Play Map ]   [ Ships ]   [ Log ]      <- fixed, 52 px tall, four equal buttons
```

The first tab's label is `Orders` for `OrderEntry`, `OrdersLocked`, `Reveal` and `Movement`, and `Fire` for `Firing`.
The other three are named exactly `Play Map`, `Ships` and `Log`, because existing e2e specs find them by those names.
The active tab has `aria-current="page"`; the bar is `<nav aria-label="Battle views">`. The phase tab is selected
whenever `playPhaseKey` changes (a new phase, a new turn, or the firing turn passing to or from this player), and the
player's own tab choice is kept within one key.

## Queue

`Locks: maintsx` serialises everything that edits `main.tsx` or any `main*.test.tsx`. Specs with no lock create only
their own new files and run beside anything.

| Spec | Task | WP | Depends | Locks |
|---|---|---|---|---|
| 60 play-tabs-lib | `lib/playTabs.ts` + test | 4.1 | none | none |
| 61 orders-model-lib | `lib/ordersModel.ts` + test | 4.2 | none | none |
| 62 fire-model-lib | `lib/fireModel.ts` + test | 4.3 | none | none |
| 63 rematch-lib | `lib/rematch.ts` + test | 4.5 | none | none |
| 64 debrief-model-lib | `lib/debriefModel.ts` + test | 4.5 | none | none |
| 65 bar-and-next-step | `lib/barModel.ts`, `lib/nextStep.ts`, `HelpGuide.tsx` wording, their tests | 4.2, 4.3 | none | maintsx |
| 66 play-helm-sheet | `components/play/HelmSheet.tsx` + css + test | 4.2 | none | none |
| 67 play-orders-screen | `components/play/OrdersScreen.tsx` + css + test | 4.2 | 61, 66 | none |
| 68 play-fire-screen | `components/play/FireScreen.tsx` + css + test | 4.3 | 62 | none |
| 69 play-ships-screen | `components/play/ShipsScreen.tsx` + css + test | 4.4 | none | none |
| 70 play-screen-shell | `components/play/PlayScreen.tsx` + css + test | 4.1 | 60, 67, 68, 69 | none |
| 71 debrief-screen | `components/DebriefScreen.tsx` + css + test | 4.5 | 63, 64 | none |
| 72 main-play-wiring | `main.tsx` renders `PlayScreen` for `play`; new `main.play.test.tsx` | 4.1 to 4.4 | 65, 70 | maintsx |
| 73 main-debrief-and-rematch | `main.tsx` renders `DebriefScreen` for `debrief`; Play again; opening capture; new `main.debrief.test.tsx` | 4.5 | 72, 71 | maintsx |
| 74 retarget-main-tests-a | `main.test.tsx` brought in line with the play screen | 4.1 to 4.4 | 73 | maintsx |
| 75 retarget-main-tests-b | `main.replot`, `main.autoReveal`, `main.cardPhase` tests | 4.1 to 4.4 | 74 | maintsx |
| 76 retarget-main-tests-c | the remaining `main*.test.tsx` | 4.1 to 4.5 | 75 | maintsx |
| 77 main-dead-code | remove the play-only code from the old workspace; delete `BattleOverPanel.tsx` | 4.1 to 4.5 | 76 | maintsx |
| 78 play-lazy-and-bundle | lazy-load, measure; trim | all | 77 | maintsx |
| 98 final-gate | complete suites, bundle line, fold reports into `docs/roadmap.md` | all | none (After: all) | none |

## File ownership

| File or folder | Owner(s), in order |
|---|---|
| `src/ForceSignal.Web/src/main.tsx` | 72, 73, 74 to 76 (only if a test shows a real defect), 77, 78 |
| `main*.test.tsx` (existing) | 65 (label assertions only), 74, 75, 76; each edits only assertions its own change makes false, intent kept, and reports each one |
| new `main.play.test.tsx` / `main.debrief.test.tsx` | 72 / 73 |
| `lib/playTabs.ts`, `lib/ordersModel.ts`, `lib/fireModel.ts`, `lib/rematch.ts`, `lib/debriefModel.ts` (+ tests) | 60, 61, 62, 63, 64 |
| `lib/barModel.ts`, `lib/nextStep.ts`, their tests, `components/HelpGuide.tsx` + test | 65 |
| `components/play/HelmSheet.*` / `OrdersScreen.*` / `FireScreen.*` / `ShipsScreen.*` / `PlayScreen.*` | 66 / 67 / 68 / 69 / 70 (72 to 78 may make small fixes, reported) |
| `components/DebriefScreen.*` | 71 |
| `components/BattleOverPanel.tsx` | 77 deletes it |
| `components/ShipCard.tsx` | not edited |
| `docs/roadmap.md` | 98 only |
| `project/specs/p4/reports/NN.md` | spec NN |
| `style.css`, `constants.ts`, `types.ts`, `lib/screen.ts`, `lib/useMatchSession.ts`, `e2e-ground/*`, `scripts/*`, `package.json`, the runner files, `_PREAMBLE.md`, this file, the specs, `reference/`, everything under `components/setup/`, `components/ground/` | not edited by any agent |

## Binding names

All paths are under `src/ForceSignal.Web/src/`. Imports of local files carry their extension. `lib/libSurface.test.ts`
fails when a value exported from `lib/*.ts` is imported by no other file (tests count as importers): leave helpers
that only their own file uses unexported.

### `lib/playTabs.ts` (spec 60)

```ts
export type PlayTab = 'phase' | 'map' | 'ships' | 'log';
export const playTabOrder: readonly PlayTab[];                       // ['phase', 'map', 'ships', 'log']
export type PhaseTabKind = 'orders' | 'fire';
export function phaseTabKind(phase: string): PhaseTabKind;           // 'Firing' -> 'fire'; every other phase -> 'orders'
export function playTabLabel(tab: PlayTab, phase: string): string;   // 'Orders' | 'Fire' | 'Play Map' | 'Ships' | 'Log'
export function playPhaseKey(snapshot: { matchId: string; turnNumber: number; phase: string; firingParticipantId?: string | null }, meId: string): string;
export function tabAfterChange(current: PlayTab, previousKey: string | null, nextKey: string): PlayTab; // key changed -> 'phase'; same key -> current
```
`playPhaseKey` is `"<matchId>:<turn>:<phase>"`, plus `":mine"` or `":other"` in `Firing` (mine when `firingParticipantId === meId`).

### `lib/ordersModel.ts` (spec 61)

```ts
export type OrderRowState = 'unplotted' | 'plotted' | 'locked' | 'changed' | 'revealed';
export type OrderRow = { shipId: string; name: string; className: string; summary: string; state: OrderRowState; stateLabel: string };
export function plotSummary(draft: DraftOrder | undefined): string;       // 'Drift' for no change; else e.g. 'Speed +2 · P1 S2'
export function orderRows(ships: Ship[], drafts: Record<string, DraftOrder>, statuses: OrderStatus[]): OrderRow[]; // live ships only, input order
export function plottedProgress(ships: Ship[], drafts: Record<string, DraftOrder>, statuses: OrderStatus[]): { plotted: number; total: number };
```

### `lib/fireModel.ts` (spec 62)

```ts
export type FireChoice = { ship: Ship; hasTarget: boolean; fired: boolean; open: boolean };
export type FireView =
  | { mode: 'mine'; choices: FireChoice[]; defaultShipId: string | null; openShipId: string | null }
  | { mode: 'waiting'; shooterName: string; lastResult: FiringResult | null }
  | { mode: 'finished'; lastResult: FiringResult | null };
export function fireView(snapshot: MatchSnapshot, meId: string): FireView;   // phase must be Firing, else mode 'finished' with lastResult null
```

### `lib/rematch.ts` (spec 63)

```ts
export const openingFleetsKey = 'forcesignal.opening-fleets';
export type Opening = { x: number; y: number; velocity: number; course: number; fighterStatus: FighterStatus };
export type OpeningFleets = Record<string, Opening>;                          // by ship id
export function captureOpening(snapshot: MatchSnapshot): OpeningFleets | null; // only turn 1, before movement, not over
export function saveOpening(matchId: string, opening: OpeningFleets): void;
export function readOpening(matchId: string): OpeningFleets | null;
export type RematchPlan = { rules: RulesProfile | null; tableWidth: number; tableDepth: number; pointsLimit: number; fleets: FleetExport[]; placementsKnown: boolean };
export function rematchPlan(snapshot: MatchSnapshot, meId: string, opening: OpeningFleets | null): RematchPlan;
export type RematchApi = { post: <T>(path: string, body: unknown, token?: string) => Promise<T> };
export function addPlannedFleets(plan: RematchPlan, session: Session, api: RematchApi): Promise<MatchSnapshot | null>;
export function createRematch(plan: RematchPlan, displayName: string, matchName: string, api: RematchApi): Promise<{ session: Session; snapshot: MatchSnapshot | null }>;
```

### `lib/debriefModel.ts` (spec 64)

```ts
export type DebriefSide = { participantId: string; name: string; total: number; afloat: number; lost: string[] };
export type Debrief = { message: string; reason: string; turnNumber: number; sides: DebriefSide[]; shotsFired: number };
export const rulebookNote: string;           // 'This app records what happened. Your rulebook decides who won.'
export function debriefFor(snapshot: MatchSnapshot): Debrief | null;     // null unless snapshot.battleOver
```

### `lib/barModel.ts`, `lib/nextStep.ts` (spec 65)

`barModel(commands, context)` gains optional `context.plotted?: { plotted: number; total: number }`. With it, the
primary `lock` command's label is `Lock Fleet Orders (<plotted> of <total> plotted)`; without it, `Lock Fleet Orders`
as today. The `resume` secondary's label becomes `Unlock and change` (id stays `resume`). The `reveal` label stays
`Reveal Fleet Orders`, `advance` stays `Advance Turn`.

### Play components (specs 66 to 71). Props, exactly:

```ts
// components/play/HelmSheet.tsx
export function HelmSheet(props: {
  ship: Ship; draft: DraftOrder; status: OrderStatus | undefined;
  phase: string; canEdit: boolean;                 // canEdit: draft controls enabled (OrderEntry and this player has not declared plotting closed, or the order is re-plottable)
  busy: boolean;
  onDraftChange: (patch: Partial<DraftOrder>) => void;
  onCopyToFleet: () => void; onMaxAccel: () => void; onMaxDecel: () => void;
  onLock: () => void; onReveal: () => void;       // per-ship Lock (OrderEntry) and the manual Reveal fallback
  onClose: () => void;
}): JSX.Element;

// components/play/OrdersScreen.tsx
export type OrdersScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShips: Ship[];
  drafts: Record<string, DraftOrder>; busy: boolean; publicMode: boolean;
  canReplot: boolean;                              // OrderEntry and this player has not declared plotting closed
  onDraftChange: (shipId: string, patch: Partial<DraftOrder>) => void;
  onCopyToFleet: (shipId: string) => void;
  onPlotMax: (ship: Ship, velocityDelta: number) => void;   // +thrust for Max Accel, -thrust for Max Decel; the caller clamps
  onLockShip: (ship: Ship) => void; onRevealShip: (ship: Ship) => void;
};
// components/play/FireScreen.tsx
export type FireScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShipIds: Set<string>;
  firingDrafts: Record<string, FiringDraft>; busy: boolean; publicMode: boolean;
  onFiringDraftChange: (shipId: string, draft: FiringDraft) => void;
  onFire: (ship: Ship, draft: FiringDraft) => void;
  onCeaseFire: (ship: Ship) => void;
  onFiringSolution: (ship: Ship, targetShipId?: string, weaponId?: string, range?: number) => Promise<FiringSolution>;
  onFocusShip: (shipId: string) => void;          // so the map and the ships list follow the firing ship
};
// components/play/ShipsScreen.tsx
export type ShipsScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShipIds: Set<string>; visibleOwnedShipIds: Set<string>;
  focusShipId: string | null; onFocusShip: (shipId: string) => void;
  busy: boolean; damageUndoLabel: string | null; onUndoDamage: () => void;
  onDamage: (ship: Ship, patch: Partial<DamageState>) => void;
  onRepairAll: (ship: Ship) => void; onAttemptRepairs: (ship: Ship, jobs: RepairJob[]) => void;
};
// components/play/PlayScreen.tsx
export type PlayScreenProps = {
  snapshot: MatchSnapshot; meId: string;
  orders: OrdersScreenProps; fire: FireScreenProps; ships: ShipsScreenProps;
  map: ReactNode; log: ReactNode; checklist: ReactNode;      // the Play Map element, the Log element, the pre-turn checklist element
};
export function PlayScreen(props: PlayScreenProps): JSX.Element;
// components/DebriefScreen.tsx
export function DebriefScreen(props: {
  snapshot: MatchSnapshot; meId: string; isHost: boolean;
  onExportLog: () => void; onSaveSnapshot: () => void; onHome: () => void;
  rematch: { placementsKnown: boolean; busy: boolean; message: string | null;
             onPlayAgain: () => void; onJoinRematch: (code: string) => void };
}): JSX.Element;
```
`HelmSheet`, `OrdersScreen` and the others export their prop types by the names above (`HelmSheetProps` for the
sheet; `ShipsScreenProps`; `FireScreenProps`; `OrdersScreenProps`; `PlayScreenProps`; `DebriefScreenProps`).

## Markup that existing tests and e2e rely on (keep it)

- Tab bar: `<nav class="view-tabs play-tabs" aria-label="Battle views">` with four `<button>`s named exactly
  `Orders` or `Fire`, `Play Map`, `Ships`, `Log`.
- Ship cards on the Ships screen: `article.ship-card` (plus `.focused` / `.compact`), inside it `.ship-alerts span`,
  `.card-actions button`, `.ship-readouts`, `.damage-grid`, `footer` with `Locked`/`Unlocked`, `Revealed`/`Hidden`.
- Firing console: the existing `FiringConsole` from `components/ShipCard.tsx`, unchanged (`firingReadout.test.tsx`
  tests it). Its buttons stay `Fire`, `Use Map Range`, `Done Firing` / `Hold Fire`.
- Action bar: `section[aria-label="What to do next"]` as today.

## Test tooling

Baseline at `bcdb5d8`: `npm test` in `src/ForceSignal.Web` (tsc, eslint, vitest) is green; take your own baseline for
the files your spec names. Run tests only through `python3 project/specs/run-tests.py <paths>` from the repository root.
Bundle: entry 146.6 of 147 kB gzip, lazy about 164 of 164 (`npm run build && npm run check:bundle`). So **everything
new that is not on the first paint is a lazy chunk**, and the new code is small and reuses what exists. Do not edit
`scripts/check-bundle-budget.mjs`; the owner's agent decides budget moves.

`node_modules` is a copy of the main checkout's install. Never run `npm install`.

## What cannot run here

The Playwright specs (`e2e-ground/*`, `scripts/two-player-smoke.py`) need a running API and browser; no spec in this
queue runs them. The owner's agent runs and repairs them after the queue (several look for `Resume Plotting`, the
old ship-card controls or the Ships tab). Do not edit `e2e-ground/*` or `scripts/*`.
