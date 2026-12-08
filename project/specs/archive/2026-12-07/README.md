# Luna spec queue, 2026-12-07: workflow redesign, Phases 0 and 1

Written 2026-12-07 for `run_specs.py` (`/home/caleb/Projects/codex-luna`). Worktree
`/home/caleb/Projects/ForceSignal-luna`, branch `luna/2026-12-07-redesign-p01`, taken from
`feat/profile-lock` at `3a033b0` (the ship-profile lock, PR pending). Run it with
`python3 /home/caleb/Projects/codex-luna/run_specs.py --repo /home/caleb/Projects/ForceSignal-luna`.

The source of the work is the UX review in `project/specs/reference/PROPOSAL.md` (a copy of
`owner-review-artifacts/forcesignal-ux/PROPOSAL.md`; section 8 is the phased plan, section 9 the
questions). This queue is **all of Phase 0 (work packages 0.1 to 0.7) and Phase 1 (1.1 to 1.11)**. It does
not start Phase 2. The app stays one long page; this queue opens the doors that were only painted shut and
adds the server changes the later screens need.

The earlier queue (2026-12-04, Dirtside assault focus) is in `archive/2026-12-04/` with its reports, so its
reports cannot satisfy these specs.

## Decisions

Owner, 2026-12-07:

- **D1** The host presses **Start battle** once everyone is ready. There is a **Not ready** button.
- **D3** Each phone auto-reveals; movement resolves when the last reveal lands; either player may advance
  once all ships have fired.
- **D4** The host may send everyone back to setup on turn 1 before any order is locked. "Play starts" means
  the first locked order. The ship-profile lock (commit `3a033b0`) is real and is built on: it now applies
  from the first locked order, and profile edits stay allowed while setup is reopened.

Decided by the agent (owner may revisit), using the proposal's recommendations. Spec 99 records them in
`docs/roadmap.md`:

- **D2** An offline seat may be reclaimed with the room code. Both players see it in the log. No new seats
  can be added after the battle starts.
- **D5** Ground games use room codes from the Full Thrust generator (the long token keeps working).
- **D6** The legal notice collapses to one line plus a Details link after the first visit. (Phase 2.5, not in
  this queue.)
- **D7** Ground games get a per-phone side preference. (Phase 5, not in this queue.)
- **D8** No ground undo.
- **D9** A ship with zero numbers gets a warning, not a refusal. (In this queue: the Start battle summary
  names such ships; the server does not refuse.)

## How the Phase 0 / Phase 1 overlaps were resolved

| Overlap | Resolution |
|---|---|
| 0.1 Not ready vs D1 Start battle (1.3) | Built once, together, in the web spec 17 (Not ready, Start battle, the banner). The pure logic is spec 15. 0.1 needs no server change, so it is not held back by 1.3. |
| 0.7 honest leave text vs 1.4 seat reclaim | **0.7 is superseded and not built as written.** Telling the player "rejoining makes a new player" would be false the moment 1.4 lands, and 1.4 is in this queue. Spec 22 rewrites the leave confirmation once, to say what is true after 1.4 (the seat can be taken back with the room code while it is offline). |
| 0.4 auto-reveal vs 1.10 movement without the host tap | Both kept, in order: 0.4 (spec 20) makes each phone reveal by itself and keeps the manual Reveal button as the fallback when a salt is missing; 1.10 (specs 05, 08) makes the server resolve movement on the last reveal. The host's Advance Turn in Movement stays only for restored matches that are still in Movement. |
| 0.2 re-plot after Resume vs 1.11 reopen setup | Independent. 0.2 is within order entry; 1.11 is back to setup. Both use the lib `lib/orderLock.ts` (spec 16) and `lib/playStarted.ts` (spec 16). |
| 1.5 no new seats mid-battle vs the old join flow | The restored-match rule ("claim your seat") keeps its message and is checked first; 1.5 adds the "battle has started" refusal after it. |
| 1.3 explicit start and 1.10 break about 30 .NET test files that rely on "ready starts the match" and on "advance moves the ships" | Done in five small steps so the suite stays green at every step: add the new behaviour behind a flag (04, 05), migrate the tests to flag-agnostic helpers (06, 07), then flip the defaults and delete the flags (08). |
| 1.7 ground numbers after create, 1.6, 1.8, 1.9 UI | The server and API client halves are in full (specs 11 to 14). The UI for 1.7 is **not** built: it belongs to Phase 5.1 (the ground setup board). The UI for 1.6, 1.8 and 1.9 is the minimum on the existing pages (specs 26, 27). |
| D4 vs the committed profile lock | The committed rule is "profile edits only in FleetSetup". D4 moves its start to the first locked order, so it becomes one helper on the server (`ProfilesLocked`, spec 09) and one on the client (`playHasStarted`, spec 16), and the two must agree. |

## Queue

Locks: `dotnet` serialises everything that builds .NET. `maintsx` serialises everything that edits
`main.tsx` or `main.test.tsx`. `groundviews` serialises everything that edits `StarGruntView.tsx` or
`DirtsideView.tsx`. Specs with no lock are web-only on files nobody else owns and can run beside a .NET
spec.

| Spec | Task | Work packages | Depends | Locks |
|---|---|---|---|---|
| 01 contracts-skeleton | C# records, interface members, routes, stub bodies; TS types and `lib/matchApi.ts` | all server | none | dotnet |
| 02 remove-ship | Remove ship (FleetSetup, owner) | 1.1 | 04 | dotnet |
| 03 fleet-remove-rename | Remove and rename fleet | 1.2 | 04 | dotnet |
| 04 start-match-service | `StartMatch`, behind `AutoStartOnReady` | 1.3 (a) | 01 | dotnet |
| 05 movement-on-last-reveal | Movement resolves on the last reveal; guest may close finished firing, behind `ResolveMovementOnLastReveal` | 1.10 (a) | 04 | dotnet |
| 06 migrate-tests-a | Application tests, first half, to the `TestFlow` helpers | 1.3/1.10 (b) | 05 | dotnet |
| 07 migrate-tests-b | Application tests, second half, and Api tests, to the helpers | 1.3/1.10 (b) | 05 | dotnet |
| 08 flip-flow | Flip both flags, delete them, rewrite the tests that assert the old phases | 1.3/1.10 (c) | 06, 07 | dotnet |
| 09 reopen-setup | `ReopenSetup`; `ProfilesLocked` (D4) | 1.11, D4 | 08 | dotnet |
| 10 seats | Reclaim an offline seat; no new seats after setup | 1.4, 1.5 | 08 | dotnet |
| 11 ground-units-server | Remove and replace a unit at turn 0, both engines | 1.6 | 01 | dotnet |
| 12 ground-profile-server | Set the numbers after create, at turn 0 | 1.7 | 11 | dotnet |
| 13 ground-end-server | End a ground game | 1.8 | 12 | dotnet |
| 14 ground-codes-server | Short room codes for ground games | 1.9 | 13 | dotnet |
| 15 nextstep-commands | `nextStep.ts`: unready, start, reopen, either-player advance, summary and warnings | 0.1, D1, D3, D9 | none | none |
| 16 play-and-lock-libs | `lib/playStarted.ts`, `lib/orderLock.ts` | D4, 0.2 | 01 | none |
| 17 main-ready-start | Not ready, Start battle in the page | 0.1, 1.3 UI | 04, 15 | maintsx |
| 18 main-replot | Re-plot after Resume Plotting | 0.2 | 16 | maintsx |
| 19 main-card-follows-phase | Fire card opens in Firing, helm in order entry | 0.3 | none | maintsx |
| 20 main-auto-reveal | Each phone reveals by itself | 0.4 | none | maintsx |
| 21 main-remove-ship-fleet | Remove ship, remove and rename fleet in the page | 1.1, 1.2 UI | 01 | maintsx |
| 22 main-seat-reclaim | Join offers "Take this seat back"; honest leave text | 1.4 UI, 0.7 | 01 | maintsx |
| 23 main-reopen-and-profile-lock | Back to setup button; the profile lock follows `playHasStarted` | 1.11 UI, D4 | 01, 16 | maintsx |
| 24 ground-feedback-bar | Refusals and status inside the ground next-step bar | 0.5 | none | groundviews |
| 25 ground-join-first | Join a game before the numbers form | 0.6 | 24 | groundviews |
| 26 ground-roster-edit-ui | Edit and Remove on roster cards at turn 0 | 1.6 UI | 11, 25 | groundviews |
| 27 ground-end-and-code-ui | Finish game, concluded state, short code share and join | 1.8, 1.9 UI | 13, 14, 26 | groundviews |
| 28 e2e-seed-and-smoke | Update the Playwright seed and smoke script; one new two-phone spec (written, not run) | follow-up | 17, 20, 23 | none |
| 99 roadmap-fold | Fold the reports into `docs/roadmap.md` with a work-package table | all | all | After: all |

## File ownership

One owner per file at any moment. A file listed for several specs passes from one owner to the next in
`Depends:`/number order, and the lock above makes sure two of them never run at once. A spec edits a shared
file only in the lines it names.

| File or folder | Owner(s), in order |
|---|---|
| `src/ForceSignal.Contracts/Matches/MatchSetupContracts.cs` (new) | 01 |
| `src/ForceSignal.Contracts/Matches/MatchContracts.cs` | 01 (two optional fields only) |
| `src/ForceSignal.Application/Matches/InMemoryMatchService.cs` | 01 (interface), then 04, 05, 08, 09, 10, 14 (`CreateJoinCode` only) in their named methods |
| `InMemoryMatchService.RemoveShip.cs`, `.FleetEdit.cs` (new) | 01 stub, then 02, 03 |
| `InMemoryMatchService.Start.cs`, `.Reopen.cs`, `.Movement.cs` (new) | 01 stub then 04; 01 stub then 09; 05 |
| `InMemoryMatchService.Restore.cs` | 10 |
| `src/ForceSignal.Api/Endpoints/MatchEndpoints.cs` | 01 (all five new routes), then 10 (seat fields only) |
| `tests/ForceSignal.Application.Tests/TestFlow.cs` (new) | 04, then 05 |
| `tests/ForceSignal.Application.Tests/InMemoryMatchService*Tests.cs` (existing) | 06 (first half), 07 (second half), 08 (rewrites), where `06`/`07` file lists split them |
| Ground: `StarGruntGame.cs`, `DirtsideGame.cs`, `*GameService.cs`, `GroundCombatEndpoints.cs`, both contracts files, `GroundGameRecord.cs`, `GroundGameGuards.cs`, `*Mapping.cs` | 11, 12, 13, 14 in order |
| `src/ForceSignal.Web/src/types.ts` | 01, then 13 (`concluded`) and 14 (`joinCode`) on the two ground snapshot types only |
| `src/ForceSignal.Web/src/lib/api.ts` | 11 only (adds `put` and `del`) |
| `src/ForceSignal.Web/src/lib/matchApi.ts` (new) | 01 |
| `src/ForceSignal.Web/src/lib/nextStep.ts` + test | 15 |
| `lib/playStarted.ts`, `lib/orderLock.ts` (new) + tests | 16 |
| `src/ForceSignal.Web/src/main.tsx`, `main.test.tsx` | 17, 18, 19, 20, 21, 22, 23 in order; new tests go in each spec's own `main.<topic>.test.tsx` |
| `components/FleetOrdersTable.tsx` | 18 |
| `components/NextStepBanner.tsx` | 17 |
| `components/ground/GroundNextStep.tsx` | 24 |
| `lib/groundNextStep.ts` + test | 27 |
| `components/ground/StarGruntView.tsx`, `DirtsideView.tsx` | 24, 25, 26, 27 in order |
| `lib/starGruntApi.ts`, `lib/dirtsideApi.ts` | 11, 12, 13, 14 (client functions only) |
| `components/ground/GroundShare.tsx` | 25 (`onTextChange`), then 27 |
| `lib/groundShare.ts` + test | 27 |
| `e2e-ground/fullThrustSeed.ts`, `scripts/two-player-smoke.py`, `e2e-ground/phoneLayout.spec.ts`, new `e2e-ground/setupDoors.spec.ts` | 28 (25 may add one assertion to `phoneLayout.spec.ts`; see its spec) |
| `docs/roadmap.md` | 99 only |
| `project/specs/reports/NN.md` | spec NN |
| `project/specs/run-tests.py`, `runner.json`, `_PREAMBLE.md`, this file, the specs, `reference/` | not owned by any agent; never edit |

## Binding names

### C# (namespace `ForceSignal.Contracts.Matches`, file `MatchSetupContracts.cs`)

```csharp
public sealed record RemoveShipRequest(string ParticipantToken);
public sealed record RemoveFleetRequest(string ParticipantToken);
public sealed record UpdateFleetRequest(string ParticipantToken, string Name, string? Faction, string? FleetColor = null);
public sealed record StartMatchRequest(string ParticipantToken);
public sealed record ReopenSetupRequest(string ParticipantToken);
```

`MatchSeatDto` gains a last parameter `bool IsOnline = false`. `MatchIdentityDto` gains a last parameter
`bool HasOfflineSeats = false`. Both are optional so no existing call site changes.

### `IMatchService` additions (all return `MatchSnapshotDto`)

`RemoveShip(Guid shipId, RemoveShipRequest request)`, `RemoveFleet(Guid fleetId, RemoveFleetRequest request)`,
`UpdateFleet(Guid fleetId, UpdateFleetRequest request)`, `StartMatch(Guid matchId, StartMatchRequest request)`,
`ReopenSetup(Guid matchId, ReopenSetupRequest request)`.

### Routes (all `POST`, all broadcast a snapshot change, reason in brackets)

| Route | Service call | Reason |
|---|---|---|
| `/api/ships/{shipId}/remove` | `RemoveShip` | `ShipRemoved` |
| `/api/fleets/{fleetId}/remove` | `RemoveFleet` | `FleetRemoved` |
| `/api/fleets/{fleetId}` | `UpdateFleet` | `FleetUpdated` |
| `/api/matches/{matchId}/start` | `StartMatch` | `MatchStarted` |
| `/api/matches/{matchId}/reopen-setup` | `ReopenSetup` | `SetupReopened` |

Existing routes that change meaning: `POST /api/matches/{id}/participants/me/ready` (no longer starts the
battle, refused outside FleetSetup, spec 08); `POST /api/matches/{id}/seats/{participantId}/claim` (an
offline claimed seat is claimable, spec 10); `GET /api/matches/by-code/{code}` (`hasOfflineSeats`);
`POST /api/matches/join` (refused after FleetSetup, spec 10); `POST /api/matches/{id}/turns/current/advance`
(any participant when no ship is left to fire, spec 05).

Ground (specs 11 to 14): `DELETE /api/{engine}/games/{gameId}/units/{unitId}`;
`PUT /api/{engine}/games/{gameId}/units/{unitId}` (body = the add-unit request; remove plus add in one call);
`PUT /api/{engine}/games/{gameId}/profile`; `POST /api/{engine}/games/{gameId}/end` (body
`{ "concludedBy": "<free text, device label>" }`); `POST /api/{engine}/games/join` (body `{ "joinCode": "..." }`
returns the same handle shape as create). `{engine}` is `stargrunt` or `dirtside`. All but `join` need the
`X-Game-Token` header like the existing routes.

### Service flags and test helpers (removed in spec 08)

`InMemoryMatchService.AutoStartOnReady` (public bool, default `true` until spec 08): when true `SetReady`
starts the battle as before. `InMemoryMatchService.ResolveMovementOnLastReveal` (public bool, default `false`
until spec 08). `tests/ForceSignal.Application.Tests/TestFlow.cs`:
`public static MatchSnapshotDto StartBattle(InMemoryMatchService service, Guid matchId, string ownerToken)`
(starts only if the phase is still `FleetSetup`, otherwise returns the current snapshot) and
`public static MatchSnapshotDto FinishMovement(InMemoryMatchService service, Guid matchId, string ownerToken)`
(advances only if the phase is `Movement`, otherwise returns the current snapshot). Both work under either
flag setting, which is the point.

### Server rule helpers (private, in `InMemoryMatchService`)

`OpenOrderEntry(MatchState match)` (spec 04: the phase change, its two log lines and the "Start of order
entry" ship-state snapshot, used by `StartMatch` and by the legacy auto-start); `ResolveMovementAndOpenFiring(MatchState match)`
(spec 05: the body of `AdvanceTurn`'s Movement branch); `ProfilesLocked(MatchState match)` (spec 09): true
unless the phase is `FleetSetup`, or the phase is `OrderEntry`, the turn is 1 and `match.Commitments.Count == 0`.

### Web

`lib/matchApi.ts` (spec 01), each returns the new `MatchSnapshot` unless noted; `token` is the participant token:
`setReady(matchId, token, isReady)`, `startMatch(matchId, token)`, `reopenSetup(matchId, token)`,
`removeShip(token, shipId)`, `removeFleet(token, fleetId)`, `updateFleet(token, fleetId, { name, faction, fleetColor })`,
`lookupRoom(joinCode)` (returns `MatchIdentity`), `listSeats(matchId, joinCode)` (returns `MatchSeat[]`),
`claimSeat(matchId, participantId, displayName, joinCode)` (returns `Session`). Each wraps `post`/`get` from
`lib/api.ts` with exactly the path and body shown under Routes.

`types.ts` (spec 01): `MatchSeat.isOnline?: boolean`, `MatchIdentity.hasOfflineSeats?: boolean`,
`export type LockedOrder = { velocityDelta: number; turnSteps: number; turnDirection: TurnDirection; turnManeuvers?: TurnManeuver[]; salt: string }`,
and `DraftOrder.lockedAs?: LockedOrder`.

`lib/nextStep.ts` (spec 15): `MatchCommands` gains `unready: CommandState`, `start: CommandState`,
`startBlocker: string | null`, `startSummary: string | null`, `reopenSetup: boolean`; and the exported
`shipWarnings(snapshot, meId?): string[]`.

`lib/playStarted.ts` (spec 16): `playHasStarted(snapshot)`, `shipProfilesLocked(snapshot)` (same value),
`canReopenSetup(snapshot)`. `lib/orderLock.ts` (spec 16): `markLocked(draft)`, `orderToReveal(draft)`,
`changedSinceLock(draft)`, `editLockedDraft(draft, patch, newSalt)`, `needsLock(draft, isCommitted)`.

Test titles: `test_NN_<short_name>` (web), `TestNN_<ShortName>` (C#).

## State transitions, worked examples (the source of truth for the tests)

Full Thrust, after the queue (server):

1. FleetSetup; Blue (host) and Red both ready; each has a ship; rules playable; Blue calls `start`
   -> phase `OrderEntry`, turn 1, log "All crews ready. Order entry opened.", both ready flags stay true.
2. FleetSetup; both ready; Red calls `start` -> refused 403 (only the host starts).
3. FleetSetup; Blue ready, Red not -> Blue calls `start` -> 400, message contains "Red Admiral" and "ready".
4. FleetSetup; both press ready (the second ready call) -> phase is still `FleetSetup` (ready no longer starts).
5. FleetSetup; Red calls ready with `isReady:false` -> Red `isReady` false; allowed any time before start.
6. OrderEntry turn 1, no commitments; Blue calls `reopen-setup` -> phase `FleetSetup`, every `isReady` false,
   every `ordersComplete` false, turn still 1. Blue ready, Red ready, Blue `start` -> OrderEntry turn 1 again.
7. OrderEntry turn 1; Red has locked one ship -> `reopen-setup` -> 400 (play has started).
8. Reveal: Blue and Red each have one locked ship; Blue reveals (phase `Reveal`), Red reveals (the last)
   -> in the same call phase becomes `Firing`, `firingParticipantId` is set, `movementResults` hold both ships.
9. Firing with every ship done (`firingParticipantId` null); Red (a guest) calls `advance` -> turn 2,
   phase `OrderEntry`. While `firingParticipantId` is set a guest calling `advance` -> 403.
10. A restored match saved in phase `Movement` still advances with the host's `advance` call.
11. Red's phone sleeps (offline), a new device calls `claim` on Red's seat with the room code -> a new token,
    the old token is rejected, the log says Red took the seat back, Red's fleet and ships are unchanged.
12. OrderEntry turn 2; a new player calls `join` -> 400 "This battle has started. Take back an empty seat or
    ask the host for a snapshot."

## Test tooling (verified 2026-12-07 in this worktree)

Baselines taken in `ForceSignal-luna` at `3a033b0` before any spec:

- Web: `npm test` in `src/ForceSignal.Web`: `tsc --noEmit`, `eslint .`, vitest: **55 files, 556 tests** pass,
  about 46 s.
- .NET: `dotnet test ForceSignal.slnx`: **1,741 tests** pass (Domain 94, GroundCombat 124, FullThrust 166,
  StarGrunt 318, Dirtside 335, Infrastructure 14, Application 545, Api 145), about 90 s.
- `node_modules` is a real directory of per-package symlinks into the main checkout's
  `src/ForceSignal.Web/node_modules`, with writable `.vite`, `.vite-temp` and `.tmp`. The main checkout's
  `package-lock.json` differs from this branch's in a few transitive entries; the run above shows the
  installed set is enough for this branch. Recreate the directory the same way if it is lost.
- NuGet packages come from `~/.nuget/packages`. The worktree was restored once
  (`dotnet restore ForceSignal.slnx`, offline from the cache); after that `dotnet test --no-restore` works.
  `--no-restore` on a tree that was never restored runs nothing and exits 0, silently: restore first.
- `project/specs/run-tests.py` is the single entry point the runner and the agents use.

## What can and cannot run here

The Playwright specs (`e2e-ground/*.spec.ts`, `e2e/*`, `scripts/two-player-smoke.py`) need a running API
(`dotnet run`), the Vite dev server, a Chromium and open loopback ports. What was checked: a bwrap sandbox
shaped like the agents' (read-only root, writable worktree) can run `chrome-headless-shell` with
`--no-sandbox` and can bind and reach `127.0.0.1`. What was **not** checked: the Codex sandbox itself, or
a complete e2e run. So **no spec in this queue runs Playwright**. Spec 28 keeps the e2e seed, the smoke
script and one new two-phone spec in step with the new flow; the runner covers them only through `tsc` and
`eslint` (which lint `e2e-ground`), and a person or Claude runs them after the queue:
`cd src/ForceSignal.Web && npx playwright test -c playwright.ground.config.ts e2e-ground/setupDoors.spec.ts`
with `CHROMIUM_PATH` set to an installed Chromium.
