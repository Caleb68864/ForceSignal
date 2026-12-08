# Luna spec queue, 2026-12-08: workflow redesign, Phase 5 (ground games on the same shell)

Written 2026-12-08 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree `/home/caleb/Projects/ForceSignal-p5`,
branch `luna/2026-12-08-redesign-p5`, from `origin/master` at `bcdb5d8` (PR #32, Phases 0 to 2). Specs **80 to 96**, final gate **97**.
Run it with `python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-p5 --jobs 5 --only 80,81,...`
(`--only` keeps the runner off the finished Phase 2 specs 32 to 45 and 99, which stay in this folder; the runner's `--specs` option
cannot be used because its prompts hard-code `project/specs/reports`).

Source of the work: `project/specs/reference/PROPOSAL.md` (section 8, Phase 5; section 4.2 navigation; 4.3 back, edit, undo; section 9
decisions). **Phase 5, work packages 5.1 to 5.5, and the two Phase 2 leftovers** (a game menu on the ground screens; Home's Join
resolving a ground room code). No server change.

## Decisions (owner, confirmed; do not revisit)

- **D7** Each phone keeps a client-side side preference: "This phone plays blue / red / both". The action bar then says "Your move" or
  "Waiting for red". **No server enforcement**: the bar's button stays pressable by anyone.
- **D8** Ground undo is deferred. Build no S11, no undo button, no undo wording.
- **D5** Ground four-word room codes already exist (`joinCode` on the snapshot; `POST /api/<engine>/games/join`).
- **Ground games have no victory computation.** The debrief reports units remaining per side and offers the log export, and says the
  rulebook decides. No code, test or sentence may name a winner, a victor or a score.
- **Content policy.** No rule numbers shipped or defaulted. Saved ground profiles (5.2) store only what the player typed. A new game opens
  with an empty profile. `contentPolicy` tests must show no seeded profile.

## What Phase 5 is

Today a ground game is one long page: a "Numbers for a new game" form with every rules number must be filled before **Start Game**, then a
page of cards where the activated unit's controls, the roster, force transfer and the log are stacked. Phase 5 gives the two ground engines
the shell's shape without changing any rule or API:

1. **Setup board** (turn 0). Start Game needs only a name. Then a board of cards (Numbers, Forces by side, This device) each opening a
   full-screen sheet; the bar's primary is Begin turn 1, which says what it locks.
2. **Saved numbers**: save, load and forget named profiles per engine in `localStorage`.
3. **This phone's side**: a per-device preference that changes only the bar's words.
4. **Activation screen**: when a unit is activated, a summary, an action picker and **one** action form at a time; Roster, Numbers and Log
   are tabs.
5. **Ground debrief** when the game is concluded; **game menu** on the ground screens (numbers view, end game, snapshot and log export,
   leave); **Home's Join** resolves a ground room code.

The ground views stay the owners of their state and API calls; the new components in `components/ground/` are presentational and get
everything through props.

## Queue

`Locks: groundviews` serialises everything that edits `StarGruntView.tsx`, `DirtsideView.tsx` or the existing ground view tests. Specs without
a lock create their own new files and run beside anything.

| Spec | Task | WP | Depends | Locks |
|---|---|---|---|---|
| 80 ground-side-lib | `lib/groundSide.ts` + test | 5.3 | none | none |
| 81 ground-next-step-side | `lib/groundNextStep.ts`: side filter (`yourMove`, `waiting`) | 5.3 | 80 | none |
| 82 ground-next-step-bar | `components/ground/GroundNextStep.tsx` passes them to the bar | 5.3 | 81 | groundviews |
| 83 ground-profile-store | `lib/groundProfileStore.ts` + tests (saved numbers; drafts from snapshots) | 5.2 | none | none |
| 84 ground-code-resolver | `lib/groundJoin.ts`: resolve a ground room code across engines, rate-limit aware | leftover | none | none |
| 85 ground-debrief-screen | `components/ground/GroundDebriefScreen.tsx`, `groundDebrief.ts` + css + tests | 5.5 | none | none |
| 86 ground-menu | `components/ground/GroundMenu.tsx` + test | leftover | none | none |
| 87 ground-side-picker | `GroundSidePicker.tsx`, `useGroundSide.ts` + tests | 5.3 | 80 | none |
| 88 ground-setup-board | `GroundSetupBoard.tsx` (cards and sheet) + css + test | 5.1 | none | none |
| 89 ground-activation-parts | `GroundTabs.tsx`, `ActivationScreen.tsx` (with `ActionForm`) + css + tests | 5.4 | none | none |
| 90 stargrunt-setup-board | StarGrunt: name-only start, setup board, saved numbers, the side picker on the device card | 5.1, 5.2, 5.3 | 83, 87, 88 | groundviews |
| 91 dirtside-setup-board | Dirtside: the same | 5.1, 5.2 | 90 | groundviews |
| 92 stargrunt-activation | StarGrunt: activation screen, tabs | 5.4 | 91, 89 | groundviews |
| 93 dirtside-activation | Dirtside: activation screen, tabs | 5.4 | 92 | groundviews |
| 94 stargrunt-menu-side-debrief | StarGrunt: menu, side, debrief | 5.3, 5.5 | 93, 82, 85, 86, 87 | groundviews |
| 95 dirtside-menu-side-debrief | Dirtside: the same | 5.3, 5.5 | 94 | groundviews |
| 96 main-ground-wiring | `main.tsx`: ground header, menu props, Home Join resolves ground codes; `main.ground.test.tsx` | leftover | 95, 84 | groundviews |
| 97 final-gate | complete suites, bundle line, `docs/roadmap.md` | all | none (After: all) | none |

## File ownership

| File or folder | Owner(s), in order |
|---|---|
| `lib/groundSide.ts` (+ test) | 80 |
| `lib/groundNextStep.ts`, `groundNextStep.test.ts` | 81 |
| `components/ground/GroundNextStep.tsx`, `GroundSideBar.test.tsx` (new) | 82 |
| `lib/groundProfileStore.ts` (+ tests, `groundProfileStore.contentPolicy.test.ts`) | 83 |
| `lib/groundJoin.ts` (+ test) | 84 |
| `components/ground/GroundDebriefScreen.*`, `groundDebrief.ts` (+ tests) | 85 |
| `components/ground/GroundMenu.*` | 86 |
| `components/ground/GroundSidePicker.*`, `useGroundSide.ts` | 87 |
| `components/ground/GroundSetupBoard.*` | 88 |
| `components/ground/GroundTabs.*`, `ActivationScreen.*` | 89 |
| `components/ground/StarGruntView.tsx`, `StarGruntView.test.tsx`, `StarGruntSetupBoard.test.tsx` (new) | 90, 92, 94 |
| `components/ground/DirtsideView.tsx`, `DirtsideView.test.tsx`, `DirtsideAssault*.test.tsx`, `DirtsideSetupBoard.test.tsx` (new) | 91, 93, 95 |
| shared view tests (`GroundSetupOrder`, `GroundRosterEdit`, `GroundEndAndCode`, `GroundMultiDevice`, `GroundFeedbackBar`, `GroundShellStatus`) | the view specs 90 to 95, each editing only assertions its own change makes false, intent kept (report each one) |
| `main.tsx`, `main.ground.test.tsx` (new), existing `main*.test.tsx` | 96 only |
| `docs/roadmap.md` | 97 only |
| `project/specs/reports/NN.md` | spec NN |
| everything else, including `setup/`, `play/`, `DebriefScreen.tsx`, `AppHeader.tsx`, `GameMenu.tsx`, `ActionBar.tsx`, `lib/screen.ts`, `style.css`, `e2e-ground/*`, `scripts/*`, `package.json`, the runner files, `_PREAMBLE.md`, this file, the specs | not edited by any agent in this queue |

## Binding names

All paths are under `src/ForceSignal.Web/src/`. Imports of local files carry their extension. `GroundSystem` is the existing type in `lib/screen.ts`
(`'stargrunt' | 'dirtside'`); `LinkState` / `GroundLinkState` already exist.

### `lib/groundSide.ts` (spec 80)

```ts
export type GroundSide = { kind: 'both' } | { kind: 'side'; side: string };
export const bothSides: GroundSide;                                   // { kind: 'both' }
export const groundSideKeyPrefix = 'forcesignal.ground-side';        // key: `${prefix}.${system}.${gameId}`
export function readGroundSide(system: GroundSystem, gameId: string, sides: readonly string[]): GroundSide;
export function writeGroundSide(system: GroundSystem, gameId: string, choice: GroundSide): void;
export function forgetGroundSide(system: GroundSystem, gameId: string): void;
export function controlsSide(choice: GroundSide, side: string | null | undefined): boolean;  // both: true; a side: same name (trimmed, case-insensitive); no side named: true
export function sideWords(choice: GroundSide): string;                // 'both sides' | the side's name
```

`readGroundSide` answers `bothSides` for no entry, junk, a stored side that is not among `sides`, or unreadable storage. Storage failures never throw.

### `lib/groundNextStep.ts` additions (spec 81)

`GroundTurn` gains `activatingSide?: string | null` (the side of the unit mid-activation). `groundNextStep(turn, unit, mySide?: GroundSide)`: the third argument is
optional; the returned `GroundStep` gains `yourMove: boolean` and `waiting: string | null`. Rules: with no third argument, `{ kind: 'both' }`, a step with no
`side`, or a `side` the choice controls, `yourMove` is true and `waiting` is null. When the step names a side (`choose-first`, `activate`, `pass`, and
`end-activation` through `activatingSide`) the choice does not control, `yourMove` is false and `waiting` is `Waiting for <side>`. A concluded game and
steps with `primary: null` have `yourMove: true`, `waiting: null` (nothing is waited for). Existing fields and wording do not change.

### `components/ground/GroundNextStep.tsx` (spec 82)

Same props; `yourMove` and the waiting text come from the step (`step.yourMove ?? true`, `step.waiting ?? null`) and go to `ActionBar`'s `yourMove` and `waiting`.

### `lib/groundProfileStore.ts` (spec 83)

```ts
import type { GroundSystem } from './screen.ts';
export type SavedGroundProfile = { name: string; savedAt: number; values: unknown };   // values: exactly what the player typed (the drafts below)
export const groundProfilesKeyPrefix = 'forcesignal.ground-profiles';                  // key: `${prefix}.${system}`
export const maxSavedGroundProfiles = 20;
export function listGroundProfiles(system: GroundSystem): SavedGroundProfile[];        // sorted by name, case-insensitive; junk entries dropped
export function saveGroundProfile(system: GroundSystem, name: string, values: unknown): SavedGroundProfile[];   // replaces the same name; blank name or full store: unchanged
export function forgetGroundProfile(system: GroundSystem, name: string): SavedGroundProfile[];
export type DirtsideSavedNumbers = { profile: DirtsideProfileDraft; chitPot: ChitPotDraft };
export function starGruntDraftFrom(values: unknown): StarGruntProfileDraft | null;     // validates shape; unknown keys dropped; never fills a default
export function dirtsideNumbersFrom(values: unknown): DirtsideSavedNumbers | null;
export function starGruntDraftFromProfile(profile: StarGruntRulesProfile | null | undefined): StarGruntProfileDraft;   // snapshot -> draft
export function dirtsideNumbersFromSnapshot(profile: DirtsideRulesProfile | null | undefined, chitPot: DirtsideChitPot | null | undefined): DirtsideSavedNumbers;
```

### `lib/groundJoin.ts` (spec 84)

```ts
export type GroundCodeResult =
  | { kind: 'found'; system: GroundSystem; handle: GameHandle }
  | { kind: 'not-found' }
  | { kind: 'limited'; message: string }
  | { kind: 'error'; message: string };
export async function resolveGroundCode(code: string, engines: { stargrunt: boolean; dirtside: boolean }): Promise<GroundCodeResult>;
export function forgetGroundCodeMisses(): void;   // clears the in-memory miss cache (tests)
```

Order: StarGrunt then Dirtside, only the enabled ones. A 404 moves on; a 429 stops at once (`limited`, the server's sentence); anything else stops (`error`). A code that
does not `looksLikeRoomCode` is `not-found` with no request. A code that missed on every enabled engine in the last 20 seconds is `not-found` with no request.

### `components/ground/GroundDebriefScreen.tsx`, `groundDebrief.ts` (spec 85)

```ts
export type DebriefUnit = { id: string; name: string; remaining: number; total: number; out: boolean };
export type DebriefSide = { side: string; units: DebriefUnit[]; unitsRemaining: number; unitsTotal: number };
export type GroundDebrief = { system: GroundSystem; name: string; turnNumber: number; concludedBy: string; concludedAt: string; sides: DebriefSide[]; log: string[]; logStart: number };
export function debriefFromStarGrunt(snapshot: StarGruntSnapshot): GroundDebrief;     // remaining = figuresAlive, total = fullStrength, out = figuresAlive <= 0
export function debriefFromDirtside(snapshot: DirtsideSnapshot): GroundDebrief;       // remaining = elements not destroyed, total = elements.length, out = none left
export function logExportName(debrief: GroundDebrief): string;                         // `<slug of name>-log.txt`
export function logExportText(debrief: GroundDebrief): string;                         // header lines, then the log, one line each
export function GroundDebriefScreen(props: { debrief: GroundDebrief; onExportLog: () => void; onHome: () => void }): JSX.Element;
```

### `components/ground/GroundMenu.tsx` (spec 86)

```ts
export function GroundMenu(props: {
  roomCode: string | null; you: string; concluded: boolean; busy: boolean;
  onSaveSnapshot: () => void; onExportLog: () => void; onEndGame: () => void; onLeave: () => void; onClose: () => void;
  children?: ReactNode;      // numbers (read-only) and other devices, supplied by the view
}): JSX.Element;
```

Built on `components/GameMenu.tsx` (do not edit it). Actions, in order: `Save snapshot`, `Export log`, `End game` (danger; disabled once concluded; asks `End this game for everyone? Nothing more can be played in it.`), `Leave game on this device` (danger; asks the existing sentence `Leave this game on this device? It stays on the server, but this device will not find it again.`).

### `components/ground/GroundSidePicker.tsx`, `useGroundSide.ts` (spec 87)

```ts
export function GroundSidePicker(props: { sides: readonly string[]; choice: GroundSide; onChange: (choice: GroundSide) => void }): JSX.Element;   // fieldset "This phone plays": one radio per side, then "Both sides"
export function useGroundSide(system: GroundSystem, gameId: string | null, sides: readonly string[]): [GroundSide, (choice: GroundSide) => void];
```

### `components/ground/GroundSetupBoard.tsx` (spec 88)

```ts
export type BoardCard = { id: string; title: string; state: string; tone?: 'ready' | 'attention' | 'idle'; detail?: ReactNode; openLabel?: string; onOpen?: () => void };
export type BoardSheet = { title: string; onClose: () => void; children: ReactNode };
export function GroundSetupBoard(props: { title: string; lead?: string; cards: BoardCard[]; sheet: BoardSheet | null; children?: ReactNode }): JSX.Element;
```

With a `sheet` the board renders only the sheet (title, a `Back to the board` button that calls `onClose`, Escape also closes, the children); without one it renders the heading, the lead, the cards, then `children`.

### `components/ground/GroundTabs.tsx`, `ActivationScreen.tsx` (spec 89)

```ts
export type GroundTab = { id: string; label: string; panel: ReactNode };
export function GroundTabs(props: { tabs: GroundTab[]; active: string; onChange: (id: string) => void; label: string }): JSX.Element;   // role tablist; ONLY the active panel is mounted
export type ActivationChoice = { id: string; label: string; disabled?: boolean; hint?: string | null };
export function ActivationScreen(props: { name: string; summary: ReactNode; choices: ActivationChoice[]; chosen: string; onChoose: (id: string) => void; children: ReactNode; footer?: ReactNode }): JSX.Element;
export function ActionForm(props: { submitLabel: string; onSubmit: () => void; disabled?: boolean; refusal?: string | null; extra?: ReactNode; children: ReactNode }): JSX.Element;
```

`ActivationScreen` renders `children` (the one chosen form) and never the others. `ActionForm` renders its fields, then a row with the submit button, then (directly after the button's row, inside the same container) the refusal as `<p role="alert" class="ground-refusal">`.

### Ground views (specs 90 to 95)

```ts
export function StarGruntView(props: { onStatus?: (s: GroundStatus | null) => void; menuOpen?: boolean; onCloseMenu?: () => void; onHome?: () => void }): JSX.Element;
export function DirtsideView(props: { /* the same four */ }): JSX.Element;
```

`menuOpen` and `onCloseMenu` come from the shell (hash sheet `menu`); `onHome` is called after Leave and from the debrief's Back to Home. All four stay optional so a view renders alone.
`StarGruntView.tsx` keeps exporting `newUnitForm`, `newShotForm`, `newAssaultForm`, `newThreatLevel` (`lib/contentPolicy.test.ts` imports them).

Test titles: `test_NN_<short_name>`. `lib/libSurface.test.ts` fails when a value exported from `lib/*.ts` is imported by no other file; tests count as importers.

## Test tooling

`npm test` in `src/ForceSignal.Web` (tsc, eslint, vitest) at `bcdb5d8`; take your own baseline. Bundle at `bcdb5d8`: entry 146.6 of 147 kB gzip, lazy 164 budget. **Lazy-load
what is not on the first paint**: `GroundMenu` and `GroundDebriefScreen` are imported with `lazy(() => import(...))` behind `Suspense` by the views. Do not edit
`scripts/check-bundle-budget.mjs`; spec 97 reports the numbers and the owner's agent decides the budget.

The Playwright specs (`e2e-ground/*`, `scripts/two-player-smoke.py`) need a running API, the dev server and Chromium; no spec here runs them. The owner's agent runs them after
the queue and updates the ones that look for the old ground layout. Do not edit `e2e-ground/*` or `scripts/*`.
