# Luna spec queue, 2026-12-08: workflow redesign, Phase 2 (the app shell)

Written 2026-12-08 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree
`/home/caleb/Projects/ForceSignal-luna`, branch `luna/2026-12-08-redesign-p2`, from `origin/master` at `3b04767`
(PR #31, Phases 0 and 1). Run it with
`python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-luna --jobs 5`.

The source of the work is the UX review in `project/specs/reference/PROPOSAL.md` (a copy of
`owner-review-artifacts/forcesignal-ux/PROPOSAL.md`; section 8 is the phased plan, section 4.2 the navigation
model, section 4.3 the back/edit/undo table). This queue is **Phase 2, work packages 2.1 to 2.6**, and nothing
else. It changes no server code. The Phase 0 and 1 queue is in `archive/2026-12-07/` with its reports.

**What Phase 2 is.** The app gets four screens (`home | setup | play | debrief`) chosen by one pure function, a
hash route that makes the browser's back button close a sheet, one header, one game menu, one bottom action bar,
a Home screen with recent games, and a New game screen where the game system is picked. **The screen bodies are
today's views**, mounted inside that shell: the Full Thrust workspace stays in `main.tsx` and the two ground
views stay as they are. Phases 3 to 5 replace the bodies one at a time; keep the seams clean for them.

## Decisions

Owner, 2026-12-07 (merged in PR #31): **D1** the host presses Start battle; **D2** an offline seat can be reclaimed
with the room code and no new seats join mid-battle; **D3** auto-reveal and auto-movement; **D4** return to setup
before the first locked order; **D5** four-word ground room codes.

Owner, 2026-12-08 (confirmed; do not revisit):

- **D6** The legal notice collapses to **one line on every visit**, with a "Details" disclosure holding today's full
  text, the artwork credit and the `data-icon-status` marker. (Built here, WP 2.5.)
- **D7** Ground sides are a per-phone preference with no server enforcement. (Phase 5, not in this queue.)
- **D8** Ground undo is deferred. Build nothing for it.
- **D9** A ship with zero numbers gets a warning, never a block on Start battle. (Phase 3, not in this queue.)

## The shell, in one page

**Screens.** `screenFor(...)` (lib/screen.ts) is a pure function of server state:

| Input | Screen |
|---|---|
| no Full Thrust session and no ground system open | `home` |
| Full Thrust session, snapshot not loaded yet | `setup` |
| Full Thrust, `phase === 'FleetSetup'` | `setup` |
| Full Thrust, `battleOver` | `debrief` |
| Full Thrust, any other phase | `play` |
| ground system open, no game yet (or not loaded yet) | `setup` |
| ground game, `concluded` | `debrief` |
| ground game, turn 0 / phase `NotStarted` | `setup` |
| ground game, otherwise | `play` |

A Full Thrust session wins over a ground system (a device is in one game at a time).

**Routes.** The URL hash is `#/<screen>` or `#/<screen>/<sheet>`. A sheet is a client-side overlay or sub-screen:
`menu` (the game menu) and `help` (How to play) on `setup`, `play`, `debrief`; `new`, `join` and `help` on `home`.
`resolveRoute(screen, hash)` returns the valid path or falls back to `[screen]`: a hash for another screen, an
unknown sheet or extra segments all fall back to the screen root. Opening a sheet pushes a history entry; closing
one goes `history.back()` when the app pushed it, so **the browser's back button closes the sheet** and the header's
back arrow does the same thing. When the screen changes under an open sheet the hash is replaced, not pushed.

**Header** (always, `components/AppHeader.tsx`): back arrow, title (from `titleFor`), a small system label, room
chip (opens the game menu, where the code can be copied or shared), link state, How to play (Home only), Menu
(game screens only). **Back arrow:** a sheet is open -> close it; Home root -> none; New game / Join -> Home; game
screen root, Full Thrust -> the Leave confirmation (existing text) then Home; game screen root, ground -> Home with
no confirmation (the game stays in Recent games).

**Game menu** (`components/GameMenu.tsx`, a full-screen sheet at `#/<screen>/menu`): room code with copy and share,
who you are, the rules profile line, table and points (while not in fleet setup; in fleet setup that block stays
on the board where the host needs it), then actions: Resume/Advance extras, Undo last damage, Public Display, Print
Cards, Save Snapshot, Back to Setup, Leave, End Battle, and a collapsed legal notice at the foot.

**Action bar** (`components/ActionBar.tsx`, the old `NextStepBanner`, same DOM and class names so existing tests
and e2e keep working): fixed to the bottom edge at every width; the one primary action, an optional secondary,
a hint when the primary is blocked, and the last notice as a dismissable **toast positioned above the bar** (still
a child of the bar's `<section aria-label="What to do next">`). Height at 390 px wide: at most 120 px. The ground
views' `GroundNextStep` renders through the same component.

**Home** (`components/HomeScreen.tsx`): Recent games (all three systems), Start a new game, Join with a room code,
More (Export Last Device Backup, Restore Match From Backup), then the collapsed legal notice. **New game**
(`NewGameScreen`): pick Full Thrust, StarGrunt II or Dirtside II (the last two only when `/api/features` offers
them); Full Thrust asks for a name and creates the room; a ground choice opens that engine's existing setup view.
There is **no system toggle anywhere in the header**: the open game decides the system.

## Queue

`Locks: maintsx` serialises everything that edits `main.tsx` or any `main*.test.tsx`; `groundviews` serialises
edits to `StarGruntView.tsx` / `DirtsideView.tsx`. Specs with no lock create their own new files and can run
beside anything. Every spec names the tests the runner runs.

| Spec | Task | WP | Depends | Locks |
|---|---|---|---|---|
| 32 session-hook | `lib/useMatchSession.ts`; `App` uses it; no visible change | 2.1 | none | maintsx |
| 33 screen-and-route-libs | `lib/screen.ts`, `lib/useHashRoute.ts` + tests | 2.2 | none | none |
| 34 recent-games-lib | `lib/recentGames.ts` + test, `recentGamesKey` | 2.5 | none | none |
| 35 action-bar-component | `components/ActionBar.tsx` + css + test (NextStepBanner generalised) | 2.4 | none | none |
| 36 bar-model-lib | `lib/barModel.ts` + test: which command is primary, secondary, blocked | 2.4 | none | none |
| 37 app-header-component | `components/AppHeader.tsx` + css + test | 2.3 | none | none |
| 38 game-menu-component | `components/GameMenu.tsx` + css + test | 2.3 | none | none |
| 39 home-and-legal-components | `HomeScreen.tsx`, `LegalNotice.tsx` + css + tests | 2.5 | 34 | none |
| 40 new-game-and-join-components | `NewGameScreen.tsx`, `JoinScreen.tsx` + css + tests | 2.6 | 33 | none |
| 41 ground-status-and-bar | ground views report status; `GroundNextStep` uses `ActionBar` | 2.2, 2.4 | 33, 35 | groundviews |
| 42 main-screens-and-routes | `App` computes the screen, mounts the hash route, Help is a sheet | 2.2 | 32, 33, 41 | maintsx |
| 43 main-home-and-new-game | Home, recents, New game, Join, legal line; toggles removed | 2.5, 2.6 | 42, 34, 39, 40 | maintsx |
| 44 main-action-bar | `ActionBar` replaces `NextStepBanner`; the bar carries every next-move command | 2.4 | 43, 35, 36 | maintsx |
| 45 main-header-and-menu | `AppHeader` and `GameMenu` replace the topbar and the sidebar | 2.3 | 44, 37, 38 | maintsx |
| 99 final-gate | complete suites, bundle budget; fold the reports into `docs/roadmap.md` | all | all (After: all) | none |

Order inside the `maintsx` chain: 32, 42, 43, 44, 45 (by `Depends`). 44 comes before 45 on purpose: the sidebar
still holds a command until the bar carries it, so the suite stays green at every step.

## File ownership

One owner per file at any moment. A file listed for several specs passes from one owner to the next in `Depends:`
order; the lock makes sure two of them never run at once. A spec edits a shared file only where it says.

| File or folder | Owner(s), in order |
|---|---|
| `src/ForceSignal.Web/src/main.tsx` | 32, 42, 43, 44, 45 |
| `src/main.test.tsx`, `main.autoReveal.test.tsx`, `main.cardPhase.test.tsx`, `main.readyStart.test.tsx`, `main.removeShip.test.tsx`, `main.reopenSetup.test.tsx`, `main.replot.test.tsx`, `main.seatReclaim.test.tsx` (existing) | 42, 43, 44, 45, each editing only assertions its own change makes false, intent kept (report each one) |
| new `main.screens.test.tsx` / `main.home.test.tsx` / `main.bar.test.tsx` / `main.shell.test.tsx` | 42 / 43 / 44 / 45 |
| `lib/useMatchSession.ts` (+ `.test.tsx`) | 32; then 44 (one import line: the `Notice` types) |
| `lib/screen.ts`, `lib/useHashRoute.ts` (+ tests) | 33 |
| `lib/recentGames.ts` (+ test), `constants.ts` (one new key) | 34 |
| `components/ActionBar.tsx`, `.css`, `.test.tsx` | 35 |
| `components/NextStepBanner.tsx`, `NextStepBanner.test.tsx` | not edited until 44 deletes them |
| `lib/barModel.ts` (+ test) | 36 |
| `components/AppHeader.tsx`, `.css`, `.test.tsx` | 37 |
| `components/GameMenu.tsx`, `.css`, `.test.tsx` | 38 |
| `components/HomeScreen.*`, `components/LegalNotice.*`, `components/UnitIcon.test.ts` (one line) | 39 |
| `components/NewGameScreen.*`, `components/JoinScreen.*` | 40 |
| `components/ground/GroundNextStep.tsx`, `StarGruntView.tsx`, `DirtsideView.tsx`, the ground `*.test.tsx` | 41 |
| `docs/roadmap.md` | 99 only |
| `project/specs/reports/NN.md` | spec NN |
| `style.css`, `lib/nextStep.ts`, `lib/groundNextStep.ts`, `e2e-ground/*`, `scripts/*`, `package.json`, the runner files, `_PREAMBLE.md`, this file, the specs, `reference/` | not edited by any agent |

## Binding names

All paths are under `src/ForceSignal.Web/src/`. Imports of local files carry their extension.

### `lib/screen.ts` (spec 33)

```ts
export type Screen = 'home' | 'setup' | 'play' | 'debrief';
export type GroundSystem = 'stargrunt' | 'dirtside';
export type LinkState = 'live' | 'reconnecting' | 'offline';
/** What a ground view tells the shell about the game it holds. */
export type GroundStatus = {
  system: GroundSystem;
  handle: GameHandle;            // from types.ts: { gameId, token }
  name: string;
  joinCode: string | null;
  turnNumber: number;
  phase: string;                 // the engine's own phase name, e.g. 'NotStarted'
  concluded: boolean;
  link: LinkState;
};
export type ShellState = {
  session: { matchId: string } | null;
  snapshot: { phase: string; battleOver: boolean; turnNumber: number } | null;
  groundSystem: GroundSystem | null;
  groundStatus: GroundStatus | null;
};
export function screenFor(state: ShellState): Screen;
export function systemFor(state: ShellState): 'fullthrust' | GroundSystem | null;   // session wins; else groundSystem; else null
export function systemLabel(system: 'fullthrust' | GroundSystem | null): string | null; // 'Full Thrust' | 'StarGrunt II' | 'Dirtside II' | null
export function titleFor(state: ShellState): string;
export function sheetsFor(screen: Screen): readonly string[];
export function resolveRoute(screen: Screen, hash: string): string[];   // [screen] or [screen, sheet]
```

`titleFor`: home -> `ForceSignal`; Full Thrust setup -> `Setup`; play -> `Turn N · <formatPhase(phase)>`;
debrief -> `Battle over`; session with no snapshot yet -> `Loading`; ground: no game -> `New game`, setup -> `Setup`,
play -> `Turn N · <phaseWords(phase)>` (`phaseWords` is in `lib/groundNextStep.ts`), debrief -> `Game over`.

`sheetsFor('home')` is `['new', 'join', 'help']`; for the other three screens it is `['menu', 'help']`.
`resolveRoute('setup', '#/setup/menu')` is `['setup', 'menu']`; `('setup', '#/play/menu')`, `('setup', '#/setup/nope')`,
`('setup', '#/setup/menu/extra')`, `('setup', '')` and `('setup', '#/')` are all `['setup']`. A leading `#` and a
trailing `/` are tolerated; matching is case-sensitive.

### `lib/useHashRoute.ts` (spec 33)

```ts
export type HashRoute = {
  path: string[];                       // resolveRoute(screen, current hash)
  sheet: string | null;                 // path[1] ?? null
  openSheet: (name: string) => void;    // ignored unless sheetsFor(screen) has it
  closeSheet: () => void;               // no-op when no sheet is open
};
export function useHashRoute(screen: Screen): HashRoute;
```

Rules: the hook re-reads `window.location.hash` on `hashchange` and `popstate`. Whenever the current hash is not
exactly `#/` + `path.join('/')` it calls `history.replaceState(null, '', '#/' + path.join('/'))` (so an empty hash
becomes `#/home`, and a stale `#/play/menu` on Home becomes `#/home`). `openSheet` from the root assigns
`window.location.hash` (a pushed entry) and counts it; from another open sheet it replaces the entry instead.
`closeSheet` calls `history.back()` when the app pushed the entry (and clears the count), else replaces the hash
with the root. The browser back button therefore closes a sheet.

### `lib/recentGames.ts` and `constants.ts` (spec 34)

```ts
export const recentGamesKey = 'forcesignal.recent-games';        // constants.ts
export type RecentSystem = 'fullthrust' | 'stargrunt' | 'dirtside';
export type RecentGame = {
  system: RecentSystem;
  key: string;                  // Full Thrust: the room code (upper case). Ground: the gameId
  name: string;                 // Full Thrust: the room code again; ground: the game's name
  seat: string | null;          // the display name this device plays as (Full Thrust), else null
  phase: string;                // last phase seen, as the server names it
  turnNumber: number;
  updatedAt: number;            // ms since epoch
  handle: GameHandle | null;    // ground games only: what the view needs to reopen the game
};
export const maxRecentGames = 10;
export function normalizeRecentGames(value: unknown): RecentGame[];
export function readRecentGames(): RecentGame[];
export function recordRecentGame(entry: Omit<RecentGame, 'updatedAt'> & { updatedAt?: number }): RecentGame[];
export function forgetRecentGame(system: RecentSystem, key: string): RecentGame[];
export function describeRecent(game: RecentGame, now?: number): { title: string; detail: string };
```

### `components/ActionBar.tsx` (spec 35)

```ts
export type NoticeTone = 'success' | 'error' | 'info';
export type Notice = { text: string; tone: NoticeTone; key: number; at: number };
export type ActionBarAction = { label: string; onClick: () => void; disabled: boolean };
export function ActionBar(props: {
  heading?: string | null; you?: string | null; waiting?: string | null; yourMove?: boolean;
  action?: ActionBarAction | null; secondary?: ActionBarAction | null; hint?: string | null;
  notice?: Notice; onDismiss?: () => void;
}): JSX.Element;
```

Markup (identical class names and roles to today's `NextStepBanner`, so existing tests keep passing):
`<section class="next-step action-bar [your-move]" data-testid="next-step" aria-label="What to do next">` containing
`div.next-step-guide` (`span.label` heading, `strong` you, `span.next-step-waiting`, `button.next-step-action`,
`button.ghost.next-step-action`, `small.command-blocker` hint) and the always-mounted
`div.next-step-notice.<tone>` (`role` alert for `error`, else status; the text, then a `×` button with
`aria-label="Dismiss message"` only when `onDismiss` is given). A success or info notice dismisses itself after 8 s.

### `lib/barModel.ts` (spec 36)

```ts
export type BarCommandId = 'ready' | 'unready' | 'start' | 'lock' | 'resume' | 'reveal' | 'advance';
export type BarCommand = { id: BarCommandId; label: string; blocked: boolean };
export type BarModel = { primary: BarCommand | null; secondary: BarCommand | null; hint: string | null; menu: BarCommand[] };
export function barModel(commands: MatchCommands, context: { phase: string; ordersComplete: boolean }): BarModel;
```

### `components/AppHeader.tsx` (spec 37), `GameMenu.tsx` (spec 38)

```ts
export function AppHeader(props: {
  title: string; system?: string | null;
  onBack?: (() => void) | null; backLabel?: string;           // default label 'Back'
  roomCode?: string | null; onRoomChip?: () => void;
  linkState?: LinkState | null;
  onHelp?: (() => void) | null; onMenu?: (() => void) | null; menuOpen?: boolean;
  publicMode?: boolean; onExitPublic?: () => void;
  children?: ReactNode;
}): JSX.Element;

export type GameMenuAction = { id: string; label: string; onClick: () => void; disabled?: boolean; hint?: string | null; tone?: 'danger' | null; pressed?: boolean; keepOpen?: boolean };
export function GameMenu(props: {
  roomCode?: string | null; you?: string | null; rules?: string | null;
  actions: GameMenuAction[]; children?: ReactNode; footer?: ReactNode; onClose: () => void;
}): JSX.Element;
```

### `components/HomeScreen.tsx`, `LegalNotice.tsx` (spec 39); `NewGameScreen.tsx`, `JoinScreen.tsx` (spec 40)

```ts
export function LegalNotice(): JSX.Element;
export function HomeScreen(props: {
  recents: RecentGame[]; now?: number;
  onOpenRecent: (game: RecentGame) => void; onForgetRecent: (game: RecentGame) => void;
  onNewGame: () => void; onJoin: () => void;
  onExportBackup: () => void; onRestoreBackup: () => void;
  message?: { text: string; tone: NoticeTone } | null; busy?: boolean;
}): JSX.Element;
export function NewGameScreen(props: {
  features: FeatureFlags; featuresUnread: boolean; onCheckAgain: () => void;
  displayName: string; onDisplayName: (value: string) => void;
  onCreateFullThrust: () => void; onChooseGround: (system: GroundSystem) => void;
  busy: boolean; message?: { text: string; tone: NoticeTone } | null;
}): JSX.Element;
export function JoinScreen(props: {
  displayName: string; onDisplayName: (value: string) => void;
  joinCode: string; onJoinCode: (value: string) => void;
  onJoin: () => void; busy: boolean; message?: { text: string; tone: NoticeTone } | null;
}): JSX.Element;
```

### Ground views (spec 41)

`StarGruntView` and `DirtsideView` gain one optional prop, `onStatus?: (status: GroundStatus | null) => void`. They
call it from an effect whenever the game, its snapshot or the link state changes: a `GroundStatus` when a stored game
has loaded, `null` when the view holds no game (including after Leave Game, or a game the server no longer has).
`GroundNextStep` keeps its props and renders through `ActionBar`.

### `lib/useMatchSession.ts` (spec 32)

```ts
export function useMatchSession(options?: {
  onFeatures?: (flags: FeatureFlags) => void;          // after every successful read of /api/features
  onLocalStateCleared?: () => void;                    // the part of clearLocalMatchState App owns (drafts, forms)
}): MatchSession;
export type MatchSession = {
  displayName: string; setDisplayName: (value: string) => void;
  joinCode: string; setJoinCode: (value: string) => void;
  session: Session | null; setSession: (value: Session | null) => void;
  snapshot: MatchSnapshot | null; applySnapshot: (next: MatchSnapshot | null) => void;
  loadSnapshot: (matchId: string) => Promise<MatchSnapshot>;
  notice: Notice; message: string; setMessage: (text: string, tone?: NoticeTone) => void;
  reportError: (error: unknown) => void; dismissNotice: () => void;
  activity: string; setActivity: (text: string) => void;
  busy: boolean; run: (work: () => Promise<unknown>) => void;
  connectionState: LinkState;
  features: FeatureFlags; featuresUnread: boolean; loadFeatures: () => void;
  clearSession: () => void; clearLocalMatchState: () => void;
  handleSessionError: (error: unknown, background?: boolean) => void;
};
```

### Shell state in `App` (specs 42 to 45)

`groundSystem: GroundSystem | null` (persisted under `gameModeKey`; a legacy stored `fullthrust` reads as null),
`groundStatus: GroundStatus | null`, `screen = screenFor({...})`, `route = useHashRoute(screen)`. `<main>` carries
`data-screen={screen}`. The hash sheets are `route.sheet === 'menu' | 'help' | 'new' | 'join'`.

Test titles: `test_NN_<short_name>`.

`lib/libSurface.test.ts` fails when a value exported from `lib/*.ts` is imported by no other file. Tests count as
importers, so a lib that has a test is fine; an export that only its own file uses is not (leave it unexported).

## Test tooling (verified 2026-12-08 in this worktree)

Baseline at `3b04767`: `npm test` in `src/ForceSignal.Web` (tsc, eslint, vitest): **75 files, 732 tests**, about
50 s. Web bundle: entry **146 of 147 kB** gzip, lazy 156.6 of 160 (`npm run build && npm run check:bundle`). So the
entry budget has about 1 kB of headroom and Phase 2 adds screens: **lazy-load what is not on the first paint**
(`GameMenu`, `NewGameScreen`, `JoinScreen`: `lazy(() => import(...))` behind `Suspense`) and keep new code lean. Do
not edit `scripts/check-bundle-budget.mjs`; if the budget is exceeded the owner decides.

`node_modules` is a full copy of the main checkout's install. Never run `npm install`.

## What can and cannot run here

The Playwright specs (`e2e-ground/*`, `scripts/two-player-smoke.py`) need a running API, the Vite dev server and a
Chromium; no spec in this queue runs them. The owner's agent runs them after the queue and updates the ones that
look for the old topbar, sticky banner, sidebar or game-mode toggle. Do not edit `e2e-ground/*` or `scripts/*`.
