# Spec 43 - In the app: Home, recent games, New game and Join; the system toggles go (work packages 2.5 and 2.6; decision D6)

Task: L43
Depends: 42, 34, 39, 40
Locks: maintsx
Verify: src/ForceSignal.Web/src/main.home.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.screens.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx src/ForceSignal.Web/src/main.replot.test.tsx src/ForceSignal.Web/src/main.cardPhase.test.tsx src/ForceSignal.Web/src/main.removeShip.test.tsx src/ForceSignal.Web/src/components/UnitIcon.test.ts src/ForceSignal.Web/src/components/contentPolicy.render.test.tsx
Requires: src/ForceSignal.Web/src/main.home.test.tsx

## Goal

A device with no open game lands on **Home**: recent games, Start a new game, Join with a room code, the backup tools and a one-line legal notice. **Start a new game** opens the New game screen where the system is chosen;
**Join** opens its own screen. The Full Thrust / StarGrunt II / Dirtside II toggles disappear from the header: the open game decides the system. Every existing play flow keeps working (Full Thrust, StarGrunt, Dirtside, two-phone, restore).

## Read

- `project/specs/README.md`: the whole "The shell, in one page", "Shell state in `App`", and the binding blocks for `lib/recentGames.ts`, `HomeScreen`, `NewGameScreen`, `JoinScreen`, `LegalNotice`.
- `src/ForceSignal.Web/src/main.tsx`: the render from `<main` to the start of `<div className="workspace">` (the topbar, the banner, the legal notice, the ground views, the seat picker, the `auth-grid`), `createMatch`, `joinMatch`, `joinOrdinaryMatch`, `restoreFromBackupFile`, `claimSeat`,
  `loadFeatures` use (`onFeatures`, from spec 32), `gameMode`, `pendingRestore`, `restoreInputRef`.
- The new components: `components/HomeScreen.tsx`, `LegalNotice.tsx`, `NewGameScreen.tsx`, `JoinScreen.tsx`, `lib/recentGames.ts`, `lib/screen.ts` (`GroundSystem`), and `constants.ts` (`gameModeKey`, `starGruntGameKey`, `dirtsideGameKey`).
- `src/ForceSignal.Web/src/main.test.tsx` lines 540 to 640 (the invite-link and the `Check Again` tests) and every test that clicks `Create Match`, `Join Match`, `StarGrunt II` or `Dirtside II`.

## Allowed files

- `src/ForceSignal.Web/src/main.tsx` (edit)
- `src/ForceSignal.Web/src/main.home.test.tsx` (new)
- Existing `src/ForceSignal.Web/src/main*.test.tsx`: only assertions this change makes false, intent kept, each named in the report. (Expect many tests to need one extra click, `Start a new game` or `Join with a room code`, before they reach a form: do that with a small helper local to
  each file, not by weakening any assertion.)
- `project/specs/reports/43.md`

Must not change: the new components, `lib/*`, the ground views, `style.css`, `e2e-ground/*`, `scripts/*`.

## Behaviour

1. **System state.** Replace `gameMode` by `groundSystem: GroundSystem | null`, persisted under `gameModeKey` with `writeStorage` (`null` is stored as `'fullthrust'` so a downgrade still reads it; reading `'fullthrust'` or nothing gives `null`, `'stargrunt'` / `'dirtside'` give that system). Use
   `normalizeGameMode` as it is. The system of the open game is `systemFor(shell)` (a session wins). `onFeatures`: when the stored ground system's engine has gone, set `groundSystem` to `null` (same rule as the old `setGameMode`). Every place that tested `gameMode === 'fullthrust'` now tests `groundSystem === null`; the
   `helpStepFor` call keeps its meaning. `GameMode` and `normalizeGameMode` stay in `types.ts` / `normalize.ts`.
2. **Home** is what renders when `screen === 'home'` and there is no `pendingRestore` and `route.sheet` is not `new` or `join`: `<HomeScreen recents={recents} onOpenRecent onForgetRecent onNewGame={() => route.openSheet('new')} onJoin={() => route.openSheet('join')} onExportBackup={() => setMessage(exportLastDeviceBackup())} onRestoreBackup={() => restoreInputRef.current?.click()} message busy />`.
   The hidden restore `<input type="file">` stays in `App`, rendered whenever Home or a sheet of Home is on screen. `message` is the current notice when it has text.
3. **Sheets of Home.** `route.sheet === 'new'` renders `<NewGameScreen ...>` (props from `useMatchSession`: `features`, `featuresUnread`, `loadFeatures` as `onCheckAgain`, `displayName` / `setDisplayName`, `busy`, the message). `onCreateFullThrust={() => run(createMatch)}`;
   `onChooseGround={(system) => { setGroundSystem(system); route.closeSheet(); }}`. `route.sheet === 'join'` renders `<JoinScreen>` with `joinCode` / `setJoinCode`, `displayName`, `onJoin={() => run(joinMatch)}`. Load both with `lazy(() => import(...))` inside `Suspense fallback={null}` (the bundle budget has almost no headroom).
   Each sheet screen has, above it, a `<button type="button" className="ghost" onClick={route.closeSheet}>‹ Home</button>` (the header's back arrow replaces it in spec 45). After `createMatch` or a joined room succeeds, the session exists, the screen becomes `setup`/`play`, and the hash follows (the hook rewrites it).
   An invite link (`?join=CODE`) must still work: when `joinCode` was read from the URL and there is no session, open the `join` sheet once on mount (`route.openSheet('join')`), which shows the code already filled in.
4. **Ground games.** `groundSystem !== null` and no session: render `<StarGruntView onStatus=.../>` or `<DirtsideView .../>` as now. `setGroundSystem(null)` (spec 45's Home) unmounts it; the game stays stored.
5. **Seat picker** (`pendingRestore`) renders in place of Home while it exists, unchanged (it still shows the message line and the Cancel button).
6. **The toggles are gone.** Delete the `StarGrunt II` / `Dirtside II` / `Back to Full Thrust` buttons and the `features-note` block from the topbar (the note lives in `NewGameScreen`). `Check Again` is reachable only on the New game screen. No other topbar change.
7. **The legal notice.** Delete the `<section className="legal-notice">` block from `main.tsx` (it is `LegalNotice`, inside `HomeScreen`, now). **Decision D6.** Because `UnitIcon.test.ts` reads the notice's source, and spec 39 already repointed it at `LegalNotice.tsx`, that test must pass unchanged; run it.
   (Full text and credit are inside the collapsed "Details"; they are no longer on every screen. The game menu in spec 45 carries the same collapsed notice.)
8. **Recent games.**
   - State `recents` (initial `readRecentGames()`), refreshed after each record or forget.
   - Full Thrust: when `session` and `snapshot` exist, `useEffect` on `[snapshot?.version, snapshot?.phase, snapshot?.turnNumber, session?.joinCode]` calls `recordRecentGame({ system: 'fullthrust', key: snapshot.joinCode ?? session.joinCode, name: snapshot.joinCode ?? session.joinCode, seat: me?.displayName ?? displayName, phase: snapshot.phase, turnNumber: snapshot.turnNumber, handle: null })`.
   - Ground: when `groundStatus` is non-null, `recordRecentGame({ system: groundStatus.system, key: groundStatus.handle.gameId, name: groundStatus.name, seat: null, phase: groundStatus.phase, turnNumber: groundStatus.turnNumber, handle: groundStatus.handle })`.
     A `groundStatus` that goes from non-null to `null` while that ground system is still open means the player left the game or the server lost it: `forgetRecentGame` for the last key (keep it in a ref). Going Home does not do this (the view unmounts without reporting).
   - Open (Full Thrust): `setJoinCode(game.key)` then `run(joinMatch)`. (An offline seat then goes through the existing seat picker; a room that has begun with no free seat shows the server's sentence.)
   - Open (ground): `writeStorage(game.system === 'stargrunt' ? starGruntGameKey : dirtsideGameKey, game.handle)` then `setGroundSystem(game.system)`. A ground entry with no `handle` is forgotten instead.
   - Forget: `forgetRecentGame(game.system, game.key)` and refresh.
9. The remaining pieces of the old start screen (the create and join forms inside `auth-grid`, the privacy paragraph, the old two backup buttons) are deleted: their content lives in the new components.

## Tests (12) in `main.home.test.tsx`

Copy the harness from `main.test.tsx` (lines 1 to about 168; reset `window.history` hash and `localStorage` in hooks). Titles `test_NN_...`.

1. `test_01_a_fresh_device_lands_on_home_with_the_two_doors_and_no_recent_games`
2. `test_02_the_legal_notice_is_one_line_on_home_and_closed`: `Unofficial companion` visible, the `details` element has no `open`.
3. `test_03_start_a_new_game_opens_the_new_game_screen_in_the_hash`: hash `#/home/new`; `Create Match` and `Full Thrust` are on screen.
4. `test_04_create_match_posts_and_leaves_home`: click `Start a new game`, `Create Match` -> the post body has the display name; `data-screen` becomes `setup`.
5. `test_05_join_has_its_own_screen`: `Join with a room code` -> hash `#/home/join`; `Room code` field present; submitting looks the room up (`/api/matches/by-code/...`) as before.
6. `test_06_an_invite_link_opens_the_join_screen_with_the_code_filled_in`: `?join=pivot-violet-seven-indigo`.
7. `test_07_the_system_picker_offers_only_what_the_server_offers_and_no_buttons_show_during_a_game`: with `{ starGrunt: true, dirtside: false }` the New game screen offers `StarGrunt II` and not `Dirtside II`; with a session open, no `StarGrunt II` button exists anywhere.
8. `test_08_choosing_a_ground_engine_opens_its_view`: mock the ground API modules; click `Start a new game` then `Dirtside II` -> the Dirtside setup is on screen and `data-screen` is `setup`.
9. `test_09_a_full_thrust_game_is_remembered_and_listed_on_home`: after a snapshot, `localStorage` holds a `forcesignal.recent-games` entry with the room code and the phase; after clearing the session (via the old Leave Device Session button) Home lists `Full Thrust · <CODE>`.
10. `test_10_opening_a_recent_full_thrust_game_looks_the_room_up`: seed storage, click `Open`; `get` called with `/api/matches/by-code/<CODE>`.
11. `test_11_a_ground_game_is_listed_and_opens_from_home`: seed a recent ground entry with a handle and mocked `readGame`; click `Open` -> the game's view loads and the stored handle key is written.
12. `test_12_forget_removes_a_recent_game`.

## Acceptance

Tests 01 to 12 exist and pass; all Verify files pass; `tsc`, `eslint` clean. `grep -n "gameMode" src/ForceSignal.Web/src/main.tsx` shows no remaining uses except those that touch `gameModeKey` through the new `groundSystem` persistence (say which in the report).
The report lists each existing test assertion you changed and why, in one line each, and says whether `npm run build` was NOT run (do not run it; the final gate measures the bundle).

## Not to do

- Do not touch the topbar beyond removing the two toggles and the features note, and do not add the header, menu or bar (specs 44 and 45).
- No new design for the screens; use the components exactly as they are.
