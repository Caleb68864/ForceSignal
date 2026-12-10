# Spec 84 - Home's Join can open a ground room code (Phase 2 leftover, lib half)

Task: L84
Depends: none
Verify: src/ForceSignal.Web/src/lib/groundJoin.test.ts src/ForceSignal.Web/src/lib/groundRoomCodeApi.test.ts src/ForceSignal.Web/src/lib/libSurface.test.ts
Requires: src/ForceSignal.Web/src/lib/groundJoin.ts src/ForceSignal.Web/src/lib/groundJoin.test.ts

## Goal

Home's Join box looks a code up with the Full Thrust lookup only. A ground game's four-word room code (D5) is today joined only from inside that engine's own screen. Write the resolver Home will call **after the Full Thrust lookup misses**: it tries the enabled ground engines' join endpoints and says what it found. The server's `room-code-lookup` rate limit (20 a minute per address, shared by every lookup and join route) is the constraint: a miss must not multiply requests.

## Read

- `project/specs/README-p5.md`, "`lib/groundJoin.ts`" (binding).
- `src/ForceSignal.Web/src/lib/starGruntApi.ts` and `dirtsideApi.ts` (`joinByCode`), `src/ForceSignal.Web/src/lib/api.ts` (`ApiRequestError`, its `status`), `src/ForceSignal.Web/src/lib/groundShare.ts` (`looksLikeRoomCode`), `src/ForceSignal.Web/src/lib/normalize.ts` (`normalizeJoinCode`), `src/ForceSignal.Web/src/lib/groundRoomCodeApi.test.ts`.
- `src/ForceSignal.Api/Endpoints/GroundCombatEndpoints.cs` and `Program.cs` (~line 119): the limiter, read-only. Do not change C#.

## Allowed files

- `src/ForceSignal.Web/src/lib/groundJoin.ts` (new), `src/ForceSignal.Web/src/lib/groundJoin.test.ts` (new)
- `project/specs/reports/84.md`

Must not change: the API clients, `groundShare.ts`, any component, any C#.

## Behaviour

1. `resolveGroundCode(code, engines)` as in the README. Normalise the code with `normalizeJoinCode` first; if `looksLikeRoomCode` is false for the normalised text, or no engine is enabled, return `{ kind: 'not-found' }` **without any request**.
2. Try `stargrunt` (if enabled) then `dirtside` (if enabled), one request at a time, never in parallel. A 404 (`ApiRequestError.status === 404`) means "not this engine": go on. A 429 stops immediately: `{ kind: 'limited', message }` with the `ApiRequestError` message (the server's own sentence). Any other failure stops: `{ kind: 'error', message }` (the error's message, or `That did not work.` for a non-API error). A success returns `{ kind: 'found', system, handle: { gameId, token } }` (read the real response shape from the clients' return type).
3. After a result of `not-found` that came from actual 404s on **every enabled engine**, remember the normalised code in a module-level `Map` for 20 seconds (`Date.now()`-based). A repeat inside the window answers `not-found` with no request. `limited` and `error` are never remembered. `forgetGroundCodeMisses()` empties the map.
4. The worst case for one never-before-seen code is therefore two requests (one per engine), which with the Full Thrust lookup before it is three of the twenty a minute. Say so in a comment above the function.

## Tests (9)

Mock `starGruntApi.ts` and `dirtsideApi.ts` with `vi.mock`; call `forgetGroundCodeMisses()` in `beforeEach`; use `vi.useFakeTimers` for 04.

1. `test_01_a_stargrunt_code_is_found_without_asking_dirtside`
2. `test_02_a_404_on_stargrunt_falls_through_to_dirtside`
3. `test_03_a_404_everywhere_is_not_found` (two requests)
4. `test_04_a_repeat_miss_inside_twenty_seconds_makes_no_request` (and after 21 s it asks again)
5. `test_05_a_429_stops_at_once_with_the_servers_sentence` (dirtside never asked; not remembered)
6. `test_06_another_failure_stops_with_its_message`
7. `test_07_a_disabled_engine_is_never_asked`
8. `test_08_text_that_is_not_a_room_code_makes_no_request` (a game code containing a colon, one word, empty)
9. `test_09_the_code_is_normalised_before_asking` (lower case with spaces between the words reaches the client as the form `normalizeJoinCode` gives)

## Acceptance

Tests 01 to 09 pass; `libSurface.test.ts` passes; `tsc`, `eslint` clean.
