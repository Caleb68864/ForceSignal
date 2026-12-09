# Spec 32 - Extract the match session into a hook (work package 2.1)

Task: L32
Depends: none
Locks: maintsx
Verify: src/ForceSignal.Web/src/lib/useMatchSession.test.tsx src/ForceSignal.Web/src/main.test.tsx src/ForceSignal.Web/src/main.readyStart.test.tsx src/ForceSignal.Web/src/main.seatReclaim.test.tsx src/ForceSignal.Web/src/main.autoReveal.test.tsx src/ForceSignal.Web/src/main.reopenSetup.test.tsx
Requires: src/ForceSignal.Web/src/lib/useMatchSession.ts src/ForceSignal.Web/src/lib/useMatchSession.test.tsx

## Goal

`App()` in `main.tsx` opens with about four hundred lines that are not about any screen: the session, the snapshot and
how it is accepted, the realtime link, the "one action at a time" guard, the notice line and the engine flags. Move them
into one hook, `useMatchSession`, with **no change in behaviour and no change on screen**. Phase 2's other specs build on
this seam. The existing tests must pass **unchanged**.

## Read

- `src/ForceSignal.Web/src/main.tsx` lines 75 to 475 (state, `run`, `applySnapshot`, `loadFeatures`, the storage effects, the
  SignalR effect) and `loadSnapshot` (~line 655), `clearSession` / `clearLocalMatchState` / `handleSessionError` (~lines 1493 to 1545).
  Line numbers are from `3b04767`; search for the real ones.
- `project/specs/README.md`, "Binding names", `lib/useMatchSession.ts`: **the returned object and option names are binding.**
- `src/ForceSignal.Web/src/components/NextStepBanner.tsx` for the `Notice` and `NoticeTone` types (import them from there for
  now; spec 44 moves the import).

## Allowed files

- `src/ForceSignal.Web/src/lib/useMatchSession.ts` (new)
- `src/ForceSignal.Web/src/lib/useMatchSession.test.tsx` (new)
- `src/ForceSignal.Web/src/main.tsx` (edit: remove what moved, call the hook, keep every other line behaving as before)
- `project/specs/reports/32.md`

Must not change: any other file, including every existing test, `style.css`, `api.ts`.

## What moves into the hook

Everything in this list, with its comments, and nothing else:

1. State: `displayName` (read from `displayNameKey`, default `'Admiral'`) and its storage effect; `joinCode` (initial value from the
   `?join=` query parameter, upper-cased); `session` (read with `readStored(sessionKey, normalizeSession)`) and its storage effect;
   `snapshot` with `applySnapshot` (the version guard, the `normalizeMatchSnapshot` call, `null` resets the high-water mark),
   `snapshotVersionRef`, `lastLogSequence` and its layout effect; the snapshot backup effect (`snapshotBackupKey`).
2. The notice: `notice`, `message`, `setMessage`, `reportError`, `dismissNotice`; and `activity` / `setActivity`.
3. `busy`, `busyRef` and `run`.
4. `connectionState`, and the whole SignalR effect keyed on `[session?.matchId, session?.participantToken]` (keep its
   `eslint-disable-next-line react-hooks/exhaustive-deps` comment and the explanation above it, as they are in `main.tsx` now).
5. Engine flags: `features`, `featuresUnread`, `featuresUnreadRef`, `loadFeatures`, `rereadFeaturesIfUnread`, and the mount effect that
   calls `loadFeatures()`. `loadFeatures` used to call `setGameMode(...)` when a stored ground mode's engine had gone; the hook
   cannot see `gameMode`, so after `setFeatures(flags)` it calls `options?.onFeatures?.(flags)` instead, and `App` passes an
   `onFeatures` that does the same `setGameMode(...)` it did before. Read the latest callback through a ref so the realtime link's
   closures never hold a stale one.
6. `loadSnapshot(matchId)`, `handleSessionError`, `clearSession`, and `clearLocalMatchState`. `clearLocalMatchState` in the hook removes
   `sessionKey`, calls `applySnapshot(null)`, and calls `options?.onLocalStateCleared?.()`; the lines that clear **App-owned** state
   (`localStorage.removeItem(draftsKey)`, `setDrafts({})`, `setFiringDrafts({})`, `setEditingShipId(null)`, `setActiveFleetId(null)`) move
   into the callback `App` passes. Order must stay: storage keys, App state, then `applySnapshot(null)`.

## What stays in `App`

Drafts and the drafts effects, `storageWarning`, firing drafts, forms, `activeView`, `gameMode`, `publicMode`, `helpOpen`, `pendingRestore`,
every handler (`createMatch`, `joinMatch`, `commit`, ...), `me`, `isHost`, `commands`, all derived values and the whole render. `App`
destructures what it needs from the hook (`const { session, setSession, snapshot, applySnapshot, ... } = useMatchSession({ onFeatures, onLocalStateCleared })`)
so the rest of the file reads as before. `setSession` is returned for `createMatch`, `joinOrdinaryMatch` and `claimSeat`.

## Tests (6), in `lib/useMatchSession.test.tsx`

Environment jsdom. Mock `./api.ts` (`get`, `post`) and `@microsoft/signalr` exactly as `main.test.tsx` does (copy the mock blocks), and
mock `./starGruntApi.ts` `readFeatures`. Use `renderHook` / `act` from `@testing-library/react`. Titles `test_NN_...`.

1. `test_01_reads_the_stored_session_and_display_name`: with both keys in `localStorage`, the first render returns them.
2. `test_02_an_older_snapshot_never_replaces_a_newer_one`: `applySnapshot` with version 5 then 4 leaves version 5; `applySnapshot(null)` then a version 1 is accepted.
3. `test_03_run_refuses_a_second_action_while_one_is_in_flight`: two `run` calls in one `act`, the second work function is never called; `busy` is true until the first settles.
4. `test_04_a_failed_action_becomes_an_error_notice`: `run(() => Promise.reject(new Error('Nope.')))` -> `message` is `Nope.`-bearing and `notice.tone` is `error`.
5. `test_05_clearing_the_local_state_calls_the_app_callback_after_the_storage_keys`: `clearLocalMatchState()` removes the session key, calls `onLocalStateCleared` once, and the snapshot is null.
6. `test_06_a_failed_feature_read_is_reported_and_a_good_one_calls_onFeatures`: `readFeatures` rejecting -> `featuresUnread` true; then `loadFeatures()` resolving `{ starGrunt: true, dirtside: false }` -> `featuresUnread` false and `onFeatures` called with those flags.

A snapshot fixture for test 02 needs only the fields `normalizeMatchSnapshot` reads; copy the `snapshot()` builder from `main.test.tsx`.

## Acceptance

- `useMatchSession.test.tsx` has tests 01 to 06 and they pass.
- Every Verify file passes with **no existing test edited** (if one cannot pass without an edit, stop, leave it failing and say which in the report).
- `main.tsx` is shorter by roughly the size of the hook and contains no copy of what moved. `tsc` and `eslint` clean.

## Not to do

- No behaviour change, no renaming of state in `App` that other specs rely on, no move of `gameMode`, `drafts` or `pendingRestore`.
- Do not start any screen, route, header or action-bar work.
