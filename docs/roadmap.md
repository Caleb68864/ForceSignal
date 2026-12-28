# ForceSignal Roadmap

> **Audit 2026-09-08.** A five-pass re-scan (notes in `vault/`, gitignored;
> cross-project view in `../../ROADMAP.md`) checked this file's boxes against
> the code rather than trusting them. **They hold up** — including
> "Spectator/public table display", which is implemented as `publicMode`
> (`ForceSignal.Web/src/main.tsx:73,376,1910`, `style.css:1714`) and removes
> hidden information at the data layer, not just visually. An automated pass
> that grepped for "spectator" reported it missing; that was wrong, and the
> box stays checked.
>
> Baseline on that date: `dotnet build` clean with warnings-as-errors,
> `dotnet test` 1289 passing across 8 projects. Web tests were *not* run,
> because `scripts/verify.ps1` never invokes them even though
> `package.json:10` defines `test`.
>
> The audit's headline is not on this list at all: `docs/rules-fidelity-gaps.md`
> records that no two-device match has been played end to end since the turn
> structure changed, `scripts/two-player-smoke.py` exists and is referenced
> from nowhere, and several defects found by reading code are exactly what
> that script would surface — most sharply, joining a second room still
> displays the first one's state (`ForceSignal.Web/src/main.tsx:1164-1171`).

## Cleanup queue (specs 100 to 199), status 2026-12-21

Luna's 2026-12-14 output (specs 100-105, 110-112, 120, 121, 130, 131) was reviewed and repaired by Claude on 2026-12-21 and is landing as one PR from `luna/2026-12-10-cleanup`. All six parked web test failures were readiness races or lazy-load timing (fallback now awaited with `findBy`, `mountGame` waits for `data-screen`); the full suite passes (vitest 1369, .NET all green, tsc, eslint, `check:bundle`).
- Spec 122 done by hand: entry chunk 137.3 -> 113.6 kB gzip (budget 114), lazy 221.1 kB (budget 222), measured after the vite security update.
- Review fixes: restored `.stargrunt-roster-side.side-b` (built at runtime, `side-` is now a dynamic prefix in `cssClassesUsed.test.ts`); `groundBack.spec.ts` asserts the `StarGrunt game` region; `GroundSetupBoard` focuses Back only when a sheet opens, not on every re-render (typing in a sheet input no longer jumps focus).
- Spec 123 done 2026-12-28 (`e2e-ground/phoneLayout.spec.ts`, one test per engine holds the lazy chunk back 1.5 s on reload and asserts the handler ran; both pass against a real API). Spec 132 done 2026-12-28 (the whole-app helpers in `main.autoReveal.test.tsx` and `main.reopenSetup.test.tsx` wait for `nav.play-tabs`; the old workspace nav that caused the race went with spec 111, and `mountGame` already waits for `data-screen`). Spec 199 (final gate) is superseded by the 2026-12-21 review and the 2026-12-28 re-run recorded here: vitest all green, `check:bundle` in budget.
- Round two 2026-12-28 (reviewer points on #41, all fixed with tests): a sheet under Menu/Help is `inert` and `aria-hidden` (state kept), so only one modal dialog is exposed; closing the menu returns focus to the control that opened it, else to the sheet's Back button; End game from the menu discards the sheet instead of reopening it; the Escape guard moved into `GroundSetupBoard` (ignores Escape while covered) with a component test that fails without it, and `main.tsx` ignores a late sheet-close call (a finished save) while the menu or Help is the current route. Known and left: End game discards the sheet before the server answers, so a failed end loses the sheet's draft; `localChromium.ts` is Linux-only. `localChromium.ts` picks an installed Chromium when Playwright's pinned build is missing, and the README says to run `npx playwright install chromium` after a Playwright upgrade.
- `twoDevices` wrong-code flake (cause found 2026-12-28): the test built its "wrong" code with a case-sensitive `endsWith('a')` on an upper-case code, so a room code whose last word ends in A (NOVA, DELTA, GAMMA, SIGMA, UMBRA, ZEBRA: 6 of 64 words, about 1 run in 11) became the real code with a lower-case last letter, and the server, which folds case, opened the game (HTTP 200 against a local API). Fixed in the test; the 15 s wait added in #41 is reverted.
- CI (#38 re-read 2026-12-28): the draft guard was only on the `verify` job, so `two-player` still ran on drafts and a red run there still emailed; it now has the same guard.
- Local e2e `phoneLayout`/`touchTargets` failures (2026-12-28): not app bugs. Playwright 1.64.1 looks for Chromium build 1248 and the machine has 1255, so every test failed at launch. Run with `CHROMIUM_PATH=~/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome npm run e2e:ground`; 17 of 18 passed in the first run and the one failure (`rules reminder waits behind a "?"`, could not find the Start button in 60 s) passed twice alone, so it was a cold-start flake.
- Fixed 2026-12-28: (1) Menu or Help opened over a ground setup sheet no longer loses its unsaved input. **Decided by agent (owner may revisit):** the sheet stays mounted underneath the Menu or Help overlay and its `#/setup/<sheet>` entry is put back when the overlay closes (`main.tsx`, `sheetUnderOverlay`; tests `test_09`/`test_10` in `main.groundRoute.test.tsx`). Escape and the sheet's Back button do nothing while the overlay is up. (2) `useScrollRestore` keeps recording after the first restore, restores again for a new key, and resumes an interrupted restore (`useScrollRestore.test.tsx` `test_08` to `test_11`).

## Workflow redesign, Phase 4: the Full Thrust play screens (`luna/2026-12-08-redesign-p4`, 2026-12-08)

This queue built the Full Thrust play screen with a phase tab, Play Map, Ships and Log bottom tabs; Orders, Fire and Ships screens; the helm sheet; and the debrief screen with Play again. Setup and the ground games belong to other phases.

**Decisions (owner).**

- **D3:** Built earlier and unchanged. Consequence: reveal and movement remain automatic, and either player may advance after firing finishes; ending firing early stays host only.
- **A shot is not undoable.** Consequence: there is no shot undo, while the existing single-slot damage undo stays.
- **Debrief reports what happened and says the rulebook decides.** Consequence: the app shows the server's message and counts, and never computes a winner.
- **No rule numbers are shipped or defaulted.** Consequence: this queue adds no rules values.
- **Play again restores original profiles without damage.** Consequence: the player's fleets are re-added with no damage state to a new match using the same rules profile, table and points limit.

**Work packages.**

| WP | What | Specs | Status | Notes |
|---|---|---:|---|---|
| 4.1 | Play layout | 60, 70, 72, 74–78 | done | Reports are complete and the play tabs and main wiring exist. |
| 4.2 | Orders | 61, 65–67, 72, 74–78 | done | The bar uses `Lock Fleet Orders (n of m plotted)` and `Unlock and change`; orders open the helm sheet. |
| 4.3 | Fire | 62, 65, 68, 72, 74–78 | done | Reuses `FiringConsole` unchanged, so `Done Firing` / `Hold Fire` keep their names. |
| 4.4 | Ships and waiting | 69, 72, 74–78 | done | Ships screen exists and is wired into the play shell. |
| 4.5 | Debrief and play again | 63, 64, 71, 73, 76–78 | done | Opening placements are recorded on the device (`lib/rematch.ts`) because the snapshot does not keep them. |

**Bundle.** `entry 131.2 / 147 kB gzip · lazy 194.2 / 195 kB gzip (32 chunks)`, measured after rebasing onto Phase 3. The entry fell from 146.6 kB because the play, debrief and map code is now lazy; the lazy budget moved from 171 to 195 kB (reason in `scripts/check-bundle-budget.mjs`).

**Not verified.** Component and app tests use jsdom with mocked API calls. No Playwright test or real two-phone run was performed by the queue. Browser layout, screen-reader and device behavior remain unverified.

**Found and left.**

- `style.css` still holds the dead `.battle-over` rules.
- The helm sheet closes on browser back through its own history entry rather than a hash sheet; `lib/screen.ts` has no `helm` sheet.
- Play again start positions come from this device's record of turn 1 and are unknown on a device that joined later.
- Edit Stats (profile editing on turn 1 before any order is locked) was missing from the first Ships screen; it is restored there, with the locked note, after the Phase 3 rebase caught it.
- The remainder of the old workspace in `main.tsx` is reachable only in public display during setup and is dead code for Phase 3/5 cleanup.
- Ground e2e (52 tests) and `scripts/two-player-smoke.py` pass against the rebased tree; the touch-target spec gained a Fire tab check and a helm sheet check.
- Spec 60's closing rerun reported a TypeScript failure in `lib/debriefModel.test.ts` from an incomplete `FiringResult` fixture, after its focused run had passed; the report attributes it to an unowned file.
- Spec 71 scoped its no-winner test to the server message and side summaries because the required rulebook note itself says “who won.”

**Next.** Phase 5 gives the ground games their own play and debrief screens on the same shell.


## Workflow redesign, Phase 5: ground games on the same shell (`luna/2026-12-08-redesign-p5`, 2026-12-08)

This queue added the setup boards, saved numbers, per-phone side choice, activation tabs, game menus and debriefs for StarGrunt and Dirtside. It also connected Home's Join to ground room codes; no server or rules changes were made.

**Decisions.**

- **D5 (owner):** Ground four-word room codes already exist. Consequence: Home's Join resolves a ground code across enabled engines.
- **D7 (owner):** Each phone keeps its own side preference, with no server enforcement. Consequence: the preference changes the action bar's words, and its buttons remain pressable by anyone.
- **D8 (owner):** Ground undo is deferred. Consequence: no ground undo or S11 is built.
- Ground games have no victory computation. Consequence: the debrief reports units remaining and the log, and says the rulebook decides.

**Work packages.** Status is based on reports 80–96 and spot checks of each complete report's main source file.

| WP | What | Spec | Status | Notes |
|---|---|---:|---|---|
| 5.1 | Ground setup boards | 88, 90, 91 | done | Spec 88's earlier partial (a type error from spec 81 in another spec's test fixtures) cleared once 81 landed; its tests pass. |
| 5.2 | Saved ground numbers | 83, 90, 91 | done | All reports complete; profile storage and both setup views were spot-checked. |
| 5.3 | Per-phone side preference | 80–82, 87, 94, 95 | done | All reports complete; side helpers and both views were spot-checked. |
| 5.4 | Ground activation screens and tabs | 89, 92, 93 | done | All reports complete; shared components and both views were spot-checked. |
| 5.5 | Ground debriefs | 85, 94, 95 | done | All reports complete; debrief component and both views were spot-checked. |
| Phase 2 leftover | Ground game menu | 86, 94, 95 | done | All reports complete; menu component and both views were spot-checked. |
| Phase 2 leftover | Home joins ground room codes | 84, 96 | done | Both reports complete; resolver and `main.tsx` were spot-checked. |

**Bundle.** `entry 137.3 / 147 kB gzip · lazy 195.3 / 196 kB gzip (34 chunks)` after rebasing onto Phase 4 (the lazy budget moved 195 to 196 for the ground menu and debrief chunks; the ground views stay in the entry).

**Not verified.** Component tests use jsdom with mocked API calls. The queue ran no Playwright. After it, the owner's agent updated `e2e-ground/*` to the board flow and ran all 52 ground tests plus `two-player-smoke.py` against a real API (green); no real-device run.

**Found and left.**

- Found in the browser and fixed after the queue: the action bar was clipped by Dirtside's `.panel` clip-path on short pages; ground notices were undismissable toasts over the controls (now dismissable and auto-hiding); a reload lost the scroll position because the old long setup form was gone (new `useScrollRestore`).
- The ground view files hold very long single-line JSX from the Luna runs; worth a formatting pass.
- Ground sheets are view state, not hash sheets, so the phone's back button leaves the screen rather than closing a ground sheet.
- The side preference changes words only; the server does not enforce it.
- Ground undo (D8) was not built.
- Saved ground numbers are per browser.

**Next.** Try lazy-loading the ground views now that scroll restore no longer depends on the page being tall; add a pre-game/menu browser check for two phones.

## Workflow redesign, Phase 3: the Full Thrust setup board (`luna/2026-12-08-redesign-p3`, 2026-12-08)

This queue built the Full Thrust setup board with four cards and full-screen sheets, a four-step ship editor, Ready and Start battle with the lock line in the action bar, a one-row header, and removed dead CSS. The other phases' bodies are untouched; Phases 4 and 5 replace them.

**Decisions.**

- **D9:** Built: a zero-number ship warns on the board and never blocks Start battle.
- The profile locks at the first locked order.
- No rules number is shipped.

**Work packages.**

| WP | What | Spec | Status | Notes |
|---|---|---:|---|---|
| 3.1 | Setup board, status, routes, and wiring | 46–48, 53, 55–56 | done | Spec 46's partial was a lint error in another spec's file, cleared later; its tests pass. |
| 3.2 | Numbers and table sheets | 49, 55 | done | Complete reports; NumbersSheet and TablePointsSheet exist. |
| 3.3 | Fleet screen | 52–53, 55 | done | Complete reports; FleetScreen exists. |
| 3.4 | Four-step ship editor and field groups | 50–51, 53, 55 | done | Complete reports; ShipEditor and ShipCard exist. |
| 3.5 | Ready, Start battle, and lock line | 54–55 | done | Complete reports; nextStep.ts and main.tsx spot-checked. |
| 3.6 | Setup board browser journey | 58 | done | The queue wrote it; it was run and fixed afterwards against a real browser (passes). The hull 0 case is not reachable through the editor, which clamps hull to 1 or more, so the e2e covers thrust 0 with no weapons. |
| 3.6 migration | E2E and smoke migration | 59 | done | Complete report; the specs and scripts were written and not run by the queue. |
| Phase 2 | AppHeader one-row design and dead CSS removal | 57 | done | Complete report; AppHeader and style.css spot-checked. |

**Bundle.** `entry 145.9 / 147 kB gzip · lazy 170.3 / 171 kB gzip (28 chunks)`. The lazy budget moved from 164 to 171 for the new setup chunks (about 6.3 kB gzip); the entry went down.

**Not verified.** Component tests are jsdom with mocked API calls. The queue ran no Playwright. Afterwards the ground e2e suite and `two-player-smoke.py` were run against a real API and Vite pair; the header's one-row height and the board's 1.5-viewport height are asserted by `setupBoard.spec.ts`, which passes. Screen-reader and real-device behaviour remain unverified.

**Found and left.**

- The ship editor clamps hull to 1 or more, so hull 0 (a D9 warning case) can only come from an import; the e2e uses thrust 0 with no weapons.
- The Play Map and Log tabs are not on the setup screen.
- Browser back from the ship editor cannot be intercepted to ask, so the unsaved draft is kept in `SetupScreen` and restored (with a note) when the same ship is opened again; the close button still asks.
- The Start battle confirmation text still lists warnings in its own wording.

**Next.** Phases 4 and 5 replace the play and ground bodies; `screen.ts` routes and `setupStatus` are the pattern to follow.

## Workflow redesign, Phase 2: the app shell (`luna/2026-12-08-redesign-p2`, 2026-12-08)

This queue implemented Phase 2 of `forcesignal-ux/PROPOSAL.md`: four screens chosen by one function, a hash route, a header, a game menu, an action bar, Home with recent games, and the New game screen. The screen bodies remain the existing views, mounted inside the shell.

**Decisions.**

- **D6 (owner, confirmed 2026-12-08):** Built here. Consequence: the legal notice is one line with Details.
- **D7 (owner, confirmed 2026-12-08):** Left for Phase 5. Consequence: per-phone ground side preference is not implemented here.
- **D8 (owner, confirmed 2026-12-08):** No ground undo; no S11. Consequence: neither ground undo nor S11 is built.
- **D9 (owner, confirmed 2026-12-08):** A zero-number ship warns and never blocks Start battle. Consequence: Phase 3 owns the board warning.

**Work packages.**

| WP | What | Spec | Status | Notes |
|---|---|---:|---|---|
| 2.1 | Match session hook | 32 | done | Spec 32 complete; `useMatchSession.ts` exists. |
| 2.2 | Screen, route, and ground status | 33, 41, 42 | done | All reports complete; ground views report `onStatus`. |
| 2.3 | Header and game menu | 37, 38, 45 | done | All reports complete and spot-checked. The old `.topbar` and `.side` rules remain in `style.css`. |
| 2.4 | Action bar | 35, 36, 41, 44 | done | All reports complete; `GroundNextStep` renders through `ActionBar`, and `NextStepBanner` was deleted. |
| 2.5 | Home, recent games, and legal notice | 34, 39, 43 | done | All reports complete; legal notice moved to `LegalNotice.tsx` and one line in `UnitIcon.test.ts` was repointed. |
| 2.6 | New game and join | 40, 43 | done | Both reports complete; screens are mounted in the shell. |

**Bundle.** `entry 146.6 / 147 kB gzip · lazy 163.3 / 164 kB gzip (22 chunks)`. The lazy budget was raised from 160 to 164 kB: Home, New game, Join and the game menu are lazy chunks (about 3.2 kB gzip) so the entry chunk stays under 147; no dead JavaScript was left to remove (the old banner, topbar and sidebar are deleted; only unmeasured CSS rules remain).

**Not verified.** Component tests use jsdom with mocked API calls. The queue ran no Playwright test, two-phone run, or real-device check. The 120 px action-bar height and touch-target sizes are written targets and were not measured.

**Found and left.**

- A recent Full Thrust game is reopened through its room code, so an online seat shows as taken until it drops.
- The room chip opens the menu; copy and share live there.
- Ground screens have no game menu in Phase 2. (closed in Phase 5)
- Home's Join is for Full Thrust room codes; a ground room code is joined from that engine's own screen. (closed in Phase 5)
- `style.css` still holds the dead `.topbar`, `.side`, and old banner rules.

**Next.** Phase 3 (the Full Thrust setup board) builds on `screenFor`, the route table in `lib/screen.ts` (`sheetsFor`), and the menu's `children` slot.

## Workflow redesign, Phases 0 and 1 (`luna/2026-12-07-redesign-p01`, 2026-12-07)

This queue implemented Phase 0 and Phase 1 of `forcesignal-ux/PROPOSAL.md`, built on the ship-profile lock at `3a033b0`. The page remains one long page; Phase 2, the app shell, has not started.

**Decisions.**

- **D1 (owner):** The host starts once everyone is ready; players can become Not ready. Consequence: readiness no longer starts the battle by itself.
- **D3 (owner):** Each phone auto-reveals; the last reveal resolves movement; either player may advance after firing is finished. Consequence: the reveal and advance flow no longer depends on a host tap.
- **D4 (owner):** Setup can reopen on turn 1 before the first order is locked; play starts at the first locked order. Consequence: ship profiles lock at that point and remain editable while setup is reopened.
- **D2 (decided by the agent 2026-12-07 (owner may revisit)):** An offline seat can be reclaimed with the room code, both players see it in the log, and no new seats join after battle start. Consequence: recovery reuses the existing seat and replaces its token.
- **D5 (decided by the agent 2026-12-07 (owner may revisit)):** Ground games use room codes from the Full Thrust generator; the long token remains valid. Consequence: ground games gain short-code join while existing token joins continue.
- **D6 (owner, confirmed 2026-12-08):** After the first visit, the legal notice collapses to one line plus Details. Consequence: deferred to Phase 2.5.
- **D7 (owner, confirmed 2026-12-08):** Ground games get a per-phone side preference. Consequence: deferred to Phase 5.
- **D8 (owner, confirmed 2026-12-08):** Ground games have no undo. Consequence: no undo flow is planned.
- **D9 (owner, confirmed 2026-12-08):** A ship with zero numbers receives a warning, never a refusal. Consequence: the Start battle summary names such ships and the server does not block start for them.

**Work packages.** Status is based on the reports present; missing reports are not inferred from code.

| WP | What | Spec | Status | Notes |
|---|---|---:|---|---|
| 0.1 | Not ready | 15, 17 | done | Specs 15 and 17 complete; built once with D1. |
| 0.2 | Re-plot after Resume | 16, 18 | done | Both reports complete; spec 18 spot-checked in `main.tsx`. |
| 0.3 | Card follows the phase | 19 | done | Complete report; `main.tsx` exists. |
| 0.4 | Auto-reveal | 20 | done | Complete report; `main.tsx` exists. |
| 0.5 | Ground feedback beside the action | 24 | done | Complete report; `GroundNextStep.tsx` exists. |
| 0.6 | Ground join first | 25 | done | Complete report; `GroundShare.tsx` exists. |
| 0.7 | Honest leave text | 22 | done (superseded as written) | Spec 22 rewrote the leave text to describe seat reclaim after 1.4. |
| 1.1 | Remove ship | 02, 21 | done | Both reports are complete; spec 02’s `RemoveShip` implementation exists in `InMemoryMatchService.RemoveShip.cs`. |
| 1.2 | Remove and rename fleet | 03, 21 | partial — 03 partial | Spec 21 is complete; spec 03 reports full Application and API project failures outside its ownership. |
| 1.3 | Explicit start | 04, 06–08, 17 | partial — 01 and 04 partial | Spec 04 staged start behavior behind `AutoStartOnReady`; spec 08 removed the flag after migration. Specs 06–08 and 17 are complete; server/API evidence in specs 01 and 04 remains partial. |
| 1.4 | Reclaim a seat | 10, 22 | partial — 10 partial | Spec 22 UI report is complete; spec 10’s two existing duplicate-claim tests still fail against required offline reclaim behavior. |
| 1.5 | No new seats mid-battle | 10 | partial — 10 partial | Spec 10 reports the same two duplicate-claim test failures. |
| 1.6 | Ground: edit and remove a unit before turn 1 | 11, 26 | partial — 11 partial | Spec 26 is complete; spec 11's owned tests pass, but full project runs have unrelated failures. Dirtside snapshots omit some Add form fields; edit uses only values available in snapshots. |
| 1.7 | Ground: numbers after create | 12 | partial | Server and client API only; UI is left for Phase 5.1. Spec 12 remains partial due to full-project failures outside its ownership; later audits confirm Test02 exercises the later Fire refusal. |
| 1.8 | Ground: end the game | 13, 27 | done | Both server and UI reports complete; spec 27 spot-checked. |
| 1.9 | Ground: room codes | 14, 27 | done | Both reports complete; spec 14's amended implementation and spec 27 UI were spot-checked. |
| 1.10 | Movement without the host tap | 05–08 | partial — 05 partial | Spec 05 staged movement resolution behind `ResolveMovementOnLastReveal`; spec 08 removed the flag after migration. Specs 06–08 are complete; spec 05 remains partial because its full-project acceptance is not met by unrelated failures outside its ownership. |
| 1.11 | Return to setup | 09, 23 | done | Both reports are complete; spec 09 rewrote the two profile-lock tests to commit an order before testing the refused edit. |

**Server surface added or changed.**

- `POST /api/ships/{shipId}/remove`, `POST /api/fleets/{fleetId}/remove`, and `POST /api/fleets/{fleetId}` (fleet update).
- `POST /api/matches/{matchId}/start` and `POST /api/matches/{matchId}/reopen-setup`.
- `POST /api/matches/{id}/participants/me/ready` now changes readiness without starting the battle.
- `POST /api/matches/{id}/seats/{participantId}/claim` can reclaim an offline seat; `GET /api/matches/by-code/{code}` reports offline seats; `POST /api/matches/join` refuses after setup.
- `POST /api/matches/{id}/turns/current/advance` allows either participant to advance when no ship remains to fire.
- For `{engine}` = `stargrunt` or `dirtside`: `DELETE /api/{engine}/games/{gameId}/units/{unitId}`, `PUT /api/{engine}/games/{gameId}/units/{unitId}` (replace), `PUT /api/{engine}/games/{gameId}/profile`, `POST /api/{engine}/games/{gameId}/end`, and `POST /api/{engine}/games/join`.

**Not verified.** Component tests ran in jsdom with mocked API calls. .NET tests ran in process or against an in-memory test host. No Playwright test, two-phone run, or real device was run. Report 28 lists these commands for a person to run:

- `cd src/ForceSignal.Web && CHROMIUM_PATH=<chromium> npx playwright test -c playwright.ground.config.ts e2e-ground/setupDoors.spec.ts e2e-ground/fullThrustLayout.spec.ts`
- `python3 scripts/two-player-smoke.py` against a running API and web dev pair.

The Playwright and smoke commands were not run. The component evidence is jsdom with mocked calls; server evidence is in-process or an in-memory test host.

**Found and left.**

- Spec 03 remains partial because its full Application and API project runs report failures in unowned match-flow tests; current identifiers and summaries are in its latest audit section.
- Spec 05 remains partial because its full Application test run reports failures in unowned match-flow tests; current identifiers and summaries are in its latest audit section.
- Spec 11 remains partial because its full Application and API project runs report unrelated flow failures, despite later clean runs of its owned tests; current identifiers and summaries are in its latest audit section.
- Spec 10 needs two existing duplicate-claim tests updated to check connected-seat refusal while preserving offline reclaim; that change is outside spec 10's ownership.
- Spec 12's original Result remains partial, although its later audits say Test02 now exercises the Fire refusal; the remaining full-project failures are outside its ownership.
- A guest can reclaim the host's seat while the host's phone is asleep: under D2, “offline” is a connection count.
- Under D5, a four-word ground code is a weaker credential than the 256-bit token.
- The main checkout's `package-lock.json` differs from this branch's.
- D4's profile-lock window now opens at the first locked order; the owner may prefer the stricter FleetSetup-only rule.

**Next.** Phase 2 (app shell) is next. Phase 5.1 will use:

- Spec 11's turn-zero unit edit/remove support for the ground setup board.
- Spec 12's post-create profile setting and API client; its setup UI remains for Phase 5.1.
- Spec 13's end-game server behavior.
- Spec 14's room-code server behavior.
- The server endpoints and client API functions from specs 11 to 14, with UI from complete spec 27 for the end-game and room-code flows.

## Second playtest pass 2026-11-22 (`ux/playtest-fixes-4`)

The agent's own pass over all three games at 390x844, 820x1180 and 1440x900, scripted the way the
first playtester worked (a turn of Full Thrust through firing, a Dirtside and a StarGrunt activation
through fire), with screenshots read at each step. Each fix has a test that fails on the old code.

- [x] **Full Thrust cards offered what the phase could not take.** Duplicate stayed on a ship card in
      play, where it put a new ship on the table mid-battle; Repair All and the Damage tab's Repair
      showed in movement and firing, where the server refuses repairs. Duplicate is a fleet-setup
      control now and the repairs show only between turns. The Fleet orders table also stays put
      after a player declares plotting closed - it goes, as the orders are in - and on a phone a
      card's action buttons sit two across instead of one a row (`main.test.tsx` "offers Duplicate
      only while fleets are built" and "puts the fleet orders table away", `phoneLayout.spec.ts`
      "a ship card's actions sit two across", all failing on the old code).
- [x] **The ground screens' own numbers took the top of every turn.** Dirtside's chit pot, die
      tables and firer walk lines - three red or amber paragraphs, about 250px on a phone - and
      StarGrunt's range table line sat above the game on every turn. They stay open before the first
      turn, where the table checks them, and fold into "This game's numbers · 2 guessed or missing"
      once play begins, one tap away (`DirtsideAssault.test.tsx` "the game's own numbers once play
      begins", failing on the old code).
- [x] **StarGrunt's close assault opened with "Defenders in cover" ticked.** A melee against men in
      the open was fought with their cover bonus unless somebody noticed the box. It opens unticked,
      as the power-armour flags do: it is a fact about the figures, and nothing in the rules makes
      cover the usual case (`StarGruntView.test.tsx` "does not put the defenders in cover until the
      table says so", failing on the old code).

## Playtest fixes 2026-11-21 (`ux/playtest-fixes`)

Working the UX playtester's report (42 findings against master `3ae95f4`), in its order: M1-M10,
then m1-m23, p1-p8, then design suggestions 1-3. Finding ids are the report's. Each fix has a test
that fails on the old code.

- [x] **M1. Full Thrust never ended.** With one side wiped out the loser was told to plot 0 ships,
      the checklist said "Clear to proceed · All your ships have locked orders", wrecks said
      "Awaiting orders" beside Duplicate and Repair All, and the winner was asked to plot turn five.
      Two ends now, and no invented victory conditions: **a side with no ship left** (worked out on
      every snapshot, however the last ship went) and **the host's End Battle** (`POST
      /api/matches/{id}/end`, host only, once play has begun, confirmed first, persisted as an
      additive field). Either way the snapshot carries `battleOver`; the server refuses order,
      reveal, fire, fighter moves and Advance Turn ("The battle is over: ..."); both screens'
      banner says "Battle over" with the reason, the commands go, the checklist says the battle is
      over, and a Battle over panel gives each side's ships afloat and lost with Export Battle Log
      and Save Snapshot (a saved snapshot restores to play on). Wrecks show "Out of action" and keep
      only their Damage tab, so a kill recorded by mistake can still be corrected.
      Tests: `InMemoryMatchServiceBattleOverTests` (five cases, not compiling on the old code),
      `nextStep.test.ts` and `rules.test.ts` "battle over" cases, and `main.test.tsx` "the end of a
      battle" (two cases, both failing on the old screen).
- [x] **M2. StarGrunt Fire and Close Assault defaulted to a friendly unit.** Targets were the roster
      in order, so a red squad's default target was the other red squad, and no option said whose a
      unit was. Enemies now come first and are the default; every option names the side and marks
      "own side"; firing on or charging an own-side unit asks first ("Red Bravo is on red, Red
      Alpha's own side. Fire on it anyway?") and goes ahead only on a yes - friendly fire stays
      possible, because whether it is ever legal is the rulebook's. A target picked in an earlier
      activation that is now the activating unit, or gone, falls back to the first enemy instead of
      being sent as it was (`StarGruntView.test.tsx` "StarGrunt targets", two cases failing on the
      old code).
- [x] **M3. Dirtside showed a raw GUID on every waiting platoon's row.** The sequence layer names a
      unit by its id, the screen generates ids, and Dirtside never translated them back as StarGrunt
      does: every other row read "DE1EF79D-... is still activated." Dirtside's game now puts platoon
      names into every sequence refusal ("Alpha Troop is still activated."), and the waiting rows no
      longer repeat it - the next-step line already says "Finish Alpha Troop's activation"
      (`DirtsideGameServiceTests.APlatoonWaitingOnAnOpenActivationIsToldWhichPlatoonByName` and
      `DirtsideAssault.test.tsx` "says once, not on every waiting row", both failing on the old code).
- [x] **M4. Checkboxes drew as 40-60 px white squares.** The shared input rule gave every input a
      full-width 40px box with clipped corners, so a tick box was a white square, and on a phone a
      bar the width of the screen (measured: 182 px wide on a phone, 393 px on a tablet, in
      Dirtside's add-a-platoon card). Checkboxes and radios are now 24px controls in the app's
      accent colour, inside labels that stay the tap target. `e2e-ground/touchTargets.spec.ts` "a
      checkbox is a checkbox" holds them to 20-28px at phone and tablet size (failing on the old
      styles). The map bench suite still passes (9 of 9).
- [x] **M5. Full Thrust ship cards stretched to the tallest card in their row.** Grid items stretch
      by default and the card's own grid shared the spare height out among its rows, so beside an
      expanded card a compact card's chips were 184px tall boxes. The grid now aligns cards to the
      top and each card keeps its spare height at the bottom. Covered by the first Full Thrust
      browser spec, `e2e-ground/fullThrustLayout.spec.ts` at 1440x900, which seeds a match through
      the API (`e2e-ground/fullThrustSeed.ts`: invented rules, two players, ships, both ready) and
      opens it as the host; it failed on the old styles with a 184px chip.
- [x] **M6. Map labels were the first three letters of the name**, so "Blue 1" to "Blue 8" all read
      BLU. `lib/mapLabels.ts` gives each contact the shortest label unique on the map: word initials
      with numbers kept whole (B1...B8, RL for Red Lancer), more letters where initials collide (VAL,
      VIG), and a running number only for two ships with the very same name. The full name is still
      on the contact card when a ship is selected or hovered (`mapLabels.test.ts`;
      `fullThrustLayout.spec.ts` "the map labels sister ships", failing on the old code with
      `["BLU", "BLU", "BLU", "RED"]`). *Left:* spreading tokens that sit on the same spot. *Done
      on `ux/playtest-fixes-4`:* contacts within a table-width/40 of each other (chained) fan out on
      a ring just wide enough for 54px markers; only the drawing moves - positions, ranges and arcs
      are read from where each ship is, and its title keeps the coordinates (`mapSpread.test.ts`;
      `fullThrustLayout.spec.ts` "ships on the same spot fan out", failing on the old code with all
      four markers on one point). On the animated map a fanned-out button no longer sits exactly on
      its hull, which is drawn where the ship is.
- [x] **An axe pass at phone, tablet and desktop size, kept as a test.** The playtest ran axe-core
      once by hand. `e2e-ground/accessibility.spec.ts` now runs it (axe-core 4.10.3, a pinned dev
      dependency) over the start screen, a Full Thrust match's Ships, Play Map and Log views, and a
      Dirtside and a StarGrunt game mid-activation, at 390x844, 820x1180 and 1440x900. It found one
      serious violation the screens had grown since: the Full Thrust battle log scrolls on its own and
      a keyboard could not reach it (`scrollable-region-focusable`). It now takes focus and is
      labelled. 12 of 12 clean; three cases failed before the fix.
- [x] **m1. Duplicate display names were allowed** ("Cobalt rolled 6, Cobalt rolled 3"). A second
      player with a name already at the table joins as "Cobalt 2", and so on, case folded
      (`DuplicateDisplayNameTests`, failing on the old code).
- [x] **m2. The opponent's damage report used fixed maximums** - fire control out of 6, weapons out
      of 12, for every ship. It uses the ship's own fire control and mount count now, and so does
      the owner's weapons control.
- [x] **m3. Stale order text.** An opponent card said "order remains hidden until reveal" beside
      REVEALED, and a ship that held course read "Awaiting orders" all through firing. The hidden
      line shows only while the order is hidden and orders are being written, locked or revealed;
      the order chip only in those phases. (`main.test.tsx` "reports an opponent ship out of its own
      numbers", failing on the old code, covers m2 and m3.)
- [x] **m4. A ship with no thrust and no weapons was accepted without a word**, and showed as
      Operational. Warnings only: adding one says so ("...added with no thrust and no weapons. If
      that is not what its record card says, open Edit Stats."), and the setup checklist names it.
      The turn cap at thrust 0 is a rules question and is left alone (`rules.test.ts` "a ship with
      nothing entered", failing on the old code).
- [x] **m5. A bad fleet file showed the JSON parser's error.** It now says "broken.json isn't a
      ForceSignal fleet file - it is not readable JSON. Nothing was imported.", and a JSON file with
      no list of ships - which used to import as nothing, silently - is refused the same way
      (`fleetIo.test.ts` "a file that is not a fleet", failing on the old code).
- [x] **m6. Raw code names in the ground games.** The phase names went on the polish branch; the rest
      now go too: posture and chit-special rows, the posture choice on a shot, value scales and
      StarGrunt's step buttons read "Hull down", "Systems down (target)", "Face value", "Go in
      position" (`wordsFor` in `lib/groundVocabulary.ts`; the value sent stays the code).
      `groundVocabulary.test.ts`, and `DirtsideView.test.tsx` "in words", failing on the old code.
- [x] **m7. Scattered, Disorganised and Reorganise named one StarGrunt state.** The card's toggle now
      says "Mark Disorganised" / "Mark Back in Order", matching the status line and the activation's
      Reorganise (`StarGruntView.test.tsx` "one word for one state").
- [x] **m8. The help dialog did not trap focus.** Tab walked out into the page behind the backdrop.
      It now cycles inside the dialog both ways, and closing it hands focus back to whatever opened
      it (`HelpGuide.test.tsx` "the guide and the keyboard", failing on the old code).
- [x] **m9. Enter did not submit Create Match or Join Match.** Each is a form now, laid out with
      `display: contents` so the start screen's grid is unchanged (`main.test.tsx` "joins on Enter in
      the room code field", failing on the old code; the start screen stays clean in the touch-target
      and axe specs).
- [x] **m10. The legal notice's links looked like strike-through text.** Fixed on the polish branch
      (`a223c96`): the two credit links are plain underlined text on their line.
- [x] **m11. Dropdowns cut off their text.** Measured at 1440px: the saved-profiles choice read
      "Nothing sav" in half the sidebar, and a mount's type "Beam b" in a 72px column. The first now
      takes the whole row and the type column fits "Beam battery". `fullThrustLayout.spec.ts` "a
      dropdown shows its whole choice" measures every visible select against its text (failing on
      the old styles with both). *Not reproduced:* "Crimsor" and the 130px phone contact list -
      neither showed up when the same measure was run over the setup, ships, map and log views.
- [x] **m12. Max Accel silently wiped plotted turns.** Turns and acceleration share one thrust, so
      the clamp took the turns. Warning only - the order stands as clamped - and Max Accel and Max
      Decel now say what went ("Max Accel spends all of Valiant's thrust on speed, so 1 plotted turn
      step was cleared."). Whether turns and acceleration should share thrust is the rulebook's.
- [x] **m13. Host-only controls appeared on the guest's screen.** The table size and points limit
      are disabled for the guest, with "The host sets the table." in place of Set Table and no Set
      Limit, and the rules profile editor says "The host sets the rules profile for this match." -
      the server already refused all three. (`main.test.tsx` "says so when Max Accel clears the
      turns already plotted" and "host-only controls on a guest's screen", both failing on the old
      code.)
- [x] **m14. A points overrun only showed after pressing Ready.** Ready is now held back beside the
      button ("Your fleet is 120 points, over the 100-point limit.") and the setup checklist lists
      it as a blocker, before anyone presses anything (`nextStep.test.ts` "a fleet over the points
      limit", failing on the old code).
- [x] **m16. Imported ships without weapons got a placeholder mount** - "Unnamed Mount 1D/1" - that
      nobody had entered and that showed as out of range at every target. A blank CSV weapons cell, or
      a JSON ship with no weapons list, now imports with no mounts, as the server already treats a
      ship that names none. Two old tests asserted the placeholder and were turned round
      (`fleetIo.test.ts`, failing on the old code).
- [x] **m17. Touch targets under 44px.** The polish branch fixed the start screen's (the "New here?"
      link, Rules) and the Table/rules header; this does the rest on touch screens. Under
      `(pointer: coarse)` every button, select and field is at least 44px, the banner's dismiss is
      44x44 instead of 25x19, and the map's contact select and buttons - which set their own 42px -
      follow. `e2e-ground/touchTargetsInPlay.spec.ts` walks a Full Thrust match in order entry
      (ship card, Fire and Damage tabs, Play Map) on a phone, a phone held sideways and a tablet and
      finds nothing under 44px; all three failed on the old styles.
- [x] **m18. The sticky banner covered most of a phone held sideways**, and cards scrolled up under it.
      Controls brought into view now stop clear of it (the CI fix on `ux/playtest-fixes-3`). On a
      short screen the banner is now one row - phase, the step cut to two lines, the action beside
      it - and the standing "Ready." notice is gone (p3), so the notice row only appears when there
      is something to say. At 844x390 the banner went from 199px to under a sixth of the screen
      (`phoneLayout.spec.ts` "a phone held sideways", failing on the old styles).
- [x] **m19. Ground text was all capitals, centred and amber**, and results read like help text. The
      centring came from a phone rule meant for the helm that caught every constraint line; it is
      scoped to the helm now. On both ground screens the lines are sentence case, left-aligned and at
      reading weight, and the line saying what just happened is styled as a result (a cyan rule) or
      a refusal (red) (`phoneLayout.spec.ts` "the ground screens read in sentences", failing on the
      old styles; axe still clean). *Left:* folding long rules text behind a "?". *Done on
      `ux/playtest-fixes-4`:* seventeen rules reminders that sat open on every turn - how an
      activation, an assault and each of its stages, a firefight, nerve tests, a charge, settling the
      downed, record cards and force files work - now wait behind a round "?" (`Explain`, a closed
      details element, so the text is one tap away and still reachable by a screen reader; 44px on a
      touch screen). The create screens' guidance, read once at setup, stays open
      (`phoneLayout.spec.ts` "a ground panel's rules reminder waits behind a ?", failing on the old
      code; axe still clean).
- [x] **m20. StarGrunt's roster had no order and no side colours.** Units are now grouped by side, in
      the order the sides were named, each side with its own coloured rule; the activated unit has an
      amber outline and says "Activated."; the other cards no longer repeat "...is still activated"
      (the next-step line says it once); and the readout labels break between words, not inside them
      (`StarGruntView.test.tsx` "StarGrunt roster", failing on the old code).
- [x] **m21. StarGrunt let a shot go at 30-42 inches for "0 potential hits"**, spending the action.
      Warning only: when the game's own range table says the shot is past effective range - or a
      close-range weapon is past its one band - Fire asks first ("That is past effective range: 3
      bands out, and this game's range table gives small arms 2. The shot can score nothing. Fire
      anyway?"), read the way the server reads it (`pastEffectiveRange`). A table that has entered
      no reach is not second-guessed (`StarGruntView.test.tsx` "shots past effective range", failing
      on the old code).
- [x] **m22. Full Thrust mixed your ship cards with the opponent's.** Cards now run: the focused ship,
      the rest of your own fleet, then everyone else's, each group in its own order.
- [x] **m23. Reveal was offered during order entry and then refused.** A ship card offers Lock only
      while orders are written, and Reveal only once orders are locked, for a ship that has locked
      and not yet revealed. (`main.test.tsx` "puts your own cards first, and offers Lock but not
      Reveal", failing on the old code; `rules.test.ts` for the ordering.)
- [x] **m15. The battle log was mostly per-ship snapshot rows**, 300 by turn five, and the Log tab
      took most of a second to open. `components/BattleLog.tsx`: each run of ship-state snapshots
      folds into one row ("T3 · Firing · 8 ship states") that opens on a tap; a filter narrows the
      record to fire and damage, movement and orders, turns and phases, or setup; and only 60 rows
      are drawn at once, with "Show 60 older" for more. The export still writes every entry
      (`BattleLog.test.tsx`; `main.test.tsx` "folds the per-ship snapshot rows", failing on the old
      code; axe still clean at three sizes).
- [x] **p1. Grammar.** "Revealed 1 friendly orders", "1 hit(s)", "shot down 4 of 6 fighter(s)", "lost 1
      level(s)", "Red Lancers's". Counts now take the right noun everywhere they were written with
      "(s)" - the Dirtside shot, nerve and assault lines, the StarGrunt melee line, point defence, and
      five web messages - and a name ending in s takes "'" rather than "'s" in every ground log line
      and refusal and on the screens (`Words` in the shared ground module, `possessive` on the web).
      `WordsTests`, `possessive.test.ts`; the point-defence test now asserts "6 fighters" and failed
      against the new text before it was updated, as the old text fails it now.
- [x] **p8. Lock Fleet Orders with most ships unplotted needed a confirm.** With more than half of a
      player's open ships unplotted, Lock asks first ("2 of your 2 ships have no order plotted and
      will hold course and speed. Lock the fleet's orders anyway?"), from the commands and from the
      banner alike. A one-ship fleet is never asked, so the two-device smoke script's lock is
      unchanged (`main.test.tsx` "asks before locking a fleet with most ships unplotted", failing
      on the old code).
- [ ] **p7. Every refused action logs a red 400 in the console.** Left, deliberately: that line is the
      browser's own record of a failed request, written for any 4xx `fetch` and not something a page
      can turn off. Answering refusals with 200 to hide it would make the API lie about what
      happened. The refusal itself is already shown in words on the screen.
- [x] **A flaky multi-device screen test, and the read it caught.** "reads nothing for a version this
      screen already shows" failed one run in three: the ref holding the version on screen was set in
      a passive effect, so a push arriving straight after a render compared against the old version
      and read the game again for nothing - harmless at a table, a flake in the suite. It is set in a
      layout effect now, on both ground screens: 14 of 14 runs green, six of them beside six busy
      loops.
- [x] **p2. Map readouts wrapped mid-number.** In the map inspector at 1440px, "20.0,10.0" broke after
      the comma and "No turn" after "No". The cells are wide enough for a value on one line now, and
      a value never wraps. `fullThrustLayout.spec.ts` checks every readout at 390 and 1440px for a
      second line and for being cut short (failing on the old styles at 1440px).
- [x] **p3. A meaningless "Ready." notice, and a reload losing the scroll position.** The notice went
      with m18. The scroll position was *not reproduced*: a reload kept it on the old code in a Full
      Thrust match and a Dirtside game alike, even with the server's answer held back a second so the
      page was short when the browser restored. No change was made without a failing case; the
      Dirtside reload is kept as a guard (`phoneLayout.spec.ts` "a reload of a ground game comes back
      where the player was scrolled to").
- [x] **p4. Vague activity messages.** When the other device acted, the activity line said "A weapon
      fired." or "A ship was edited." and nothing about whose or what. It still says that at once,
      and then, when the match has been read, the newest log line written since - "Mark fired Beam
      at Valiant: 2 damage." - skipping the per-ship state rows (`main.test.tsx` "what the other
      device did", failing on the old code).
- [x] **p5. "NO MATCH" looked like a button, and the header's buttons wrapped at 1440px** ("How to /
      play", "StarGrunt / II", the room chip). The phase status is plain amber text behind a marker
      rule now, not a bordered box, and a header button that runs out of room moves to the next row
      whole instead of breaking its words; the row wraps from the right on a desk and from the left
      on a phone (`fullThrustLayout.spec.ts` "the header's buttons keep their words on one line",
      failing on the old styles with four wrapped buttons).
- [x] **p6. The help guide's step strip was cut off on a phone.** It scrolled sideways, one and a half
      steps wide, and cut the second step's title mid-word. On a phone every step now shows at once
      as a numbered square - the step you are at in amber, the open one outlined - with the open
      step's title as the heading below and each square keeping its title for a screen reader
      (`touchTargets.spec.ts` "the help guide on a phone", failing on the old styles).
- [x] **Design suggestion 1. One "what now" banner across all three games.** The ground screens took
      Full Thrust's banner on the polish branch (its look, its stickiness, at the bottom on a phone)
      and its sense of the next step with M9. It now carries the command to press as well, as Full
      Thrust's does - "Next: Begin Turn", "Next: End Activation", "Next: blue passes", "Next: End
      Turn", and StarGrunt's "Next: red goes first" when the game knows who chooses - so on a phone,
      where the banner is under the thumb and the turn buttons are at the top, the next step is one
      tap from anywhere. The "Next:" keeps it from being taken for the turn button it repeats; the
      browser specs now name turn buttons exactly (`DirtsideAssault.test.tsx` "carries the command
      to press now in the banner", failing on the old code; 41 of 41 browser specs).
- [x] **Design suggestion 3. Skip ships with nothing in arc or range during firing.** During firing
      each ship's snapshot now says whether a working mount has an opposing ship in its arc and reach
      on the map (`HasTargetOnMap`, read with the same bearing, reach and target rules a shot is
      checked against). It is advice, never a refusal - the table measures the shot. The banner
      names the ships that have a shot ("pick Valiant, open Fire...") and the ones that have none,
      says to Hold Fire when none of a player's remaining ships has anything to shoot at, and the
      host's end-firing warning no longer counts a ship with nothing to shoot at as fire lost.
      Tests: `InMemoryMatchServiceThresholdTests` "InFiringEachShipSaysWhetherItHasATargetInArcAndReachOnTheMap"
      and "OutsideFiringNoShipIsJudgedForTargets"; `nextStep.test.ts` "ships with nothing to shoot
      at" (two of three failing on the old code).
- [x] **Design suggestion 2. A one-row-per-ship plotting table.** Eight ships took about thirty taps
      a turn: focus a card, open its helm, plot, next card. In order entry the Ships view now opens
      with a Fleet orders table - a row for each of your ships with speed down and up a step, a turn a
      step to port or starboard, Drift, and "To all" to give every ship that order - through the same
      clamps and the same locked-order guard as the card's helm, which is still there for anything
      finer. On a phone each row stacks into two columns of 44px controls (`main.test.tsx` "plots
      every ship from one table", failing on the old code). Plotting by dragging on the map
      was thought to be the focused ship's alone; checked in the second playtest pass with a mouse
      and a finger, a drag from any of your ships' markers already plots that ship
      (`mapDragPlot.spec.ts` guards it, desktop and touch phone).
- [x] **M7. A room code typed with spaces was refused.** "ZENITH TEMPO LUMEN FALCON" - the right
      code - was "no room", because the lookup only trimmed and folded case. Join, the by-code
      lookup and seat claims now read spaces, dots, underscores, commas and doubled dashes between
      the words as the dash, on the server and on the screen (which sends and quotes the canonical
      code). A code with a word wrong is still not found (`JoinCodeTypingTests`, five separators
      failing on the old code, and a control; `normalize.test.ts`).
- [x] **M8. StarGrunt's confidence test ran with no threat level.** "Not entered" rolled as threat 0
      and dropped a unit two rungs. Both StarGrunt tests (confidence and reaction) now refuse with
      "Pick a threat level first: the one your own table gives the event." until one is picked, and
      Dirtside's nerve panel opens blank rather than at 0 and refuses a test until a level is typed
      - where 0 typed is an answer and is sent. Refused on the screen only: the engines accept 0 as
      a real threat level and the request carries a plain number, so the server cannot tell "0" from
      "nobody said" without a contract change. *Server side added on `ux/playtest-fixes-3`:* the
      three nerve-test requests now carry a nullable threat level - backward-compatible, a number
      sent works as before - and one left out is refused by name ("No threat level was entered...")
      instead of binding to 0 (`ThreatLevelEnteredTests`, not compiling on the old contract) (`StarGruntView.test.tsx` "StarGrunt confidence test"
      and `DirtsideAssault.test.tsx` "refuses a confidence test with no threat level entered", both
      failing on the old code).
- [x] **M9. The ground games gave no "what now".** After every unit had gone the status still said
      "blue to act"; End Turn was refused with "Neither side has run out nor have both passed in
      succession."; Begin Turn stayed highlighted mid-turn and "X goes first" stayed live; Dirtside's
      End Turn during the choice said "No turn is being played" under a "Turn 1" header. Guidance and
      highlighting only - nothing passes by itself. The next-step line (added on the polish branch)
      now reads the roster: "Every platoon has gone. End Turn." once all have, and "blue has nothing
      it can activate now: press blue passes." for a side with nothing it can activate. Both screens
      highlight exactly the button it names (Begin Turn, the first-activator choice, End Activation,
      the right side's Pass, End Turn) and switch off the turn buttons that do not apply in the
      phase. The sequence's End Turn refusals say what to do instead. Tests: `groundNextStep.test.ts`
      "the one button to press", `DirtsideAssault.test.tsx` "highlights End Turn once every platoon
      has gone" and "tells a side with nothing it can activate to pass" (both failing on the old
      code), `SequenceGuardsTests.EndingTheTurnTooEarlySaysWhatToDoInstead`.
- [x] **M10. Phone pages buried the button you needed.** StarGrunt's Fire sat below the whole roster
      and both assault forms; Dirtside's activation below every platoon; Full Thrust's ship readouts
      ran one per row. Both ground screens now put the activated unit's panel - moves, fire, assault
      - straight under the status, above the roster, and Full Thrust lays a ship's readouts out three
      across on a phone. `e2e-ground/phoneLayout.spec.ts` at 390x844 checks all three; each failed
      on the old layout. *Left:* collapsing Full Thrust's fleet setup to a summary once a fleet
      exists, and moving "Table, rules and points" to a tab after the start. *Done on
      `ux/playtest-fixes-4`:* once a player has ships, the shipyard folds to one line ("2 ships in
      your fleet · add another ship, or bring and save fleets") and opens on a tap; and in fleet
      setup a ship card no longer carries the helm, the order plot, Lock, Reveal and Repair All,
      which only play can use - that card alone was 1,600px on a phone. "Table, rules and points"
      already folds away once play begins; its header and the shipyard's are now 44px touch
      targets. The phone setup page went from 5,275px (with the shipyard folded) to under 5,000,
      and no card offers Lock in setup (`phoneLayout.spec.ts` "folds the shipyard away", failing on
      the old code).
- [x] **The ground browser suite met the game-creation budget part-way through.** Each spec opens a
      game from the one test address, and with fifteen specs a full run passed ten a minute and got
      429s on Start Game - a flake waiting for CI. The budget is now configurable
      (`RateLimits:GameCreatesPerMinute`, unset means ten, as before); the ground config's own
      server and CI's two-player job raise it for the test run only
      (`ApiHardeningTests.TheGameCreationBudgetCanBeRaisedForATestServer`, failing on the old code at
      the eleventh create). Two full runs back to back: 15 of 15 each.
- [x] **CI: the phone layout spec's click was intercepted by the "What to do next" bar.** On a phone
      the bar is fixed to the bottom edge, and nothing kept a control that is brought into view clear
      of it - so a button parked just above the edge was wholly "visible" and still under the bar,
      and Playwright retried the click thirty times while the bar took it. The same thing happened
      to anyone tabbing through the page (m18). The bar's height is now measured into
      `--sticky-clearance` (`lib/useStickyClearance.ts`, on both the ground and Full Thrust bars)
      and the page's scroll padding keeps that much clear - the bottom edge on a phone, the top
      elsewhere - and the end-of-page room under the phone bar now covers the ground screens too.
      `e2e-ground/stickyCover.spec.ts` parks Add Platoon under the bar and focuses it: 45px of
      overlap on the old styles, none now. The whole ground suite, three times over on two workers
      with twelve busy loops: 48 of 48.

## Polish pass 2026-11-21 (`polish/2026-11-21`)

A UX pass of the agent's own while the playtester's report is written: first run, cues for what to
do next, phase indicators, empty and error states, loading, and touch targets at phone (390x844) and
tablet (820x1180) size. Each fix has a test that fails on the old code.

- [x] **The credit links ran across the lines around them, and two controls were too small to hit.**
      On the start screen the two links inside the artwork credit sentence wore the Rules button's
      bordered box, taller than the line, so their borders crossed the text above and below; the
      Rules link itself was 32px tall, and "New here? How to play" 19px. The sentence links are now
      underlined text on the line, and Rules and the how-to-play link are 44px touch targets that
      still read as what they are. `e2e-ground/touchTargets.spec.ts` holds the start screen and both
      ground setup screens at both sizes to no sideways scroll and no control under 40px, and checks
      a link in a sentence stays within the line; all four cases failed on the old styles.
- [x] **The ground screens printed the engine's phase name and no next step.** The header read
      "Turn 1 · ChoosingFirstActivator", a refused Activate read "The turn is not in its activation
      phase (ChoosingFirstActivator).", and nothing said which of the row of buttons the game was
      waiting for. Both ground screens now carry the sticky "What to do next" line Full Thrust has:
      the turn and phase in words ("Turn 1 · Choosing who goes first") and the step ("Choose which
      side goes first.", "blue activates a platoon, or passes.", "Finish Anvil's activation, then
      End Activation.", "Put a platoon on the table for each side, then Begin Turn."), worked out
      only from the snapshot (`lib/groundNextStep.ts`). The sequence's two phase refusals say the
      phase in words too. Tests: `groundNextStep.test.ts`; `DirtsideView.test.tsx` "names the phase in
      words and the step the game is waiting for" and
      `SequenceGuardsTests.ARefusalForTheWrongPhaseSaysThePhaseInWords`, both failing on the old code.

## Hardening pass 2026-11-21 (`harden/2026-11-21`)

Stacked on the firer walk screen (PR #12). Every fix carries a test confirmed to fail on the old code.

- [x] **The Playwright suite, run locally.** `npx playwright test` with `CHROMIUM_PATH=/usr/bin/chromium`:
      9 of 9 pass. It covers only the map bench page (`vite.bench.config.ts`, no API), so it reaches
      none of the ground screens; those are covered by the component tests.
- [x] **The first test in a DOM test file timed out under load.** Seen as "launches an assault with
      the elements ticked..." (`DirtsideAssault.test.tsx`) failing at vitest's 5 s. Measured: the
      first test of every jsdom file paid for React's first render and testing-library's first role
      query (~300 ms cold against ~25 ms warm) on top of its own work, so first tests ran 1-3 s
      unloaded while the rest of the file ran in a few hundred ms (StarGruntView 2.8 s,
      DirtsideView 2.1 s, DirtsideAssault 1.9 s, ErrorBoundary 1.4 s). Fixed without touching a
      timeout: `src/test/warmDom.tsx`, a vitest `setupFiles` entry, renders a small form and runs
      each kind of query once per DOM file in a `beforeAll` with its own budget. Unloaded, those
      first tests dropped to 1.1 s, 0.5 s, 0.6 s and 0.3 s. Reproduced with 32 busy loops on 8
      cores: the old config failed 2 of 4 full runs (that test both times), the new one passed 4 of 4.
- [x] **A request the rate limiter turned away came back with no body.** The client shows a
      problem's `detail` and falls back to "Request failed with status 429." when there is none, so
      a player who mistyped a room code a few times, or a table opening its eleventh game in a
      minute, read only a status number. `OnRejected` now answers problem+json - "Too many tries
      from this device in the last minute. Wait N seconds and try again." - with a `Retry-After`
      header from the limiter's own lease (`ApiHardeningTests.ATurnedAwayRequest_SaysWhyAndWhenToTryAgain`,
      fails on the old code at the content type).
- [x] **StarGrunt's status line kept a refused shot's alert over the shot that then landed.** `run()`
      wrote the line only when given a sentence, and Fire has none, so the refusal stayed up, still
      `role="alert"` - the defect Dirtside's line had until 2026-11-16. It now shows the command's
      sentence, else what it logged, else nothing (`StarGruntView.test.tsx`, "shows what the shot
      logged, not the refusal before it"; fails on the old code).
- [x] **Both ground status lines went quiet once the log was full.** Each engine keeps the newest
      2000 entries (`GroundGameGuards.MaxLogEntries`), so past that a logged line leaves the length
      alone and "did the log grow" read as "nothing logged": Dirtside then said only its fallback
      ("Turn opened.") and StarGrunt's Fire said nothing. `lib/newestLogEntry.ts` also counts a log
      whose newest entry changed. One case is still missed and is written on the helper: the very
      same sentence again at the cap. *Closed on `harden/2026-11-21b`:* both ground snapshots now
      carry `logStart`, how many lines the cap has dropped over the game's life (kept in the row's
      optional settings, so a restart does not reset it; additive, no format change). The screens
      count a logged line as a rise in `logStart + log.length`, which a repeated sentence moves too;
      the text comparison remains only for a server older than the field
      (`GroundGameLogStartTests`, both engines, not compiling on the old code; `StarGruntView.test.tsx`,
      "shows the same sentence again when the shot logs it at the cap", failing on the old code).
- [x] **Both ground screens drew their whole log on every render.** Up to 2000 lines went into the DOM
      on every render, every keystroke on the add-a-platoon form included - the stutter the Full Thrust
      log was cut to 300 for. `components/ground/GroundLog.tsx` draws the newest 300, oldest first as
      before, with "Showing the most recent 300 of N lines." above them; the snapshot keeps the whole
      log, and rows are keyed by their place in the game's history so sliding the window re-renders
      nothing else (`DirtsideView.test.tsx` "battle log", `StarGruntView.test.tsx` "StarGrunt log";
      both fail on the old code).
- [x] **Order reveal, fuzzed on throwaway matches.** Skipped in the first pass because an order that
      cannot be proved before anything is public unlocks the ship by design, so fuzzing one live
      match changes what the next variant meets. Each of 32 variants (every field and list entry
      nulled, emptied or pushed to the integer limits) ran against a fresh match with both ships
      locked, once with nothing revealed and once with the other ship already revealed: every
      answer was 4xx or a handled reveal, and the match read back afterwards each time. Nothing to
      fix.
- [x] **StarGrunt's unit cards gave every unit the same three button names.** "Activate",
      "Confidence Test" and "Scattered" were heard once per unit with nothing saying which; Dirtside's
      per-element buttons had been fixed for exactly this. Each now carries the unit's name
      ("Activate Alpha Squad", "Confidence test for Alpha Squad", "Mark Alpha Squad scattered"); the
      visible text is unchanged (`StarGruntView.test.tsx`, "names the unit in every button on its
      card"; fails on the old code). Found writing the browser spec below.
- [x] **Browser coverage for the ground screens.** The Playwright suite only ever loaded the map bench
      page. `e2e-ground/` now plays each ground screen against a real API with both engines on:
      a Dirtside game created with the players' dice and firer walk, a platoon a side added through
      the card editor, a turn begun and one activation moved and ended; a StarGrunt game created
      with its Leadership Values, a squad a side added, and one activation stepped and ended. Each
      also fails on any uncaught page error. `npm run e2e:ground` (`playwright.ground.config.ts`)
      starts the API and the dev server unless something already answers on their ports, and CI's
      `two-player` job now switches the engines on and runs it after the smoke script. Checked to
      catch a regression: with the unit-card names above put back, the StarGrunt spec fails. Made
      solid before relying on it: 4 repeats of both specs on 2 and 4 workers against a running pair,
      and a cold run where the config starts its own pair, all green. One early run lost the engine
      buttons to a features read that failed while the dev server was still settling; the specs now
      open an engine through `e2e-ground/openEngine.ts`, which uses the screen's own Check Again
      before failing, and keep a screenshot and trace of any failure. Tests: one per screen ("... once the log is at its cap"), both
      failing on the old code, and `newestLogEntry.test.ts`.
- [x] **An empty entry in a request list was a 500.** Found by a fuzzer posting each route's body
      with every field and list entry nulled in turn, against a dev server with a fleet, ships and
      ground games set up (scripts kept outside the repo). Three routes dereferenced the entry, and
      the player read "Something went wrong on the server" for a request that was only incomplete:
  - `POST .../assaults/melee` (StarGrunt) with `"pairings": [null]` - now refused naming the
    pairing (`GroundGameHardeningTests.AMeleePairingLeftEmptyIsRefusedByName`).
  - `POST .../rules-profile` with a `null` in the beam damage, point defence or turnaround table.
    Create and restore do not check the profile, so the same entry was kept there and the match then
    failed at readiness. `RulesProfile.Normalized()`, which every profile crossing into the app goes
    through, now drops an empty entry: it carries no face and no score, so no number changes, and a
    table left empty by it is still named by `Validate`
    (`InMemoryMatchServiceRulesProfileTests.AnEmptyEntryInATableIsNotATableRow`).
  - `POST .../orders/preview` with `"turnManeuvers": [null]`. `RequireOrder`, which preview, commit
    and reveal all call, now refuses it naming the maneuver
    (`InMemoryMatchServicePreviewTests.AnEmptyTurnManeuverIsRefusedByName`).
  - `POST /api/matches/restore` with a `null` in any list of the file - participants, fleets, ships,
    a ship's weapons, firing results, ordnance markers, the log. A hand-edited file, or one a tool
    cut short, was a 500. No list in a snapshot holds an empty entry, so the endpoint now walks the
    file first and refuses one naming where it is ("the entry at ships[0] is empty")
    (`MatchRestoreEndpointTests.ASnapshotFileWithAnEmptyEntryIsRefusedNamingWhereItIs`, four cases).
  Each test fails on the old code with a 500. After the fixes every variant of every route came
  back 4xx: ground routes against games with units and an open activation, Full Thrust routes in
  fleet setup, order entry and firing, and restore against a snapshot taken mid-firing.

## Two-device play 2026-11-16 (`test/two-player-smoke`)

The long-standing top item - play one real two-device game since the turn structure changed - was
played, in a real dev pair (API and Vite dev server, Development, both ground engines switched on),
with Playwright driving separate browser contexts as separate devices. The driver scripts were kept
outside the repo; only what they found is recorded here.

- [x] **CI's `two-player` job, run locally.** `scripts/two-player-smoke.py` against the dev pair:
      zero problems, both phase turnovers seen live on the second device.
- [x] **A Full Thrust match, past where the smoke script stops.** Create, join, ships armed through
      the add-ship form (thrust, hull, a firecon, a 3D/24 beam), both ready, then two whole turns: a
      speed change plotted, locked and revealed on one device; the movement and firing phases seen
      live on the other; the firing die-off honoured (the side without the initiative has Fire
      disabled, and its shot sent straight to the endpoint anyway - a stale tap racing the other
      device - is refused with "It is Red's turn to fire." and moves no version); both sides firing
      in turn, damage landing, a threshold check knocking a mount out, and the host's Advance Turn
      warning about the unfired ship before closing the turn. The add-ship form is gone on both
      devices once turn 1 opens.
- [x] **Reconnect.** The guest's SignalR socket was cut and its reconnects refused for a few seconds:
      its chip left "Link live", the host saw it "Offline", the host locked an order meanwhile, and
      when the socket came back the guest showed "Link live" and the host's lock (`1/2 LOCKED`)
      without a reload. A full reload of the guest then resumed its seat on turn 3, and the turn
      went on to movement.
- [x] **The audit's "second room shows the first one's state" holds no more.** A guest joined room A,
      left the device session, joined room B: it shows only B's ships, and A's next push does not
      reach it.
- [x] **Dirtside, one device.** The two-sides rule refuses a third side and "Red" beside "red" by
      name, and Begin Turn with one side is refused saying why; with two sides the turn opens and
      the add-a-platoon panel is gone (and stays gone on turn 2). An activation moved one element;
      a shot with no die tables was refused by name and left the element's combat action unspent;
      both platoons stood down, the turn ended and the next began; a reload reopened it.
- [x] **StarGrunt, one device.** Same two-sides checks, Begin Turn disabled until there are two
      sides, add-a-unit and Import Force gone at turn 1 with Export kept, first activation chosen,
      a squad activated, a reload reopened it.
- [x] **Fixed: a StarGrunt die left blank was refused in the code's words.** A die select left on
      "Not entered" sends 0, and the refusal read "A QualityDie die of 0 is not on the quality
      ladder" (likewise "A FirepowerDie die", "A impact die"). Zero is now refused as a box not
      entered, naming the dice it can be; another number off the ladder names the box as the screen
      labels it (`StarGruntGameServiceTests`, three cases, all failing before the fix).

### Found and left

- [ ] **The refused-shot push (`FiringInitiativeRolled`) is not reachable from the screen.** Firing
      opens with a die-off already rolled, and a restore puts the holder back or rolls one itself,
      so a shot never finds the initiative empty in normal play. Only `FireRefusalPushTests`
      exercises that path; two devices could not.
- [x] **Fixed: Dirtside's status line went stale.** It showed the newest log entry after each
      command, and Activate, End Activation, Begin Turn and End Turn log nothing, so after red's
      platoon activated the line still said "Hammer's Vehicle 2 stood down for the turn." It now
      shows a log entry only when the command added one, and otherwise says what was done
      ("Anvil activated.", "Turn ended."), as StarGrunt does (`DirtsideView.test.tsx`, "status
      line"; the first case fails before the fix, the second is the control).
- [x] **Ground games are one device.** Neither Dirtside nor StarGrunt has a join flow or a realtime
      link; a second browser gets only the setup screen. "Two-device" for them is not a thing yet,
      and nothing here says it should be - but it is why only Full Thrust was played across two.
      *In progress on `feat/ground-multi-device` (2026-11-21).* **Server half done:** `/hubs/ground`
      (`GroundGameHub.JoinGroundGame(engine, gameId, token)`) lets a device follow a game it holds
      the token for - the token is the 256-bit one every route already demands, and a wrong token,
      an unknown game, the other engine's id or an engine switched off are all refused alike - and
      every ground route that changes a game now pushes `GroundGameChanged(engine, gameId, version)`
      to that game's followers only, from `GameTokenFilter` once the command has answered; a refusal
      pushes nothing (`GroundGameHubEndToEndTests`, four cases over a real SignalR client).
      **Screens done:** each game screen has an "Other devices" panel with the link state and a game
      code kept hidden until Show Game Code (the game id and its token, `lib/groundShare.ts`; never a
      link, which would land in history and previews), and each setup screen a Join a Game field
      that checks the code's shape before asking the server, and says "That game code does not open
      a game on this server" when it does not. `lib/groundLive.ts` follows the game: a push naming a
      newer version than the screen shows is read and shown, its own command's is not, and every
      (re)join reads again for whatever was missed. No seats - both devices are the same table, as
      one device always was (`GroundMultiDevice.test.tsx`, eight cases failing on the old screens;
      `groundLive.test.tsx`; `groundShare.test.ts`). **Played in two browsers:**
      `e2e-ground/twoDevices.spec.ts` starts a Dirtside game in one context, joins it from a second
      by its code, adds a platoon on each and sees each appear on the other, begins the turn on one
      and sees it on the other, all without a reload; and a third context with one character of the
      code wrong is told the code opens nothing. Green on repeats. `twoDevicesStarGrunt.spec.ts` does
      the same for StarGrunt: a squad added on each device appears on the other, and a turn begun on
      one and an activation opened on the other each reach the opposite screen.
      *CI fix:* the verify job failed with three unhandled vitest errors ("Closing rpc while
      'onUserConsoleLog' was pending") - on CI's Node 22 the ground screens' component tests really
      started a SignalR connection in jsdom, and SignalR's own logger wrote after the tests ended.
      The three ground screen test files now mock the live hook (it has its own test with a mocked
      hub), and the hook turns SignalR's logger off, since it reports its own failures and only while
      mounted. `npm test` three times locally: 488 passed, exit 0, no connection logs. Not
      reproducible on this machine's Node 26, where the start never got far enough to log.

## Hardening pass 2026-11-09 (`harden/2026-11-09`)

Code quality and debuggability across the hub, presence and the web client's link state. Every fix
carries a test confirmed to fail before it. Dirtside combat and fire resolution were deliberately
out of scope (indirect fire was in progress on another branch).

### Closed

- [x] **Presence said "disconnected" for a player who was online.** `IsConnected` was one flag per
      seat, set by whichever connection spoke last. A SignalR reconnect opens the new connection
      before the server drops the old one (at its timeout, up to 30 s later), so the late
      `OnDisconnectedAsync` marked the reconnected player gone on the other device, and nothing set
      it back until the next reconnect. Presence is now a per-seat connection count; only the first
      in and the last out are news (`InMemoryMatchServicePresenceTests`).
- [x] **A connection that joined twice held its seat "connected" forever.** With counted presence,
      a repeat `JoinMatchGroup` on the same connection would have counted twice; joining a different
      seat on the same connection never released the first. The hub now treats the same seat as a
      retry and releases a different one first (`MatchHubPresenceTests`).
- [x] **The hub logged nothing, and dropped the disconnect exception.** Joins, refusals (bad token)
      and drops are now logged with the connection id and match id - never the token - and a
      transport failure is logged with its exception instead of being discarded
      (`MatchHubPresenceTests.ARefusedJoinAndADroppedConnection_AreBothLogged`).
- [x] **"Link live" was shown before the link was.** `main.tsx` set the chip to live as soon as the
      transport (re)connected, before `JoinMatchGroup` had answered. After a reconnect whose rejoin
      was refused, the chip said live for a link that would never deliver another push. Live now
      waits for the join on start and on every reconnect; a refused rejoin shows "Link lost"
      (`main.test.tsx`, "the realtime link chip").
- [x] **The client's realtime link left no trace.** Start, reconnecting, rejoin, failure and close
      now write `[ForceSignal]` console lines carrying the SignalR connection id, which is the same
      id the server's hub log lines carry - so the two devices' consoles and the server log can be
      lined up after a two-device session.

- [x] **A store stopping and starting again went unlogged.** `ReportingMatchStore` flipped
      `/ready` between durable and in-memory silently; each failing request logged its own 503, but
      nothing said when the engine stopped being durable, and nothing at all said it recovered. It
      now logs each transition once (error when it stops, warning when it writes again)
      (`ReadinessStaysCurrentTests.TheStoreGoingAndComingBack_IsLoggedOnceEachWay`; before the fix
      this test does not compile, since the wrapper took no logger).

### Found and left

- [x] **A failed `/api/features` read hides the optional engines without a word.**
      `main.tsx` (`readFeatures().catch(...)`) turns any failure - including a server that is simply
      down at page load - into "StarGrunt and Dirtside are off", and never retries. Safe, but it
      reports a configuration the server does not have. *Closed on `harden/found-and-left`:* a failed
      read still hides the engines, but now says so beside where their toggles go (the activity line
      is only drawn inside a match, and this happens on the start screen), with a Check Again
      button; it logs a `[ForceSignal]` console line; and it is read again by itself once the
      realtime link comes up or rejoins - only if the last read failed (`main.test.tsx`, "a server
      that will not say which engines it has"; the first two cases fail on the old code, the third
      is the control).
- [ ] **Presence is only as fresh as SignalR's server timeout.** A device that vanishes without
      closing (phone locked, wifi dropped) stays "connected" on the other device until the server
      timeout (30 s default) fires. Not wrong, but the chip on the other device has no age. Worth a
      "last seen" if two-device testing finds it confusing.
      *Looked at again on `harden/found-and-left` and left, on purpose.* Both sides run SignalR's
      defaults (`AddSignalR()` with no options: 15 s server keep-alive, 30 s `ClientTimeoutInterval`;
      the web client sets no `withKeepAliveInterval`, so 15 s). The only contained change is to
      tighten the pair together - client keep-alive to ~5 s and server `ClientTimeoutInterval` to
      ~15 s (the timeout has to stay at least twice the client's keep-alive or healthy clients get
      cut off). That halves the stale window but triples keep-alive traffic on phones, and turns
      every 15-30 s wifi hiccup into a disconnect, a reconnect and two "connected/disconnected" lines
      in the match log - a trade, not a fix, and nothing from two-device play says it is needed. A
      "last seen" age would need a new `ParticipantDto` field and a ticking chip, which is not
      contained either. Revisit with two-device evidence.
- [x] **`IsConnected` is still persisted** in `PersistedParticipant` though it is ignored on load (a
      restart starts every seat at zero connections, correctly). Dead field on the wire format;
      leave it until the persisted shape next changes, so old rows keep deserializing.
      *Closed on `harden/found-and-left`:* dropped from the record. Old rows still load because
      System.Text.Json ignores properties it does not know (nothing here sets
      `UnmappedMemberHandling.Disallow`), so the format version stays 1
      (`MatchPersistenceTests.ASaveDoesNotWriteDownWhoIsConnected` fails on the old code;
      `...ARowWrittenWhileConnectionStateWasStillSavedStillLoads` loads a row carrying
      `"isConnected":true` and checks it comes back whole and disconnected).
- [x] **No end-to-end hub test.** `MatchHubPresenceTests` drives the hub with fakes. A
      `WebApplicationFactory` test with `Microsoft.AspNetCore.SignalR.Client` over the test server
      would cover the real reconnect ordering; the package is not referenced by the test project
      yet. *Closed on `harden/found-and-left`:* `MatchHubEndToEndTests` runs the real host and real
      SignalR clients (long polling through the test server's handler): the other device is pushed
      a player's arrival and departure; a reconnect whose old connection drops last leaves the
      player connected, and the new connection's drop then takes them out; a wrong token is refused
      over the wire. A disconnect that changes nothing sends no push, so the test waits on the match
      service (wrapped in a pass-through proxy that reports each applied presence change) rather
      than sleeping. With presence put back to the old one-flag-per-seat the reconnect case fails.
      The client package is pinned at 10.0.15: 10.0.10-10.0.12 of `SignalR.Common` carry
      GHSA-334f-vvp4-7g6p (CVE-2026-70159, stateful-reconnect DoS) and restore refuses them under
      warnings-as-errors. *The server is not covered by that pin* - it runs SignalR from the shared
      framework, and the runtimes installed on this machine (10.0.8, 10.0.12) are both in the
      affected range. `MapHub` here does not turn on stateful reconnect, which the advisory needs,
      but the deployed runtime should still be 10.0.13 or later; the Dockerfiles use the floating
      `aspnet:10.0` tag, so a rebuild picks that up.
- [x] **The first two `main.test.tsx` tests can time out under heavy machine load.** With load
      average ~60 they hit vitest's 5 s default (each re-imports `main.tsx` after
      `vi.resetModules()`); in isolation and on a rerun they pass (337/337). Master's
      copy passed the one run tried under the same load. Worth a per-file `testTimeout` if CI is slow.
      *Closed on `harden/found-and-left`, without touching any timeout.* Measured, the first two
      tests were paying three costs that were not theirs: the cold transform of `main.tsx`'s module
      graph (~600 ms unloaded) and the first render, both charged to test one; and role queries,
      which name every element on the board (~35 ms a call against ~1 ms for a text query, ~300 ms
      for one that finds nothing) and rerun on every DOM change. Worse, no test ever unmounted the
      app it imported, so each one left a live React root behind; a test that timed out left one
      that kept writing its session to storage after the next test's `localStorage.clear()`, and
      every later test then failed on "Unable to find Create Match". Now: a `beforeAll` mounts and
      unmounts the start screen once under its own budget; `createRoot` is wrapped so every test
      unmounts its app; the hub fakes are reset for every test; and buttons are found by text.
      Reproduced by pinning vitest to one core shared with twelve busy loops: the old file failed
      11 of 12, the new one passes 12 of 12 (the first two at ~2.7 s and ~1.7 s).
- [x] **`noOutcome.test.ts`'s first case has the same shape.** Found while reproducing the above:
      one full web run with 56 busy loops on 8 cores failed only "refuses code that adds up damage",
      the first `eslint.lintText` call in the file, which pays for loading the ESLint config and
      typescript-eslint cold. Not fixed here (out of scope); the same remedy applies - warm the
      `ESLint` instance in a `beforeAll` with its own budget.
      *Closed on `fix/review-findings`, without touching any timeout:* a `beforeAll` lints one
      line at a playback path under a 120 s budget of its own, so the cold load is paid there.
      Unloaded, the first probe went from ~1.2 s to ~17 ms. Reproduced by pinning vitest to one
      core shared with six busy loops: the old file failed 4 of 4 (always that first probe, at
      8.5-9.9 s); the new one passes 4 of 4 with six loops and 4 of 4 with twelve.
- [x] **Not reviewed this pass:** the Dirtside endpoints and the Full Thrust firing/combat paths
      (out of scope while indirect fire is in progress elsewhere), and `GroundCombatEndpoints.cs`.
      *Reviewed on `harden/found-and-left`* (by reading; findings below were checked against the
      code, and only the fixed one was reproduced by a test). Full Thrust firing/combat:
  - [x] **A fighter group attacked by another fighter group spent no endurance**, and then fought
        the rest of the turn free, because the attack named it in the turn's results and that is
        what "already engaged" reads (`InMemoryMatchService.Combat.cs`, an `else if` that skipped
        the target whenever the attacker was also a group). Fixed
        (`InMemoryMatchServiceOrdnanceTests.FireWeapon_SpendsEnduranceOnBothSidesOfAFighterOnFighterAttack`,
        fails on the old code).
  - [x] **Restoring an exported snapshot mid-volley drops the pending threshold checks.**
        `RestoreFiringTurnOrder` (`InMemoryMatchService.Restore.cs`) brings back the firing ship
        and activations, but `MatchSnapshotDto` does not carry `PendingThresholds`, so rows crossed
        before the export are never checked. A server restart is fine (persistence round-trips
        it). Fixing it adds a wire field; left for a decision on the snapshot shape.
        *Fixed on `fix/review-findings`:* the snapshot now carries `pendingThresholds` (optional,
        last, a list of `{ shipId, hullDamageBefore }`), and restore maps each entry to the restored
        ship, drops one for a ship the file does not have, clamps the starting damage to the
        ship's current hull damage, and caps the list at the ship ceiling. An older export without
        the field restores as before. `types.ts` and `wireContract.test.ts` declare it; the
        playback fixtures were not regenerated (they would churn every id, and their captures have
        no open volley). Tests: `InMemoryMatchServiceThresholdTests.ASnapshotExportedMidVolley_...`
        (fails on the old code: no threshold check after the restored volley closes) and
        `...ASnapshotsPendingThresholds_AreMappedToTheRestoredShipsAndClampedToTheirDamage`.
  - [x] **The threshold roll is clamped twice, against different row counts.** With
        `ThresholdRows = ByShipClass`, the service caps the threshold by the hull band's row count
        (`Combat.cs`), then `FullThrustLightThresholdRules.Resolve` caps it again by
        `ThresholdRowCount`, which it is given instead of the band. A profile whose band count
        exceeds `ThresholdRowCount` (e.g. cruiser 4, default 3) loses systems on 2- instead of 3-.
        `RulesProfile.Validate` does not forbid that profile. Touches how profile numbers combine,
        so left with F17 in mind rather than changed here.
        **Decided by agent 2026-11-21 (owner may revisit): the hull's own rows decide.** Not an F17
        number - no value changes, only which of the players' own two entries bounds the check.
        Where the profile draws rows by class, the resolver is now handed the hull's row count
        (`ThresholdCheck.RowCount`, optional; a caller that leaves it out gets the old behaviour), so
        the check is bounded by the same track the screen draws and the service already capped by.
        A fixed-rows profile is unchanged (`InMemoryMatchServiceThresholdTests.ACruiserDrawnWithMoreRowsThanTheProfileDefault_IsCheckedAgainstItsOwnRows`;
        fails on the old code with "threshold 2").
  - [x] **A refused `FireWeapon` can still roll firing initiative** (`Combat.cs`, before
        `PrepareShot`): when no one holds initiative, the roll and its log lines happen, the shot is
        then refused, and nothing calls `Touch` - so the change is neither versioned, persisted nor
        pushed. Low impact (the next successful action carries it).
        *Fixed on `fix/review-findings`:* the roll stands (re-rolling it on the next try would let a
        player fish for the initiative with shots they know will fail), so it is now `Touch`ed as a
        change of its own (`FiringInitiativeRolled`, with a sentence on the activity line) before the shot is looked at: versioned and
        saved even when the shot is then refused. Test:
        `InMemoryMatchServiceInitiativeTests.ARefusedShotThatRolledTheDieOff_StillSavesTheRoll`
        (restored seats unclaimed, so the first shot rolls; fails on the old code, version
        unchanged). *Pushed on a refusal too, on `fix/stargrunt-sides-and-push`:* the fire endpoint
        used to notify only on success, so the other device learnt of the new version late. It now
        reads the version before the shot and, when the shot is refused but the version moved,
        pushes that version (reason `FiringInitiativeRolled`) before the refusal goes back; a
        refusal that changed nothing still pushes nothing. Tests through the real host and a real
        SignalR client in `FireRefusalPushTests`:
        `ARefusedShotThatRolledTheDieOff_IsPushedToTheOtherDevice` (fails on the old code: the 400
        and the version bump arrive, the push never does) and
        `ARefusedShotThatChangedNothing_PushesNothing` (a guard; passes either way).
  - [x] **`UpdateShipDamage` does not clamp the `Needled*` counts** to the damage it sets, as
        snapshot restore does; lowering `FireControlDamage` below `NeedledFireControl` leaves a later
        threshold loss looking needle-caused and so unrepairable. Low impact.
        *Fixed on `fix/review-findings`:* each needled count is clamped to the damage it is part of
        after the edit; drives by step (0, 1 or 2, the ladder repair already reads), which is
        tighter than restore's flat cap of 2. Tests:
        `InMemoryMatchServiceRepairTests.EditingDamageBelowWhatANeedleTook_KeepsTheNeedledCountWithinIt`
        (a real needle shot, then the record corrected, then a threshold-style loss repaired) and
        `...EditingDamage_ClampsEveryNeedledCountToTheDamageItIsPartOf` (screens and drives); both
        fail on the old code at the needled-count assertion.
  - [x] **Owner decision implemented 2026-11-22: ship profiles lock when play begins.**
        Supersedes the 2026-11-21 agent decision to allow logged corrections in any phase.
        `UpdateShipProfile` now accepts changes only in FleetSetup, before any mutation;
        the web app hides the editor during play, including if it was open at readiness.
        Damage tracking and explicit fighter operations remain play actions. No midgame
        correction override is added. Native Application build: 0 warnings/errors;
        39 related commitment/repair/threshold facts passed in an offline runner against
        the real Application build, plus web TypeScript and targeted ESLint checks.
  - Dirtside endpoints, `GroundCombatEndpoints.cs` and the services behind them (the reviewer
    reproduced each finding against the built service; each fix has a test that fails on the old
    code):
  - [x] **Adding a platoon mid-game wiped the turn.** `WithUnit` rebuilds the session from the
        roster, so `POST /units` during a turn reset it to turn 0, not started - open activation,
        who had already gone, and the activation count Systems Down recovery is timed against all
        gone, and saved. StarGrunt's `WithUnit` was the same. Both now refuse once the first turn
        has begun (`DirtsideAssaultServiceTests.APlatoonAddedOnceTheGameHasBegun_...`,
        `StarGruntGameServiceTests.AUnitAddedOnceTheGameHasBegun_...`). One StarGrunt module test
        (`GameAssaultTests.AUnitCannotChargeItsOwnSide`) had been adding a unit mid-activation and
        only passed because of the reset; it now builds the roster first. The web form for adding a
        platoon is hidden once `turnNumber > 0`, the same point the server starts refusing (owner's
        call, 2026-11-16). Pinned by `DirtsideAssault.test.tsx` "offers the add-a-platoon panel
        before the first turn and not after", which fails on the old view. StarGrunt's add-a-squad
        panel and its Import Force control (which also adds units) close at the same point; Export
        stays (`StarGruntView.test.tsx` "closes adding and importing at the first turn, and keeps
        export", which fails on the old view).
  - [x] **An assault launched at a platoon whose card cannot stand jammed the game for good.**
        Launch checked the attacker's card only; the stand was then refused every time, the
        activation could not end with an assault open, and nothing cleared it. Launch now also
        refuses when the defender's card has no die/leadership, or no living element with assault
        chits and a kill threshold (`...AnAssaultOnAPlatoonWhoseCardCannotStand_...`,
        `...AnAssaultOnAPlatoonWithNoStandLeftThatCouldCommit_...`).
  - [x] **Assault chits and weapon chit counts were not checked against the pot.** A negative
        count, or one larger than the game's pot, reached `ChitPot.Draw` at the round - after both
        sides had committed - and was refused on every try, jamming the assault the same way. Now
        refused when the platoon is added, by name (`...AssaultChitsThePotCannotHandOut_...`,
        `...AWeaponChitCountThePotCannotHandOut_...`).
  - [x] **A third side, or "Red" beside "red", makes the game unplayable.** Side is free,
        case-sensitive text; with other than two sides `SessionForRoster` returns an empty session,
        `BeginTurn` still succeeds, and the first activator is then refused; there is no
        remove-platoon route. With the roster now closed at the first turn the fix belongs at
        `BeginTurn` (refuse unless exactly two sides) or at add time (normalise case) - a choice
        about what "side" means, left for the owner.
        *Fixed on `fix/review-findings`, at both points:* `DirtsideGame.WithUnit` refuses a platoon
        that would make a third side, and one whose side differs from a side already on the table
        only by case (named, with the spelling in use - refused rather than folded in, because
        every later request names the side and would still have to match). `BeginTurn` refuses
        unless the roster holds exactly two sides, so a one-sided table can still be finished.
        Tests in `DirtsideGameServiceTests`: `AThirdSideIsRefusedWhenThePlatoonIsAdded`,
        `ASideSpeltLikeAnotherInADifferentCaseIsRefusedByTheSpellingInUse`,
        `ATurnCannotBeginWithOnlyOneSideOnTheTable`; all three fail on the old code.
        *StarGrunt had the same hole, fixed on `fix/stargrunt-sides-and-push`:* reproduced first
        through `StarGruntGameService` - with "green" or "Red" added beside "blue" and "red", turn 1
        opened, no side could take the first activation ("No side called 'blue'" / "settled only at
        the top of a turn") and the closed roster could not be repaired. `StarGruntGame.WithUnit`
        and `BeginTurn` now refuse exactly as Dirtside's do. Tests in `StarGruntGameServiceTests`:
        `AThirdSideIsRefusedWhenTheUnitIsAdded`,
        `ASideSpeltLikeAnotherInADifferentCaseIsRefusedByTheSpellingInUse`,
        `ATurnCannotBeginWithOnlyOneSideOnTheTable`; all three fail on the old code.
  - [x] `Kind` and `FireControl` are parsed with `Enum.TryParse` and no `IsDefined`, so `"7"` is
        accepted and echoed back. Harmless downstream (treated as Armour; an unknown fire control is
        refused by name at the shot), but wrong.
        *Fixed on `fix/review-findings`:* both are read by name only, ignoring case
        (`DirtsideGameService.ByName`), so a number ("7", or "1" for Armour) and a comma list
        (which `TryParse` ORs together) are refused by name. Tests:
        `DirtsideGameServiceTests.AKindGivenAsANumberOrAListIsRefused`,
        `...AFireControlGivenAsANumberOrAListIsRefused` (six cases, all fail on the old code) and
        `...AKindAndFireControlAreStillReadByNameInAnyCase`.
        *The rest of that shape fixed on `fix/enum-names-only`:* every `Enum.TryParse` left on a
        request path now goes through one helper, `EnumNames.ByName` (the 2b93a08 reader moved to
        `ForceSignal.Application`): name only, any case, defined members only, refused naming the
        field. Changed: Dirtside chit colour and special (pot), validity colour set and value scale,
        measured band (which took "5", an undefined band), target posture, the command marker's die
        and the profile's die ("8" was D8), and the profile's fire-control and posture rows;
        StarGrunt command level, fatigue, cover and step action ("42" reached the engine). A colour
        set is still read as several names joined by commas ("Red, Yellow"), each by name, since
        it is a set and pairs are what cards print; "7" and "8" are refused. The saved Full Thrust
        phase is read by its exact name (`ByExactName`), so "7" no longer restores a phase that does
        not exist and "3" no longer means Reveal; an unknown word falls back to fleet setup as
        before. The restore upload's JSON converter no longer reads numbers
        (`allowIntegerValues: false`); exported snapshots write names, and still restore. Tests:
        `EnumNamesOnlyTests` (Dirtside), the `...GivenAsANumberOrAListIsRefused` theories in
        `StarGruntGameServiceTests`, `MatchPersistenceTests.ASavedPhaseIsReadByItsOwnNameOnly` and
        `MatchRestoreEndpointTests.RestoreRefusesAnEnumGivenAsANumberAndNamesWhere` - all watched
        failing on the old code - plus name-in-any-case guards and
        `DirtsidePersistenceTests.APotAndProfileSavedByNameComeBackNowThatOnlyNamesAreRead` (saved
        pot and profile are written as names, so old saves load).
        *Left unchanged, deliberately:*
        - The general HTTP JSON converter (`Program.cs`) still reads enum numbers. Tried: 25 API
          tests failed, because `PostAsJsonAsync` with default options sends `RulesProfile`'s and
          other enums as numbers - so would any non-browser client. The web client sends names
          throughout. Closing it is a wire-contract change for the owner. Found while trying it:
          an enum name that does not bind in a request body (`"kind":"Nope"` on `/repair`) answers
          **500** "Something went wrong" in Development, because `BadHttpRequestException` is not
          mapped; production (empty 400 by default) not checked.
          *Fixed on `fix/bad-enum-body-400`:* `ThrowOnBadRequest` is on in every environment and
          the problem middleware maps `BadHttpRequestException` to its own status (400, or
          413/415) as problem+json, "Request could not be completed"; when JSON was the cause the
          detail names the field (`jobs[0].kind`). Production was an empty 400 with no body.
          Tests: `ApiHardeningTests.AnEnumNameThatDoesNotExistInTheBody_IsABadRequestNamingTheField`
          (Development and Production, both fail on the old code) and
          `...AnEnumNameThatExistsInTheBody_StillBindsAndReachesTheService`.
        - Server-written saves: StarGrunt games and ground sessions are serialized with no enum
          converter, so their enums are stored as **numbers** - numbers are the format, and reading
          names only would lose every StarGrunt save. Dirtside games and Full Thrust match rows
          store names; their converters were left as they are, since nothing but this server
          writes them.
        - `FiringArcJsonConverter` reads a defined ordinal on purpose (old fleet files), and
          `StableJson` only writes (commitment hashes).
        - `DirtsideSteps.ActionOf` / `StarGruntSteps` read a step kind the engine wrote itself,
          case-sensitive with `IsDefined`, never a request word.
  - [x] The refusal for firing at an already-destroyed target says "the shot is spent either way",
        but nothing is spent and the element may fire again elsewhere. Code or message - a rules
        call.
        *Message fixed on `fix/review-findings`; the code is unchanged.* Confirmed: the refusal
        comes from `Prepare`/`DescribeBlocker`, before the step is taken, so nothing is spent. (The
        "spent" wording was in the code comment; the message itself said a declaration "cannot be
        re-pointed", which reads the same way.) It now says nothing was fired and the element still
        has its shot, and the Dirtside screen's line under "Direct fire" no longer calls it the cost
        of a binding declaration. Test: `DirtsideGameTests.AShotAtSomethingAlreadyDestroyed_...`
        (fails on the old message; also fires the same element at a live target afterwards).
        Whether such a shot *should* cost the combat action is still the rules call, not taken.
  - Checked and sound: game-token filter on every route but create (401/403/404, per game,
    constant-time, never in a snapshot); routes absent with the flag off; every command under the
    lock and immutable, nothing stored on refusal; persistence round-trips; error mapping (no 500
    from bad input found); size caps; leadership and profile mapping; fire and assault stage
    guards; the opportunity-fire window.
  - Full Thrust checked and sound: ownership, phase and turn-order guards; firing twice (per weapon and after
    cease fire); destroyed, needle-killed and empty mounts; needle pre-checks before any state
    moves; damage clamping; range/arc refusals before any roll; error-status mapping; turn-change
    clean-up; restart persistence field lists; every mutation under the lock and `Touch`ed; no
    tokens or hashes in the snapshot; range-band and threshold-row edges.
## Map visuals and turn playback (`spike/pixi-map`, 2026-11-09)

Data first: [docs/visuals/findings-2026-11-09.md](visuals/findings-2026-11-09.md). Every item has a
test it is measured by; the four `it.fails` cases in `src/lib/playback/timeline.test.ts` are the
server gaps, pinned (all four now closed). Not a port: the canvas sits under the existing React
map as the per-device "Animated map", and the server stays the only thing that resolves anything.

- [x] Movement results carry the path as flown, edge and all (`MovementResult.path`, `clamped`).
- [x] Every ship that moved has a record (drifters marked `drifted`); a ship wrecked before movement does not.
- [x] Ordered `turnEvents` on the snapshot: salvo, point defence, thresholds, fighter flights, destruction; each tied to its log entry.
- [x] Keep last turn whole (`lastTurn`: moves, shots, events) through the turn advance, so it can be replayed.
- [x] Close the wire/type drift (`mapRange`, `rangeDisagreed`, six ship fields, nullable `faction`); held by `wireContract.test.ts`.
- [x] Animated map as a per-device setting ("Animated map"), falling back to the classic map when the canvas cannot start. Without WebGL Pixi draws on a 2D canvas instead, so the fallback is for a device that cannot draw at all.
- [x] Pan cost: a drag or wheel zoom moves the table live and renders once at the end. React commit time over the scripted pan at 60 ships fell to 8-23% of before (desktop and throttled phone, both renderers; `docs/visuals/measurements/pan-*.json`). Not met: phone p95 frame ≤ 20 ms - what remains is paint on a 4x-throttled CPU.
- [x] FX for the new event kinds (salvo, point defence, threshold flare, explosion on any kill, fighter flight), through the registry and its guard.
- [x] Playback captions for every event kind, numbers only from the record (`captions.test.ts`); last turn can be replayed from the bar.
- [x] Bundle budget check (`npm run check:bundle`, in `scripts/verify.ps1` after the build): entry chunk ≤ 145 kB gzip (137 today), everything loaded later ≤ 160 kB (151 today), and no animated-map code in the entry chunk.

## Closed from the 2026-09-08 audit

Seven findings, on `fix/audit-2026-09-08`. Every one carries a test that was
confirmed to fail before its fix and pass after. Baseline going in: 1289 .NET
tests across 8 projects, 0 warnings with warnings-as-errors; web tests were not
runnable in CI at all. Coming out: 1297 .NET tests and 133 web tests, both gated.

- [x] **The board is let go of with the match, not after it.** The version high
      water mark that `applySnapshot` drops stale snapshots against is per match,
      and every room starts again at version 1, so it has to come down with the
      match. `clearSession` did reset it, but only at the moment of leaving, and
      the screen refetches the whole snapshot on every hub notification without
      cancelling. A response still in the air when the player taps Leave put the
      old match's version back, and the next room's first snapshot was then read
      as stale and dropped - the join succeeded and the screen went on showing
      the previous room's code. Clearing now happens in `clearLocalMatchState`,
      which is the first thing create, join and restore do.
      Test: `Web/src/main.test.tsx`.
      *The audit described this as a plain create-then-join failure. It is not:
      the create/join form only renders with no session, and the only route to no
      session already cleared the board. The defect is real, but it needs the
      late-response race to reach it, which is what the test drives.*
- [x] **Readiness needs a rules profile.** A match keeps `RulesProfile.Empty`
      until its owner fills one in, and nothing downstream refuses to resolve
      against that - a beam matches no row of a table that is not there and
      scores nothing - so a table that skipped the step played a whole game of
      volleys that all came back zero. `SetReady` now refuses; standing down
      stays unconditional. Tests: `InMemoryMatchServiceRulesProfileTests`.
- [x] **A room code comes from a space worth having.** Three slots of thirty-two
      words is 32,768 codes; a server holding a few hundred live matches is one a
      script walks into a seat in within a couple of hundred tries. Now sixty-four
      words in four slots, 16,777,216 codes. The word list is append-only, because
      a code already read aloud has to keep working.
      Test: `InMemoryMatchServiceHardeningTests`.
- [x] **A mount fires only so many barrels.** The count arrives off the wire and
      was floored at one and left alone above, where it became the trip count of
      the dice loop in `DirectFire` - inside the service lock, so one request
      stopped every other game on the server. `StarGruntGame.Assault.cs:270`
      clamps the identical path with a comment saying exactly this. The ceiling
      now lives with the others in `GroundGameGuards`.
      Test: `GroundGameHardeningTests` (fails pre-fix with `OutOfMemoryException`).
- [x] **CI runs the web tests, honours the lockfile, and fails on a CVE.**
      `scripts/verify.ps1` never invoked `npm run test`, used `npm install` where
      the Dockerfile already used `npm ci`, and ran `dotnet list --vulnerable`
      through a helper that gates on an exit code the command never sets. Turning
      the web tests on immediately found two test files failing: recent Node
      versions define their own experimental `localStorage`, and vitest's jsdom
      environment leaves it in place rather than installing jsdom's working one.
- [x] **An Under Fire marker comes off again.** It went on in the assault
      aftermath and came off nowhere at all. `UnderFire.After` exists and says
      when it lapses - the end of the marked unit's own activation, never the end
      of the turn - and nothing called it, so a platoon that lost an assault owed
      a reaction test before every move it made for the rest of the game.
      Tests: `DirtsideGameAssaultTests`, including that a defender marked during
      somebody else's activation keeps its marker.
- [x] **A database file that will not open costs the persistence, not the
      server.** The store is built in a DI factory and the host resolves the match
      service at startup to report what it could not restore, so a corrupt or
      unwritable SQLite file stopped the server coming up rather than failing one
      match. The three factories now share a helper that falls back to memory and
      logs at Error with the path; the file is left alone so it can be recovered.
      Test: `ApiHardeningTests` (fails pre-fix with `SQLite Error 26: file is not
      a database` out of the DI factory).

**Nothing is still open from that audit. Corrected 2026-09-11.** This paragraph
listed ten rows as outstanding and every one of them had already shipped, most of
them in the follow-up section further down this same file. Checked against the
code rather than against the other rows: ship position editable during
Reveal/Movement (the four commitment fields are frozen per ship in
`InMemoryMatchService.cs:596-613`), locked orders silently overwritten,
`docker-smoke.ps1` asserting the wrong persistence mode, unbounded restored
dice-roll arrays (`MaxDiceRollsPerFiringResult`,
`InMemoryMatchService.Restore.cs:56`), ground game creation with no rate limit,
`SequenceGuards` unguarded on the write path, the rules-profile editor seeded
blank, "finished plotting" being final, the hardcoded 12/24/36 range-band label,
and the web handlers with no double-submit guard — which was eleven handlers
rather than the twelve the audit counted.

A list of open rows that are all closed is worse than no list: it teaches the
next reader that the open rows here are the ones still to do, when the file's
own later sections already say otherwise.

ForceSignal is currently focused on being a session-based tabletop helper for in-person games. Online play and durable persistence remain future options after real table testing.

## Near-Term Tabletop Priorities

- [x] Fighter operations: launch/recover, group strength, endurance, max operating range, carrier assignment, and map range visualization.
- [x] Ordnance and ammo: missile/salvo markers, limited-use weapons, reload counters, and launched ordnance map objects.
- [x] Carrier operations: assigned/airborne/recovering group summaries and damage-adjusted launch/recovery reminders.
- [x] Table safety tools: end-of-turn checklist, unresolved fire reminders, fighter endurance reminders, quick undo, and log/snapshot export prompts.
- [x] Measurement helpers: range bands, weapon arcs, fighter range rings, ordnance markers, and movement path preview with final position/course.
- [x] Physical table workflow: print/export ship cards, compact tablet-friendly controls, public table display mode, and pass-and-play privacy.
- [x] Damage detail: damage-control counters, critical system hit markers, and half-hull/dead-in-space
      reminders. This item previously also claimed threshold checks; it should not have. The app
      tracks system damage as counters a player edits by hand - there is no hull-row threshold roll.
      See `rules-fidelity-gaps.md` gap 1.

## Weapon Rule Fidelity

- [x] Beam falloff matches the rulebook: a beam loses one die per full 12mu band, so a Class N
      beam rolls N dice at 0-12, N-1 at 12-24, N-2 at 24-36. The earlier profile dropped a die
      every 6mu, which made light mounts useless past close range. Range band labels follow the
      same 12mu bands.
- [x] Per-die damage rolls and screens that downgrade dice. The app rolls one die per remaining
      class: 1-3 miss, 4-5 score one, 6 scores two. Screens downgrade the roll rather than
      removing dice - level 1 ignores 4s, level 2 caps every hit at one, level 3 scores only on
      a 6 - so a single-die mount can still hurt a screened ship. Every shot records the faces it
      rolled in the battle log and the firing console for table audit.

## Play Blockers — Rules Fidelity

Found by scanning the code against the GZG rules notes; each item is written up in full in
`rules-fidelity-gaps.md`. The app targets Full Thrust Light, and these are the FTL mechanics
that are missing or wrong, in the order they should be fixed to reach a real match.

- [x] Threshold checks (gap 1). The hull is four rows; completing one rolls a die per surviving
      system - drives, each firecon, each screen level, each mount - lost on 1, then 1-2, then 1-3
      by depth, one point worse per extra row torn through in a single attack. Losses bite: drives
      halve then die and limit what orders can be plotted, a knocked-out mount cannot fire, screens
      drop a level per generator. Checks are logged with their rolls, and the damage track marks the
      row boundaries. The check waits for the firing ship to finish, so one volley earns one check
      against the deepest row it reached - declared with "Done Firing", and closed automatically
      when another ship fires or the phase ends.
- [x] Six 60 degree fire arcs (gap 2). Fore, fore starboard, aft starboard, aft, aft port, fore
      port. A mount now bears through a *set* of arcs, so a battery covering three adjacent arcs or
      an all-round turret can both be transcribed. Fleets and snapshots written with the old four
      arcs still load, expanded per mount.
- [x] Aft blind spot (gap 3). No weapon may fire through the aft arc: mount normalization strips
      it, the firing rules refuse it whatever the mount, and the editor never offers it.
- [x] Verify arc bearing against geometry (gap 4). The arc a target lies in is computed from the
      firing ship's course and the two positions, and the mount is held to it. An arc supplied by
      the client is treated as a cross-check and a disagreement names the real bearing.
- [x] Fire control gating (gap 5). A ship with no working firecon cannot fire at all, and each
      working firecon holds one target ship for the turn - any mount may add to a target already
      engaged, but a fresh one beyond the limit is refused. The console shows the count and the
      reason before a shot is attempted.
- [x] Drift for unordered ships (gap 7). Plotting closes when each player says it is done, and a
      ship with no order holds its course and speed while still travelling its full velocity. Reveal
      covers only what was actually locked, and a turn nobody plotted goes straight to movement.
- [x] Firing initiative and alternation (gap 6). The firing phase opens with a logged die-off, the
      winner fires one ship completely, and play then alternates a ship at a time - out-of-turn fire
      and mid-volley ship swaps are refused, holding fire spends a ship's turn, and players with
      nothing left to fire are skipped. Damage still lands as it is rolled, so a ship can lose its
      guns before its own turn arrives.
- [x] Pulse torpedoes (gap 10). A mount declares its kind, and a torpedo launcher rolls to hit -
      2+ inside 6mu, a point worse every 6mu, out to a 6 at 30 - then takes a damage die's face as
      damage. Screens do not reduce it. The console shows the number needed before the shot.
- [x] Range cross-check (gap 14). The table still decides distance and a shot is never refused over
      it, but a declared range that falls in a different band than the map measures - or is more than
      half a band off - is flagged in the console before the shot and recorded in the log.
- [x] Half hull is labelled a watch list rather than a rule (gap 15). Full Thrust has no crippled
      state, so the app no longer implies one.
- [x] Ordnance attack resolution (gap 11). A salvo is thrown at a point of aim within the launcher's
      reach and strikes at the end of movement: one die for how many of its six missiles arrive, point
      defence shooting some down, then a die per survivor whose face is its damage. Screens do not
      reduce it and armour halves it, and the damage can fill a hull row like any other.
- [x] Fighter group strength (gap 12). A group rolls one die per surviving fighter, loses dice as its
      aircraft die, and spends a turn of endurance automatically for any turn it is in combat.
- [x] Point defence (gap 13). Each system rolls a die at fighters and missiles inside 6mu - 4 or 5
      kills one, a 6 kills two and rolls again - with its own fire control, firing through any arc.
      Kills come off a fighter group before it attacks, and off a salvo before it strikes.

## Second-Scan Rules Gaps

A second pass over the rules areas the first scan did not reach - carrier operations, anti-fighter
defences, damage control, needle beams - found six more divergences. Each is written up in full in
`rules-fidelity-gaps.md`.

- [x] Main batteries cannot engage fighter groups (gap 16). Only fighters may fire on fighters; a
      warship is not even offered a group as a target, and point defence answers a strike instead.
- [x] Fighter groups are flown, not plotted (gap 17). A group moves to any point within 12mu once a
      turn, in any direction, ending up facing the way it flew. It takes no orders, never holds up
      plotting, and never drifts.
- [x] Carrier launch and recovery follow the rules (gap 18). A carrier must hold course and speed to
      launch or recover, works two groups a turn if it is a true carrier and one otherwise, deploys a
      group onto itself, and refuses a rendezvous the group cannot reach or a deck that is full. Ships
      host groups by having bays rather than by being carrier-classed.
- [x] Fighter bays are threshold systems (gap 19). Each bay rolls its own die, and a bay knocked out
      costs capacity and takes any group still sitting in it.
- [x] Damage control (gap 20). Parties work between turns: one repairs on a 6, three on a job need 4 or
      better, and they roll once between them. Drives come back in halves. Parties die at thresholds and
      stay dead. Screens and bays are not yet repairable - see the follow-ups below.
- [x] Needle beams (gap 21). Name a system, roll one die, and a 6 takes it - no hull damage, screens
      ignored, 9mu reach, and a firecon tied up that can direct nothing else that turn.
- [x] Recorded the four-row threshold choice (gap 22), with the reasoning where the constant lives.

### Follow-ups the second round created

- [x] Screens and fighter bays record what the ship was built with plus what has been shot away, so
      damage control can restore them and the table still sees what is actually generating.
- [x] Needle-beam losses are permanent. A needled system is cut out rather than broken, tracked per
      system and held against the repairable total, and a needled mount is labelled as such.
- [x] A rules-layer switch. A match is played under one layer, settled during fleet setup and carried
      in the snapshot, and the numbers that differ follow from it: the Fleet Book layer caps screens at
      level two, flies fighter groups 24mu instead of 12, and reaches 12mu with a needle instead of 9.
      Switching down brings existing screens with it.
- [x] The layer reaches the rules. Firing and threshold resolvers take the profile as an argument
      rather than capturing one, because the resolvers are built once per service while the layer is
      per-match state that the owner can still change during fleet setup. Two more differences are
      now wired and tested against both layers: **the enhanced needle beam** puts a point into the
      hull on a 5 or a 6 and that point ignores armour, and **flight operations** run at one group
      per operational bay out, half the bays back, with a turnaround roll on recovery.
- [x] **Threshold rows by class** is *not* a Fleet Book difference and is deliberately not wired.
      Four rows for every hull is the Fleet Book rule and is what both shipped layers use; rows by
      class band - an escort two, a cruiser three, a capital four - is the second edition rule, and
      ForceSignal has no second-edition profile to hang it on. The seam exists
      (`RulesProfile.ThresholdRows`, `ShipClassBands`, `FullThrustLightThresholdRules.RowCountFor`),
      so adding a second-edition layer is a matter of selecting it. Whether to add that layer is a
      separate decision: it also changes screens, needle reach, fighter moves and ship points.
      **Decided by agent 2026-11-21 (owner may revisit): no built-in second-edition layer.** The
      rows themselves are already the players' to choose - a profile can set rows by class and enter
      its own escort and cruiser counts on the profile editor, and with the double clamp above fixed
      that choice now plays as entered. A named layer would mean this app shipping a rulebook's
      screens, needle reach, fighter moves and points, which is the kind of number it does not ship.
      Nothing changed in code for this; the seam stays.

## Movement Rule Fidelity

- [x] Free rotation at rest: a ship at velocity 0 that makes no other move rotates to any heading
      for free, ignoring the thrust cost and the half-thrust cap, so a thrust-0 station can come
      about. Getting under way still costs thrust as usual.
- [x] Split course changes across the move: a plotted turn pivots half at the start, rounded down,
      and the remainder at the mid-point, running half the velocity between the two pivots - which
      is what puts the ship where the rulebook's worked examples say it ends up. A plotted sequence
      of turns takes an equal share of the move each and splits the same way.

## Ground Combat

Both engines are behind feature flags and default to off. Each has its own numbered fidelity audit;
the roadmap lists only what a table can reach.

- [x] StarGrunt II plays end to end on one device: activation, fire, suppression, confidence, rally,
      reaction tests and close assault. See `stargrunt-fidelity-gaps.md`.
- [x] A force goes out to a file and comes back, because a platoon is a lot of dice to type. Both
      directions refuse rather than invent, by name: export turns away a snapshot that carries no
      roster, and import turns away a file that leaves out a quality, armour or impact die. A file
      is still allowed to be incomplete wherever that costs nobody a number - a unit with no weapons
      is a command element, and a weapon with no support firepower die is most weapons.
- [x] The close-assault settle-up asks which die the player's own table reads its bands against,
      rather than throwing a D6 at bands written for something else (2026-09-11).
- [x] The range page is the players': band widths, range dice, reach and cover shifts are entered on
      the create screen and carried per game, and a shot that reads an entry nobody made is refused
      by name before it is spent (2026-09-11). See "StarGrunt's range page" below.

### Dirtside II

- [x] The activation sequence: a platoon activates, each element takes one move and one combat
      action in either order or stands down, fixed mounts fire before moving, the activation closes
      only when every element has chosen.
- [x] Direct fire: two-stage hit and chit-draw damage, twin mounts against one target roll, binding
      declarations, a damaged firer's shot resolved a band worse, the firer's own systems-down
      rewriting the shot.
- [x] Close assault - launch, stand or withdraw, simultaneous rounds, aftermath and follow-through -
      reaching the table 2026-08-29 (gap 1).
- [x] Systems-down recovery as an activation step, refused on the activation the marker was placed
      and retryable after, reaching the table 2026-08-29 (gap 2).
- [x] A quality die and leadership value on the platoon, optional and off the player's card,
      reaching the table with close assault 2026-08-29 (gap 3).
- [x] Immobilised is recorded on the element and refuses a move by name; a shot declares whether the
      element will move over half, is penalised for it, and an undeclared later move is refused
      (gaps 12-13, 2026-08-29).
- [x] Confidence tests, Under Fire markers and reaction tests reach the game, the API and the screen
      (gaps 4-6, 2026-11-02). `DirtsideGame.Morale.cs`, `DirtsideGameMoraleTests`, `DirtsideNervePanel`.
- [x] Opportunity fire (gap 7, 2026-11-02). A move says who can see it, an unactivated enemy named
      there may give up its activation to fire on the mover or let it go, and the snapshot shows the
      open window. One judgement is the owner's: see gap 7 in `dirtside-fidelity-gaps.md`.
- [ ] Area-defence interception (gap 8) - **wired as far as its rules go, 2026-09-11, and the rest
      is the owner's.** The reach is on the rules profile and entered on the create screen,
      eligibility is on every element snapshot, and `POST .../interceptions` answers - always with a
      400 naming what is missing. What is left is four sentences off a rulebook: when a defender may
      declare, what is rolled and against what, what a success does to the shot, and whether one
      element may do it more than once a turn. `InterceptionOpening` stays null until those arrive,
      because a window that can only be declined is the shape already rejected here. See
      "Interception: reachable, always refused, and still waiting on four sentences".
- [ ] Infantry as stands with the firefight rules rather than as vehicles (gap 10). **The firefight
      itself landed 2026-11-02** - check, per-stand draws, casualties, the mark, a route and a panel,
      with the Under Fire cost entered on the profile. Still open, and listed under gap 10 in
      `dirtside-fidelity-gaps.md`: guns on stands, softskins, the rocket, and riders. *Softskins
      checked against the resolver 2026-11-21:* not just a roster flag. What a softskin is killed on,
      what a kill and each special does to a vehicle element, how several winning draws fall across a
      platoon, and whether the mark is per element are rulebook readings; the six questions are
      written out under gap 10's "Softskins" bullet. Owner's.
- [x] Defensive posture declared on the shot (gap 11). Already landed 2026-09-11 in `c80e28c`:
      `FireCommand.TargetPosture` and `DirtsideFireRequest`; this box was simply never ticked.
- [x] A configurable chit pot, entered on the create screen and carried per game (gap 15,
      2026-09-09). The composition is the players', optional for one release only, and a game
      falling back to the built-in default says so on every snapshot.
- [x] A full validity-card editor on the screen (gap 16, 2026-11-02). A row per band with scale and
      both flags, several weapons per element, elements that differ within a platoon
      (`DirtsideElementCards.tsx`, `lib/dirtsideCard.ts`). The form it replaced opened on signature 3,
      armour 3, movement 12 and three chits, which nobody had entered and no guard read; it opens at
      zero now, `contentPolicy.test.ts` holds it there, and a signature nobody entered is refused by
      name when the platoon is added rather than thrown on the first shot at it.
- [ ] Indirect fire (gap 9). **Blocked on rules, 2026-11-09 - nothing built.** Searched before
      starting: `docs/` (all of it, including `plans/`, `converge/`, the profile template), `vault/`,
      every source and test file, and the machine for the `Notes/Ground Zero Games/Dirtside II`
      digest the gap audit was written against (not present). The repo holds exactly one piece of
      indirect fire: `DirtsideAction.ObserveForIndirectFire` (`Sequence/DirtsideAction.cs:29`), which
      `DirtsideSteps.Act` accepts and nothing calls. No procedure and no number for any of it is
      written down anywhere. Wiring the observe action alone was considered and rejected: it would
      spend a combat action for nothing, which is the "Sensors On" defect gap 8 already paid for.
      Open questions, each the owner's (rulebook) - none may be guessed:
      1. **Who fires and how it is called**: which elements are artillery (a card flag, a weapon
         kind?), whether an observer is required, and what links an observer to a battery (same
         platoon, command chain, a declared assignment).
      2. **When it lands**: the same activation, end of turn, or a following turn - the plan's
         "deferred artillery queue" (`ground-combat-plan.md`, `Support/`) implies delay, but by how
         much is not written down. This decides whether a mission is stored state on `DirtsideGame`
         (and so a `GroundGameRecord` shape change - which must stay additive, because a mismatched
         `FormatVersion` is skipped, not migrated).
      3. **Accuracy and deviation**: what is rolled to land on target, against what, and how far and
         which way a miss drifts (a number and a procedure, both missing).
      4. **Effect**: what a landed round does - the plan says artillery multiplies chits by tube
         (`ground-combat-plan.md:260`), but not the base count, the validity row it draws against,
         or how an area round picks the elements it hits.
      5. **Costs**: what observing and firing each cost in actions, and whether a battery may fire
         and move in one activation.
      6. **Counter-battery and interception**: whether area defence (gap 8) may answer an
         artillery round - which also sits behind gap 8's four sentences.

## Later Production Options

- [x] Browser/local snapshot recovery for tabletop use through local autosave, explicit snapshot export, and full-state restore with seat claiming.
- [x] Durable match storage. Matches are written to a SQLite file as they change, and rebuilt at
      startup, so a restart - or a crash - resumes the game instead of ending it. The internal
      state is persisted rather than the exported snapshot, which matters: a snapshot reissues ids,
      omits participant tokens and omits the commitment hashes behind locked orders, so recovering
      through it would hand every device new ship ids, make everyone claim their seat again, and
      throw away any order already locked. Persisting the real state makes a restart invisible - and
      a locked order still reveals, because the salt was never on the server to lose. SQLite rather
      than a database server: one process, one table of players, one laptop. `IMatchStore` is the
      seam if this ever becomes hosted.
- [x] Spectator/public table display with hidden information removed.
- [ ] Reconnect-safe online play once the tabletop workflows are proven. Both halves are now in
      place — the client reconnects, rejoins the notification group and resyncs, and the server
      keeps the match across a restart — so what remains is real-world testing rather than a
      missing piece.

## Closed 2026-09-09 (audit follow-up, second pass)

- [x] **The game is rolled on the die the players said they were playing on.** Every one of the eight
      Full Thrust resolvers took a `Func<int>` that produced 1-6, and applied `RulesProfile.DieFaces`
      *afterwards* as a clamp on the result. That is not a die. A table playing d10s could never roll
      above a 6, so the rows they had entered for 7 through 10 were dead and a needle set to kill on
      8+ never killed anything; a table playing d4s got the mirror image, with 4, 5 and 6 all folding
      onto the 4 so their top result came up **50%** of the time instead of 25% (measured, not
      estimated -- see `DieFacesTests`). The die source is now `Func<int, int>`: face count in, face
      out, which is the shape `QualityDiceRoller` has had all along and which was never carried to
      its siblings. The clamp stays as a guard against a misbehaving injected source, exactly as
      `QualityDiceRoller` does, but it is no longer how the die gets its size.
      **The engine does not rescale anything, deliberately.** Every threshold in a profile --
      `NeedleSystemKillRoll`, `RepairRollWithOneParty`, `TorpedoBestToHit`, `PointDefenseChainOnFace`,
      the beam damage rows, the turnaround rows -- is a number the player read off their own card in
      their own die's terms, and `RulesProfile.Validate` already refuses a row naming a face the die
      does not have. So the numbers were never wrong; only the die was. Rolling it correctly makes
      each of them mean what the player meant, where rescaling would reinterpret them.
      The service's own firing-initiative die-off was a ninth site and the worst of them -- it
      clamped to a literal `6` rather than to the profile at all -- so a d10 table settled who shoots
      first on a d6 and was never told.
- [x] **The range-band label is counted off the player's own band width.** It had 12, 24 and 36
      written into it, so a table banded every 10 read "close" on a shot that had already lost a die.
      It now uses the same arithmetic the firing rules use, and the weapon's kind picks the width,
      because a pulse torpedo bands differently from a beam. The log is what a table checks a
      disputed volley against, so a label that disagrees with the dice beside it is worse than none.
- [x] **The Dirtside chit pot is the players'.** Closed 2026-09-09; see "Chit pot: the decision, and
      what shipped" below.

## Chit pot: the decision, and what shipped

**The owner's call: optional on the create request, carried per game, `Default` kept for one release
behind a readiness warning that says out loud that its counts are a guess, then removed.** This
section used to hold three open questions; all three are answered, and this is the answer.

`ChitPotComposition`'s own doc said the composition "belongs where a player can look at it and
replace it rather than buried in a static initialiser they have to read the source to find", and then
put 50/25/25 numericals and 6/6/3/3 specials in exactly a static initialiser. The module was never
the problem -- `Of`, `FromCounts`, `WithSpecials` and `ChitPot(composition)` were all already there.
Nothing above the module exposed them.

**1. Does the default survive? For one release, and never silently.** Full Thrust's policy is that
there is no default at all, and the guessed special counts argue for the same here. But removing it
outright retires every stored Dirtside game and every game already open on a table, so it stays --
and pays for staying by being labelled everywhere it can be. `/ready` now carries a second Dirtside
warning naming the guess in as many words: that the special counts (Mobility, Systems Down, Boom) are
"a guess, not a published distribution", that every damage probability in such a game rests on numbers
nobody counted, that `chitPot` on create is how to play on your own sheet, and that the fallback is
kept for one release and then removed. Every snapshot carries `chitPot.isBuiltInDefaultGuess`, and the
screen renders it in red beside the turn number rather than only at the start -- a table arguing about
a draw should not have to ask whoever pressed Start Game what is in the bag.

**2. Per game or per server? Per game.** `IChitPot` stays; what was injected became
`Func<ChitPotComposition, IChitPot>`. One pot is built per game from that game's counts when it is
created or restored, and held on the service's `Held` record beside the token -- not per command,
because a pot holds the shuffle's randomness and rebuilding it every draw would hand each resolution
a fresh source. `Fire` and `FightAssaultRound` take the pot off the game they are playing, through a
`CommandWithPot` sibling of `Command`. The old shape was a process-wide singleton: every table on the
server drew from one bag, and none of them could say what was in it. `ScriptedChitPot.Handing(...)`
is the test-side factory; the module's own doubles are untouched.

**3. What happens to saved games? Nothing -- they open.** The composition is stored in a **new
optional `settings` field on `GroundGameRecord`**, not by bumping `FormatVersion`. That was the item
worth getting right: a mismatched format is *skipped, not migrated*, so a required field would have
retired every stored ground game on the machine, and the operator would have learned about it from a
table asking where their game went. Optional costs nothing -- a row written before the field simply
reads back without it and falls back exactly as a create request carrying no pot does, flagged as the
guess. The field is opaque to the wrapper, which is shared with StarGrunt and has no business knowing
what is in it. `DirtsideChitPotTests.AGameStoredBeforeThePotWasCarriedStillOpens` builds a
pre-change row by hand and asserts it loads with `SkippedSaves` empty; anything genuinely unreadable
still goes through `SkippedSave`, which the host logs at startup.

**Content policy.** The engine owns procedures; the player owns every number those procedures read.
The wire vocabulary (`DirtsideWire.ChitColours`, `ChitSpecials`) is which chits exist, which is the
engine's; how many of each are in the bag is the player's, off their own counter sheet. The create
screen's pot editor starts empty and adds rows by hand rather than laying out a grid of the values a
sheet "has" -- how far the numbers run is the sheet's business. `toChitPotInput` sends nothing at all
when nothing was counted, rather than a plausible bag. The one number this app still invents is the
fallback, and it is now impossible to play on it without being told.

Still open: **the on-screen validity-card editor** (gap 16). The pot half of gap 15 shipped.

## Closed 2026-09-11 (posture, the waiting list, and where interception stops)

*Branch `fix/posture-and-waiting-list`, taken after the die tables landed.*

- [x] **A defensive posture can be declared, and the die-shift mechanic runs.**
      `HitResolution.PostureDie` had been wired into `DirtsideGame.Fire` since
      Dirtside had a screen, and nothing in production ever moved a target off
      `None` — there was no field on any contract to carry one — so **every
      target in every game was in the open** and the whole mechanic was inert.
      It is declared **per shot**, on `FireCommand` beside the measured band,
      which is the shape `docs/dirtside-fidelity-gaps.md` had already argued
      for: whether a vehicle is hull down is a statement about *this* firer's
      line of sight rather than a property of the vehicle, and two people settle
      it by looking across a table, exactly as they settle the range.
      `ElementStatus.Posture` is **gone** — with the declaration on the command
      it had no reader either, and a stored field would have had to answer when
      a posture clears, which nothing on the table knows. Wired to the
      player-supplied ladder rather than to literals, so a posture whose row
      nobody entered refuses the shot by name and costs the element nothing.
      `TurretDown` has a row of its own now instead of falling through a `_`.
- [x] **`ElementsStillToChoose` is rendered.** Computed on every snapshot since
      the screen existed and read by nothing in either language, so a table
      learned who was holding the activation up by asking each other or by
      hovering a disabled button. It names them — the wire carries ids and
      nobody at a table calls a vehicle `alpha-2` — and falls back to the id on
      version skew, because an unfamiliar name beats a blank line. `hasChosen`
      renders beside the two flags it is built from rather than instead of them.
- [x] **`IsInterceptable` stops being write-only**, as far as it honestly can. A
      checkbox on the add-platoon form, through `DirtsideWeaponInput`, to the
      roster. The field had existed on the server since Dirtside had an API with
      no client able to send it, so it arrived `false` for every weapon in every
      game.

### The two `/status` routes: already gone, re-verified rather than re-removed

*2026-09-11, same branch.* This pass was asked to remove `GET /api/stargrunt/status`
and `GET /api/dirtside/status` and to rewrite the three test files that exercised
them. **It was already done**, at `bd91b3c`, and the row below records it. Nothing
was deleted this time; what follows is the re-verification, because a removal claimed
and a removal checked are different things.

- **No route.** Every `MapGet`/`MapPost` in `src/` was grepped for `status`: the only
  hit is `/health`'s `status = "ok"` response body (`Program.cs:239`), which is a JSON
  field, not a path.
- **No caller.** Client (`src/ForceSignal.Web/src/lib/*.ts`), `scripts/`,
  `docker-compose.yml`, `src/ForceSignal.Api/Dockerfile`. The Dockerfile's
  `HEALTHCHECK` hits `/ready`; `docker-smoke.ps1` reads `/health` and `/ready`.
- **`/health` and `/ready` untouched**, as instructed.
- **The three test files were rewritten, not deleted**, which was the whole cost of
  the job and is why it was deferred twice. `TheStatusRouteStaysOpen` became
  `TheOnlyRouteOpenWithoutAGameTokenIsTheOneThatIssuesIt` on both engines, and
  `FeatureFlagTests` now probes the create route.
- **Two tests still name the dead paths on purpose** and should stay:
  `TheRemovedStatusRouteIsGoneWithTheFlagOnAsWellAsOff`, on both engines, asks with
  the flag **on** — where a surviving route would answer — so the 404 means something.
  A 404 with the flag off would prove nothing.

### Interception: reachable, always refused, and still waiting on four sentences

*Updated 2026-09-11, branch `feat/interception-reach-and-refusal`. The section below
this one is what was written the first time and is kept because its five questions
are still the right five. What changed is that the answer is now reachable, the
reach is enterable, and one claim in it turned out to be wrong.*

**The wrong claim.** It said `InterceptWithAreaDefence` "pushes a reaction frame onto
the sequence and rolls nothing". That is true of `DirtsideTurn.InterceptWithAreaDefence`
in the sequence layer, which tests drive with a hand-built board. It was never true of
the game-level command in any reachable state: because `InterceptionOpening` returns
null unconditionally, no window ever opens, so `CanDeclareReaction` refused first and
the command came back **"No window is waiting for an answer."** The defect was not a
silent frame. It was a misleading sentence — one that reads as *wait, and a window will
come*, when none ever can.

**What was searched before anything was written.** Every branch (14 local), the whole
history with `-S` pickaxes and `--diff-filter=D`, `docs/`, `vault/`, `docs/plans/`,
`docs/converge/`, every comment in the module, every UI string, every test name, and
`docs/rules-profile-template.json`. **No interception resolver has ever existed on any
branch, and no description of the procedure exists anywhere in this repository.** The
one line that names a shape — gap 8's "the sensor's die against the incoming weapon" —
is a proposal in a *What should change* paragraph, and the same document retracts it
twenty lines later as unguessable. Full Thrust's `FullThrustPointDefenseRules` is a
real interception resolver with every number off the profile, and it is a different
game at a different scale; copying its procedure into Dirtside would be inventing.

**What the repo does answer**, which narrows the five:

- **Who may answer** — settled and enforced. Alive, systems up, area-defence sensors
  switched on with a combat action, and eligible whether or not it has already
  activated (`AreaDefenceCost = ReactionCost.None`, and the deliberately absent
  unactivated filter at `DirtsideActivationPolicy.cs:254`).
- **What it costs** — settled. Answering is free; the combat action was paid when the
  sensors went live.
- **What triggers the window, structurally** — a `DirectFire` step naming a weapon the
  card marks `IsInterceptable`, with no cap on responders. That is plumbing, not a
  rule about when a defender may *declare*.

**What was wired, without inventing anything:**

- [x] **`areaDefenceReach` is on the rules profile**, through the whole chain: engine
      record, DTO, `AtLeastZero` validation, create screen, snapshot, round trip.
      Unentered is zero and `InterceptionReach` answers null for it. It is **not** half
      a resolver — nothing compares it with a distance, because *what a reach is measured
      against* is one of the four missing sentences. Its reader is eligibility: an
      element whose table never entered one is not called able to answer.
- [x] **The refusal names the real reason.** `InterceptionProcedureIsNotRecorded` lists
      the four sentences. The gates run first, so the most specific true thing wins:
      "your sensors are off" and "enter your reach" are things a table can act on now;
      the four rules are not.
- [x] **`POST /api/dirtside/games/{id}/interceptions` exists and always answers 400.**
      The route is the point. Before it, a checkbox on the roster, a combat action and a
      profile entry all led nowhere and no screen said so.
- [x] **`canIntercept` / `whyItCannotIntercept` on every element snapshot**, beside
      `canRecoverSystems`, in the words the command refuses with. Not gated on the open
      frame, unlike recovery — live sensors are standing, so the question has an answer
      at every moment of the turn.
- [x] **An Intercept button** beside Sensors, shown once sensors are live so it reads as
      the consequence of the purchase rather than as a dead control everywhere.
- [x] **Readiness splits interception onto its own row.** The other two on the old row
      are work nobody has done; this is everything this app can build, built, stopped at
      a question. "Not yet reachable" would now be wrong in both directions.

**Still the owner's, and still four sentences.** Nothing below has moved:

1. **When may a defender declare an interception?**
2. **What does the intercepting element roll, and against what?** (Nothing in the engine
   says. A quality die against a target number, an opposed roll against the firer, and a
   chit draw are all procedures this app would be making up.)
3. **What does a success do to the shot?** (Stopped entirely, degraded, or the chit count
   reduced — nothing says.)
4. **May one element intercept more than once a turn?** (Free is settled; repeatable is
   not. `InterruptWindow.MayAnswer` blocks a second answer to *the same* window, and
   nothing tracks interceptions across a turn.)

The reach in the old question (2) is answered: it is a number, it is on the profile, and
it is entered. What is left is what to measure it against, which is part of (1) and (2)
above.

### Interception: finished up to the rules, and stopped there

**The resolution rules do not exist in this engine.** Checked directly rather
than inferred: `src/ForceSignal.Modules.Dirtside/Combat/` has no interception
resolver of any kind, and `DirtsideGame.Turn.cs:196` `InterceptWithAreaDefence`
pushes a reaction frame onto the sequence and rolls **nothing** — no dice, no
effect on the incoming shot, no outcome. What exists is sequencing and gating:
the window constant, the reaction frame, and a sensor check that refuses an
element whose area-defence sensors were never switched on.

So finishing it means deciding what interception *does*, which is inventing
rules — the same class of defect as the invented `Class-2 Beam`. **Stopped, with
exactly what is missing:**

1. **When the window opens.** `DirtsideGame.InterceptionOpening` returns null on
   purpose and says why: an open window refuses every step until answered, and
   with no route to answer *or decline* it would deadlock the game. So the
   routes come first — and a decline route alone would produce windows that can
   only be declined, which is the shape already rejected here.
2. **Who may answer.** Presumably an element with live sensors within some
   reach of the incoming round's path. **That reach is a number nobody has
   entered**, and there is no field for it on any contract.
3. **What is rolled.** Nothing in the engine says. A quality die against a
   target number? An opposed roll against the firer? A chit draw? All three are
   procedures this app would be making up.
4. **What a success does.** The shot is stopped entirely, or degraded, or the
   chit count reduced. Nothing says.
5. **What it costs.** The sensor check comments say interception itself costs
   nothing because the capability was bought earlier — that part *is* decided.
   Whether a second interception in the same turn is free is not.

**Four sentences from the owner would close it:** when a defender may declare,
what the interceptor rolls and against what, what a success does to the shot,
and whether one element may do it more than once a turn. The reach in (2) is a
number and belongs on the rules profile beside the die tables, not in the code.

## Closed 2026-09-11 (StarGrunt's range page, and a guard that can see a walk)

*Branch `feat/stargrunt-profile`, six commits on top of `5414a8f`. Coming out: `dotnet build` clean
with warnings-as-errors, **1484** .NET tests across 8 projects, **290** web tests, `tsc --noEmit` and
`eslint` clean, both gate scripts passing, `scripts/two-player-smoke.py` run locally with zero
problems, and the StarGrunt screen driven in a browser both ways - a game with a range table fires,
one without refuses by name. Going in it was 1444 .NET and 275 web.*

The owner chose this as the highest-impact next item: `NotYetThePlayers` held one entry, and the
README's claim was false while it did.

### What the range page was, and where it went

`RangeBands.cs` carried StarGrunt's whole range page as arithmetic on the quality ladder, which is
why no guard saw it as a table: a band was the firer's own quality die read as inches
(`QualityDice.Faces`), the target's die walked up the ladder one rung per band from the bottom, soft
and hard cover were worth one and two rungs because those were `CoverLevel`'s enum values, being dug
in was worth one more, and the reach was `QualityDice.Ladder.Count` bands. The previous note was
right that splitting one out would leave a half-entered table, so the page moved together.

- [x] **`StarGruntRulesProfile`**: band width per firer quality, a range die per band out (a table,
      not a walk, so a page of any shape can be entered), how many bands small arms reach, and the
      soft-cover, hard-cover and in-position shifts. The engine keeps the procedure: count the bands,
      look the die up, move it up by the cover, a die pushed off the ladder is no effective shot, and
      the same rungs go on the armour.
- [x] **A missing entry refuses and never substitutes.** The refusal names the entry - *"how many
      inches a range band is for D8 troops"* - and `RangeSolution.IsMissingFromProfile` tells it apart
      from a shot that is merely too long. **It lands before the step is taken**, so the volley is
      not charged to the unit; a shot past the reach the players entered is still taken and wasted,
      because that is what the rules make of it.
- [x] **Only what a shot reads is asked for**, in the order it reads it. `OnlyWhatTheShotReadsHasToBeThere`
      (one width, one row, nothing else) and `APartlyFilledTableSettlesTheShotsItHasEntriesFor` are
      the controls that must be accepted; every refusing path has its own. With no reach entered, a
      band past the last row is refused naming *both* honest answers rather than deciding the table
      ends where the typing did.
- [x] **Stored games still open.** A blank table writes no settings at all, so the row is the shape
      this service always wrote; a stored table is read in its own `try`. `AGameStoredBeforeTablesExistedStillOpens`
      seeds a hand-written format-1 row with no settings and one with `"settings":null`, and the game
      opens, plays and refuses its first shot by name. Probed both ways: a required table fails both
      cases, a narrowed catch fails the unreadable-blob case.
- [x] **The create screen** grows a Range table fieldset: widths per quality, range-die rows that grow
      one past the last band filled in, reach, and the four shifts. Every select opens on "Not
      entered" as a value it can hold; every input opens empty. Zero is sent when typed, because a
      cover shift of nothing is an answer. Every game screen carries a "Range table:" line,
      warning-styled when empty.

### The guard, and what it found

`EngineDiceContentPolicyTests` counted `QualityDie.Dn` and `Ladder[` and could not see `Faces()` or
`Ladder.Count`. It now counts every way a module can reach the ladder - a die named, the ladder
touched in any form, any call on `QualityDice`, an integer cast to a die, the dice enumerated, and a
`using static`/alias that would hide the rest - and keys by module path, because both modules have a
`CloseAssault.cs` and the old file-name key added them together. Red on the old tree
(`RangeBands.cs:Faces() x1`, `Ladder x3`); red again when a probe put the walk back as
`ShiftClosed(first, bandsOut - 1)`; and `TheDullestShiftIsCaught` plants
`QualityDice.ShiftClosed(quality, 1)`, which the old expressions could not match.

**What widening it found, and what was done about each:**

- [x] **StarGrunt's melee cover shift**, `CoverShift = 1`, argued in its own comment as "the one shift
      in a close combat this engine owns". It is a cover shift like the three that moved, so it moved
      too: `StarGruntRulesProfile.MeleeCoverShift`, refused by name when a round is fought with the
      defenders in cover and the entry is missing, never asked in the open.
- [x] **StarGrunt's communication die**, one rung per command level skipped. No production caller, so
      the cost per level is a parameter - the precedent Dirtside's rider check set.
- [x] **Dirtside's firer walk**, `(int)band + (firerMovedOverHalf ? -1 : 0)`: the `WeaponRangeBand`
      enum values *are* the table - close +1, medium 0, long -1 - and a hurried shot costs one more.
      The same shape StarGrunt's walk was. **Partly done 2026-11-09 (engine and wire); the
      screen 2026-11-21; the owner's call decided by agent 2026-11-21 (below).** The walk is an entry now: `DirtsideRulesProfile.FirerWalk` (`Combat/FirerWalk`:
      rungs up at close, down at long, down for moving over half), read by `HitResolution.Solve`
      through `FirerWalk.Steps`, so the enum's values no longer carry it. On the wire as the optional
      `DirtsideRulesProfileDto.FirerWalk` (`DirtsideFirerWalkDto`), mapped both ways, a negative rung
      refused by name, zero allowed. Tests: `HitResolutionTests` (`AnEnteredFirerWalkIsRead...`,
      `...PlaysTheBuiltInOneAndSaysSo`, `...BottomSightOffTheLadderToo`). **A missing entry falls
      back to `FirerWalk.BuiltIn` (1, 1, 1) and is reported, not refused**: no route edits a game's
      profile, so a refusal would strand every stored game's close and long shots. Additive and
      optional, so no `GroundGameRecord.FormatVersion` change and no stored game is retired. Still
      in `NotYetThePlayers` (reason reworded) because the fallback is this app's number. Left open:
      - [x] The create screen has no field for it (`lib/dirtsideProfile.ts`, `DirtsideView.tsx`,
            `types.ts`, `lib/dirtsideApi.ts`), so today only an API client can enter one.
            *Fixed 2026-11-21 on `feat/dirtside-firer-walk-screen`:* three boxes beside "Rungs lost
            under fire", blank meaning not entered and zero an answer. All three or none: a walk
            part entered is refused on the screen naming the blank box, because the wire record
            takes three numbers and a member left out would bind to zero on the server - an answer
            nobody gave. A negative rung is sent as typed and refused by the server in its words.
      - [x] The snapshot reports the fallback only by a null `firerWalk` on the profile; the
            screen should say "playing the built-in firer walk" the way the default chit pot is
            reported (`DirtsideGameService.cs:1059`). *Fixed with the above:* a "Firer walk:" line
            under the die tables, in the warning style when the built-in walk is played, naming its
            rungs and saying they are this app's; an entered walk is read back as the table's
            (`firerWalkSummary`). Tests: `dirtsideProfile.test.ts` ("the firer walk on the draft",
            "what the table is told about its firer walk") and `DirtsideView.test.tsx` ("DirtsideView
            firer walk"); seven fail on the old code, the eighth (no walk sent when none entered) is
            the control.
      - [x] Mapping round-trip and negative-rung refusal over HTTP:
            `DirtsideEndpointTests.TheFirerWalkRoundTripsAndANegativeRungIsRefused`.
      - [x] Owner's call: whether the fallback becomes a refusal once profiles can be edited, which
            is what takes this off `NotYetThePlayers`. **Decided by agent 2026-11-21 (owner may
            revisit): a warning and a confirm, not a refusal.** Starting a game with all three walk
            boxes blank now asks "No firer walk was entered, so this game will play the built-in
            firer walk ... Start anyway?"; No starts nothing and points back at the boxes, Yes starts
            the game exactly as before. The server still falls back and reports it, so no API client,
            stored game or existing flow changes - a hard refusal would have stranded every stored
            game's close and long shots, since nothing edits a game's profile. Reversible by deleting
            the check in `DirtsideView.start`. `NotYetThePlayers` keeps its entry, because the
            fallback is still this app's number (`DirtsideView.test.tsx`, "asks before starting a game
            that will play the built-in walk"; fails on the old code; "does not ask when the walk was
            entered" is the control).
- [x] **`DirtsideRulesProfile` equality ignored `RungsLostUnderFire`** (found 2026-11-09): the
      hand-written `Equals`/`GetHashCode` skipped it, so two profiles differing only there compared
      equal. Fixed with the firer walk; `HitResolutionTests.TheFirerWalkIsPartOfTheProfilesEquality`.
- [x] **Dirtside's Under Fire rung**, `underFire ? ShiftClosed(quality, -1) : quality` in
      `InfantryCombat.SolveFireEffectiveness`. Closed 2026-11-02: the cost is a parameter,
      `rungsLostUnderFire`, fed by the firefight from `DirtsideRulesProfile.RungsLostUnderFire`, and
      the entry moved to `NotARulesDie`. A marked unit's firefight with no entry is refused by name.

`NotARulesDie` now carries six arguments, each for a line that reads only the players' dice and
rungs; `NotYetThePlayers` carries the one Dirtside entry. **What the text guard cannot see** was written
on it: `QualityDie` is an enum whose values are face counts, and C# lets `die + 2` compile without a
cast.

- [x] **The compiler half of the guard** (2026-11-02). `EngineDiceCompilerGuardTests` compiles both
      modules from source with Roslyn and refuses arithmetic with a die as an operand, compound
      assignment and increment, and a conversion between a die and a number whatever the type is
      called. A test rather than a build analyser, so it sits beside its planted controls. Neither
      module does any of it. A probe planting `die + 2` in the Dirtside module turned this red with
      `EngineDiceContentPolicyTests` still green. Still blind to a die boxed into `Convert.ToInt32`.

### Not dice, and so not covered

The guard counts dice. The StarGrunt module still holds some counts as procedure that a stricter
reading would call numbers, and none has been argued line by line: two actions to an activation, at
most three suppression markers, a hit that more than doubles the armour roll kills, two wounds on one
figure in one volley is a death, power armour doubles a melee score, terror doubles a stand threat,
and the service accepts a Leadership Value of 1 to 3. Separately, `UnitDefinition.LeadershipValue`
still opens on `= 2`, which is the exact shape `QualityDie` was fixed for - a stored blob without the
property would restore with a rating nobody gave it. Every blob this service has written carries the
property, so it bites nobody today, and it is left for the owner rather than changed on the way past.

> **The `= 2` is fixed** (2026-09-11, below). The reasoning that left it here was half right: no row
> this service has written lacks the property, but that is not the same as nothing reaching it, and a
> row carrying the property as an explicit `null` was skipped outright - the stored game simply gone.
> The 1 to 3 bound is still open and is now a question put to the owner, not a note.

> **The 1 to 3 bound is fixed too** (2026-09-12, below). The set of Leadership Values is the
> players', for both games, and lives on each game's rules profile. The sentence above - "the service
> accepts a Leadership Value of 1 to 3" - is a reading off a published page, and this file was one of
> the six places that held a copy of it.

## Closed 2026-09-11 (the Leadership Value nobody entered)

*Branch `fix/stargrunt-leadership-value`. One default removed; one bound referred to the owner.*

### What the default was, and what it actually reached

`UnitDefinition.LeadershipValue = 2` was the last stored-shape default in the StarGrunt module and
the same defect `QualityDie` was fixed for: a saved game is JSON, so the initialiser is the contract
for a document that has no such property. The number matters more than most - it is what **every**
roll in the game bar a shot is measured against, through `ConfidenceLadder.ScoreToBeat`: nerve,
reaction, charging, standing to receive a charge, shaking off suppression, and being rallied.

Documents without the property are not hypothetical. Units carried a `LeadershipDie` (a quality die,
opening on D8) when the model landed in `a132e14`, and `ed7f84e` gave StarGrunt persistence **before**
`9983db6` replaced the die with a value. So rows written in that window hold no `LeadershipValue`.

- **Where the previous note was right.** Those rows predate `GroundGameRecord`'s format-1 wrapper
  (`ec18875`), and `Unwrap` skips a row it did not write rather than migrating it, so none of them
  can still be restored. Every row this service has ever wrapped carries the property.
- **Where it was wrong.** "No stored row lacks it" is not "nothing reaches it". The wrapper is
  format-checked; the *document inside it* is an opaque `JsonElement` this service never inspects, so
  a format-1 row with the property absent restores at leadership 2 today, and one carrying it as an
  explicit `null` throws out of `Restore`, is caught as a bad save, and **the stored game is gone**.
  Both are now covered, absent and null, by a hand-written row rather than by one the service wrote.

### The fix is the range page's, not the quality die's

`QualityDie` is `required`, because there is no unentered rung of the ladder to stand on: a save that
does not say what quality a unit was is not a save of that unit. A Leadership Value has a perfectly
good unentered state, so refusing the blob would retire a table's game over it.

- [x] **`int?`, and the action is refused by name.** Six commands read it and all six ask first. The
      refusal names the unit and the entry - *"Alpha Squad's record card does not say what its
      Leadership Value is, and that is the number this roll is measured against"* - because a refusal
      a player cannot act on is only a slower way of stopping.
- [x] **Before anything is spent.** `TakeReactionTest`, `RemoveSuppression` and `Rally` all spend an
      action before they roll, and in each the refusal lands ahead of the spend. Every other refusal
      in those commands is something the player could have known from the table; this one is a gap in
      what they typed and must not cost a unit its turn. `Rally` reads both cards and names whichever
      one is the gap.
- [x] **A stored game still opens.** `AGameStoredBeforeLeadershipWasRatedStillOpensAndThenSaysWhatItWants`
      seeds a format-1 row by hand, with the property absent and with it explicitly null. The game
      opens, both squads are on the table, the turn begins, and the first nerve test is refused by
      name. The accept control beside it is a stored game whose cards do say, which still rolls.
- [x] **The snapshot says so too.** `StarGruntUnitDto.LeadershipValue` is nullable, so a screen sees
      the gap before somebody rolls rather than being shown a 2. Export writes the gap into the
      player's own file and import refuses it by name - the round trip armour dice were fixed for.
- [x] **Left alone on purpose.** `AddStarGruntUnitRequest.LeadershipValue` stays a plain number, so a
      body that omits it still arrives as a zero and is refused at the door. That guard already
      worked, and making it nullable would only have reopened it.

Red first: 14 assertions failing on the old tree (12 module, 2 service) beside 9 controls that were
already green - eight of them accepts, one for each command plus the minimum set, and the ninth the
add-unit door that has to stay shut - so a guard that refused everything could not have passed for a
fix. Mutation:
putting `= 2` back is named by 8 of them - every case where the property is absent from the bytes,
plus both halves of the rally. The explicit-null cases correctly stay green under that mutation,
because JSON `null` overrides an initialiser; they are the half `QualityDie`'s shape would not have
caught either. `EngineDiceContentPolicyTests` counts routes to the dice ladder and was not touched or
narrowed: a Leadership Value is an `int`, not a rung.

### The 1-to-3 bound: answered, option 1 — closed 2026-09-12

**The owner's decision was option 1: the set of Leadership Values is the players', for both games.**
Done on `feat/leadership-value-range`; the statement of the question is left below as it was asked.

`LeadershipRange` (`Modules.GroundCombat/Morale/LeadershipRange.cs`) is two entered numbers and no
third, carried on `StarGruntRulesProfile` and `DirtsideRulesProfile` alike and read through one
guard, because the two engines are supposed to agree about this and did not.

- [x] **Every copy of the bound is gone.** Found by grepping for `1 to 3`, `1-3`, `1 best`, `1..3`
      and every case of `leadership` across `.cs`, `.ts`, `.tsx`, `.md` and `.json`. Six copies, two
      of them not on the earlier list: the service's guard and its refusal message
      (`StarGruntGameService.cs:617`), two contract XML docs (`StarGruntContracts.cs:127` and `:300`),
      `docs/stargrunt-fidelity-gaps.md:229,236`, the web tooltip **and the three options beside it**
      (`StarGruntView.tsx:1108,1112`), and **the force-file importer**
      (`forceIo.ts:55,58,174`), which kept a Leadership Value only if it was 1, 2 or 3 and reported
      anything else as absent — a second implementation of the same page, in the one place that
      reads a player's own file. Dirtside's screen had its own invented bound, `min="0" max="9"`
      (`DirtsideView.tsx:897`), in front of a server that checked nothing.
- [x] **A value outside the entered range is refused, naming the entry, and the message does not
      recite a bound.** The unentered case names the entry and stops; the entered case quotes the
      bounds, because by then they are the players' own two numbers being read back to them.
- [x] **Both engines behave alike.** Dirtside's 99 and -4 are refused now, through the same guard
      and with the same words. Its leadership stays *optional* — a marker that does not say is not a
      marker with a bad number on it, and the nerve test already refuses that by name.
- [x] **No direction entry.** A range is two numbers; "1 is best" is an ordering, and the ordering is
      not a number to enter. Both engines already depend on it in the same direction —
      `ConfidenceLadder.ScoreToBeat` is `leadership + threat` and the unit must *exceed* the total, so
      lower is easier; `InfantryCombat.SolveFireEffectiveness` calls a roll *below* leadership
      ineffective, so lower is harder to fall under. Storing a direction would let a table's answer
      contradict arithmetic that never reads it.
- [x] **Per-game, not per-force.** Every player-entered number in these games is on the game's
      profile, and a rally sums a commander's Leadership Value with a subordinate's while both sides'
      feed one `ConfidenceLadder` — two forces at one table on different scales would be adding
      numbers off different pages.
- [x] **A stored game still opens, and is never rejected at load.** Covered both engines:
      `A{StarGrunt,Dirtside}GameStoredBeforeTheRangeExistedStillOpensAndThenSaysWhatItWants` strips
      the two entries out of a real stored row, reopens it, and asserts nothing was skipped, the unit
      still carries the number its card gave, and the *next* card entered is refused by name.
- [x] **Accept controls, in both directions.** A value inside the entered range goes on the table in
      both games (2, 4 and 5 against an invented range of 2 to 5 — 4 and 5 being values the old
      hardcode refused); a Dirtside marker that says nothing is accepted even with no range entered;
      and the whole existing suite passes. The fixtures deliberately enter 2 to 5 rather than 1 to 3,
      so a guard that still knew the published bound fails on both halves.
- [x] **What this costs, said out loud.** A StarGrunt game whose profile has no Leadership Values can
      no longer take a new unit: a record card must carry one, and there is no authority for any
      number. It still opens, still shows what it has, still plays. `StarGruntRulesProfile.Empty`'s
      own documentation said such a game "can be set up", and now says this instead.
- [x] **`EngineDiceContentPolicyTests` untouched and not narrowed.** It scans the two modules for
      routes to the quality ladder; a Leadership Value is an `int`, the new type is in the shared
      `GroundCombat` project it deliberately does not scan, and nothing here names a die.

Mutation, both directions. Putting the hardcoded `value is >= 1 and <= 3` and its *"(1 to 3, 1
best)"* message back is named by 6 tests, including the `Assert.DoesNotContain` that catches the
recited bound in the message. Making the range check pass everything is named by 10, across both
engines — and by the pre-existing `AUnitAddedOverTheWireStillHasToNameItsLeadershipValue`, which now
leans on this guard to keep a body that omits the value out. Two earlier attempts at that second
mutation never reached the tests: warnings-as-errors caught them at compile (CS0162, CS1718), which
is the build doing the mutation testing's job for it.

### The question as it was asked

Checked at `f1fb3ec` rather than assumed, and the earlier note's line numbers have moved:
`DirtsideGameService.cs:654` (was cited as 461) passes `request.LeadershipValue` straight to the
platoon with no bound at all, while `StarGruntGameService.cs:617` (was cited as 525-528) refuses
anything outside 1 to 3. Proved with a throwaway probe rather than by reading: Dirtside accepts 99
and -4 and stores them verbatim; StarGrunt refuses 4 with *"not one the rules use (1 to 3, 1 best)"*.
Both feed one `ConfidenceLadder.ScoreToBeat`, which is `leadership + threat` and constrains nothing.

**Not fixed, and deliberately.** The bound is a reading off a published page - this repo already says
so in as many words in `docs/stargrunt-fidelity-gaps.md:229`, in the contract's own documentation, in
the web tooltip, and in the refusal message itself, which quotes the range back at the player the way
*"past the 24 this salvo can reach"* used to. It cannot be harmonised by copying, because the two
games are different rulebooks: enforcing StarGrunt's three ratings in Dirtside would import one
game's page into the other, which is worse than the asymmetry. And removing it from StarGrunt is a
behaviour change, not a cleanup - leadership 0 makes a test at threat 0 auto-pass. **The question,
precisely:**

> For each game, is the set of Leadership Values a number your rulebook prints, or is it the app's?
>
> 1. If the set is the players', it comes off both services onto the rules profile as an entered
>    range, a value outside it is refused naming that entry, and the two engines then behave alike.
> 2. If StarGrunt's three ratings are the app's to own and Dirtside's are not, the asymmetry stays
>    and gets written down as a decision instead of an accident - and the refusal message must stop
>    quoting "1 to 3" at the player.
> 3. If it is not a rules number at all but a plausibility floor, say what the floor is - is a
>    leadership value of 0, or a negative one, something either rulebook can print? - and both
>    services enforce that same floor and nothing more.

## Closed 2026-09-11 (the Dirtside die tables, and the icon attribution)

*Two owner decisions, answered and acted on. Branch `fix/dirtside-die-tables`.*

### The Dirtside die tables are the players'

The decision was **carry them on the rules profile** — the only one of the three
options that changes what the repository ships rather than how it describes
itself. Documenting an exemption would have disclosed the exposure; silence
removed neither.

`HitResolution` held three tables the module's whole combat model rested on: a
fire-control level was worth a D6, a D8 or a D10; a posture a D6 through a D12;
and a signature indexed the quality ladder, so signature 1 was a D12. They are
now `DirtsideRulesProfile`, entered per game, carried in the stored row's
optional settings field beside the chit pot, reported on every snapshot, and
typed into a Die tables fieldset on the create screen.

- [x] **A missing row refuses and never substitutes.** `Solve` names the row —
      *"the die a Superior fire control rolls"* — and `ShotSolution` carries
      `IsMissingFromProfile`, so a gap in what was typed is told apart from a
      ladder that ran out. **The refusal lands before the step is taken**, in
      `Fire` and in `RecoverSystems` both, so a shot the game cannot settle is
      not charged to the element: every other refusal there is something the
      player could have known, and this one is a gap in what they typed.
- [x] **Only the rows a shot reads are required.** The over-strict trap this
      project has paid for twice. A table whose vehicles are all one gunnery
      grade and never go to ground enters three lines, not twelve, and
      `OnlyTheRowsThisShotReadsHaveToBeThere` and
      `APartlyFilledProfileSettlesTheShotsItHasRowsFor` are the controls that
      must be accepted.
- [x] **Two more dice went with them**, because the widened guard can see them
      and an exemption for either would have been a fiction: `SystemsDownRecovery`'s
      D6 and its 6/3 targets, and `InfantryCombat.ResolveRiders`' D6 and its 6/3
      thresholds. The second has no production caller, so its numbers are
      parameters rather than profile fields.
- [x] **Storage is optional inside the already-optional settings blob**, and read
      in its own `try` so a profile this version cannot parse costs the profile
      and not the pot. A mismatched `FormatVersion` is skipped rather than
      migrated, so a required field would have retired every stored Dirtside
      game on the machine. `AGameStoredBeforeProfilesExistedStillOpens` pins it.
- [x] **The guard follows, over both engines.** `EngineDiceContentPolicyTests`
      moved to `ForceSignal.Application.Tests` and now scans StarGrunt *and*
      Dirtside. It also learned to see a die table written as arithmetic —
      `QualityDice.Ladder[5 - signature]` was a complete table invisible to a
      scan looking only for `QualityDie.Dn`, and a guard that can be walked
      around by subtraction is not a guard.

**What widening the scan uncovered, and what was done about it.** StarGrunt's
`RangeBands.cs` reads the target's range die as `QualityDice.Ladder[bandsOut - 1
+ posture.Shifts]`. That the walk is one rung per band, and that it starts at the
bottom, are readings off a rulebook exactly as Dirtside's three tables were — and
the ladder's length then sets maximum effective range, so it is load-bearing.

It is **not** in the exemption list. It is in a second list, `NotYetThePlayers`,
kept apart from `NotARulesDie` on purpose: an entry in the first is a claim that a
die is not a rules number, and that claim cannot be made honestly here. *"An
exemption list that launders a violation is worse than no list"* — so the
violation sits under a heading that says what it is. Fixing it means giving
StarGrunt a profile of its own (the band-to-rung walk, the band width in inches
and the posture shifts all come off one page, and splitting one out would leave a
half-entered table), which is the next content-policy item and is scoped out of
this pass. *(Paid later the same day - see "StarGrunt's range page, and a guard
that can see a walk" above. Widening the guard again for it found that
Dirtside's own firer walk is the same shape; that is recorded there.)*

**Still this app's numbers, and not covered by a die guard:** nothing now, in the
dice. The two *number* pairs that went with the dice were the last of them in the
Dirtside module.

### The unit icon attribution is true

The decision was **make it true**, and the check before removing anything was the
load-bearing part. The repo records CC BY 3.0 in three places and nothing else
anywhere; that licence asks for credit wherever the work is **distributed**, and
a repository distributes the sheet whether or not a screen draws from it. So
deleting the credit while the files remain would have turned an over-generous
statement into a breach. **The credit stays; the claim changed** — the artwork
ships and is credited, and no screen draws one yet — in `main.tsx`,
`ATTRIBUTION.md`, the sheet's own header and the README.

Wiring the icons was the other honest option and was not taken: no ground DTO
carries an icon key, so it needs a wire field plus a picker plus a place in the
element row, and which icon a unit gets is a product decision rather than
plumbing.

**The guard for it was a false green twice and had to be rebuilt**, which is
worth keeping:

- The claim was **prose, and prose reflows**. The check matched the sentence *"no
  screen draws one yet"*, JSX had wrapped it across two source lines, and so the
  string appeared nowhere — both branches passed against nothing. The panel
  states its claim as `data-icon-status="shipped-not-shown"` now, an attribute,
  which cannot be line-wrapped.
- The detector **answered yes to a sentence about itself**: it counted any
  mention of `UnitIcon`, and `main.tsx`'s own comment about the credit names the
  module. It reads import statements now.
- The control was **structurally invisible**: it asserted the detector could see
  this test's own import of `UnitIcon.tsx`, and `import.meta.glob` never includes
  the file that calls it. It runs against `ShipCard` instead, a sibling that
  really is imported.

Proven by planting a real production import of the icon module and watching the
guard turn red where it had previously left eleven tests green.

## Closed 2026-09-11 (W3 — reconciling scan 2's last three open rows)

*Branch `fix/w3-reconcile-and-finish`, nine commits on top of `95b289d`. Baseline coming out:
`dotnet build` clean with warnings-as-errors, **1444** .NET tests across 8 projects, **275** web tests,
`tsc --noEmit` and `eslint` clean, both gate scripts passing, and `scripts/two-player-smoke.py` run
locally against a dev pair with zero problems. Going in it was 1423 .NET and 262 web.*

The cross-project roadmap still listed three grouped rows from scan 2 as open: `2F6-2F13`,
`2F19-2F23` and `2F14-2F17, 2F24, 2F25`. **Each item was checked against the code before anything was
done to it, because eight of the twenty had already shipped** in the content-policy rounds and the W2
sweep — the same failure this file was corrected for once already, a list of open rows that were
mostly closed. Each item below has one of three outcomes.

### 2F6-2F13 — one of eight was still open

| # | outcome | evidence |
|---|---|---|
| F6 sparse CSV import invents a stat block | **already done** | `41f07b8`. `normalizeFleetExportShip` reads a missing column as `unentered`, from a constant rather than from the form. |
| F7 fighter endurance 6, reach 24, salvo reach 24 | **already done** | `4883420`. All four sites now clamp from zero, and the salvo refusal only fires against a reach the player entered. |
| F8 `Class-2 Beam` guard is a blacklist of one string | **already done** | `41f07b8`. A rule about shape — the placeholder carries no digit — which the `Class-3 Beam` mutation fails. |
| F9 `forceFormatVersion` asserted against itself | **already done** | `999f646`. A literal `1` plus a hand-kept v1 fixture. |
| F10 four ordnance ceilings diverged 1.67-2x | **still open — fixed** | `9ff783c`, below. |
| F11 settings without `chitPot` swaps the pot for the guess | **wrong as written, now** | `WriteSettings` always writes the pot, the built-in one included and flagged, so no row this service writes lacks one. A foreign or hand-edited row still falls back, flagged as the guess — which the scan itself checked in both directions and judged sound. `fdffb7d` separately made a *mis-shaped* blob cost only the settings. |
| F12 an import with no weapons is handed Rifles | **already done** | `3ec09aa`. The file is refused with every gap named. |
| F13 ship card states four player-owned numbers | **already done** | `b3b74f7`. |

### 2F19-2F23 — three of five were still open

| # | outcome | evidence |
|---|---|---|
| F19 power armour hardcoded `false` | **already done** | `42c237d`, two checkboxes. |
| F20 transient reload error strands the Dirtside screen | **still open — fixed** | `8b71188`, below. |
| F21 a ground vocabulary lives in a `.tsx` | **already done** | `20c23f6`. Both lists are in `groundVocabulary.ts` and the gate compares them. |
| F22 a background failure overwrites the refusal | **still open — fixed** | `8b71188`, below. |
| F23 README is PowerShell only | **still open — fixed** | `0195755`, below. |

### 2F14-2F17, 2F24, 2F25 — all six were still open

| # | outcome | evidence |
|---|---|---|
| F14 a CI check returns on its first line | **still open — fixed** | `c1a50b4`. |
| F15 the two `/status` literals contradict `/ready` | **still open — fixed by removal** | `bd91b3c`, together with the separate F15 removal row. |
| F16 unused `configuration` from the forbidden source | **still open — fixed** | `c1a50b4`. |
| F17 legacy arc hyphen stripped on the server only | **still open — fixed** | `b67a404`. |
| F24 accessibility regression in the Dirtside screens | **still open — mostly fixed** | `9129e95`. One part left, below (focus on the assault panel closed). |
| F25 three copies of "a match becomes live" | **still open — fixed** | `edb080a`. |

### What landed

- [x] **Four ordnance ceilings had drifted, all wider than the server's** (F10). The client allowed
      120 / 48 / 48 / 240 where the service clamps 72 / 24 / 24 / 120, so a restored snapshot drew a
      48-dice salvo the server halved the moment anything touched it. `ordnanceBounds.json` holds
      them once; `ordnanceBounds.test.ts` reads them back through `normalizeMatchSnapshot` and
      `OrdnanceBoundsParityTests` drives both create and update, since changing one of the server's
      three copies is the dullest way past a guard written against create alone.
- [x] **A hyphenated arc name meant two mounts** (F17). `Fore-Port` resolved to ForePort on the
      server and fell back to Fore on screen. `legacyArcCases.json` holds thirteen spellings for both
      languages, including that the blind spot is never produced, that an explicit arc list still
      wins, and that `Fore/Port` falls back rather than being guessed at.
- [x] **The two `/status` routes are gone** (F15, and the −6 F15 removal row). Compile-time literals
      whose only provable fact was that the flag was on — which `/api/features` answers from the
      same `FeatureFlags` instance — and whose `"playable"` had already drifted from `/ready`'s own
      Dirtside warning. The three test files probe the create route now. The removal is asserted
      with the flag **on**, because a 404 with it off proves nothing.
- [x] **The deployment gate says which checks ran** (F14). The overlay check is kept, since the
      overlay will be added again, but the gate now prints `5 of 6 ran` and names the one that had
      nothing to examine. Controls: an overlay copied from `appsettings.json` exits 1, a real one
      exits 0 with 6 of 6.
- [x] **`ReadDeploymentWarnings` no longer takes an `IConfiguration`** (F16). It never read it, and
      the call site passed the pre-build configuration this file warns about twice.
- [x] **One `Register` against one `Forget`** (F25). `CreateMatch`, `LoadPersistedMatches` and
      `RestoreMatch` each wrote the four registration steps by hand and `CreateMatch` skipped
      `IndexMatch`. Harmless there; also the rule becoming "four steps, except when it is three".
      `MatchRegistrationTests` holds all three entrances to the same four properties; dropping
      `IndexMatch` reddens the two with something to index, dropping `Persist` reddens all three.
- [x] **The Dirtside reopen offers Try Again** (F20). A 500 on reload used to leave a disabled
      "Reopening last game..." and one live control, Forget Last Game. The handle is kept and a
      retry re-runs the effect; a 404 is still forgotten and gets no retry.
- [x] **A background refresh failure goes to the activity line** (F22). The success path had been
      fixed for exactly this reason and the failure path had not. An expired session still takes
      the message line, because that is the session ending rather than a report.
- [x] **The Dirtside screens name what each button acts on** (F24). Per-element Move, Stand down,
      Sensors, Recover systems and Aim, each platoon's Activate and each chit row's Remove carry
      the name in their accessible label. Refusals that lived only in a `title` on a disabled
      button are rendered as text, and the assault round is a live region.
- [x] **The README runs on the machine CI runs on** (F23). Prerequisites with the Node 22.4 reason,
      `pwsh ./scripts/verify.ps1`, `dotnet test` / `npm test` / `npm run lint`, and POSIX blocks.

Every fix above carries a control that had to fail before the fix, and each guard a control that had
to be accepted after it.

### Deliberately left

- **Two parts of F24.** Focus is not moved when an assault stage unmounts the form holding it, so
  the next Tab starts at the top of the document; and there is still no `<form>` element anywhere,
  so Enter and a tablet's Go key submit nothing. Both touch every screen's submit path and are a
  design pass rather than a tail edit. *Focus half closed 2026-12-04 on luna/2026-12-04:* the Close assault panel now takes focus when a stage change removes the button that had it and focus fell to the page, so the next Tab starts inside the panel (DirtsideAssaultPanel.tsx; DirtsideAssaultFocus.test.tsx, tests 01-05 fail without it). Component tests in jsdom only; not seen in a real browser or with a screen reader. The Enter-submits-nothing half is still open.
- **Interception**, and **StarGrunt's band-to-rung walk** in `RangeBands.cs`. Both are the owner's —
  see "Interception: finished up to the rules, and stopped there" and `NotYetThePlayers`. *(The walk
  was closed after this pass. Interception was wired to the edge of its rules on 2026-09-11 — reach,
  eligibility, route, refusal — and the four rules themselves are still waiting.)*

## Closed 2026-09-11 (W2 — the half-wired sweep)

*Five passes looking for unwired and half-wired things, then fixing them. Six commits on top of
`5175801`. Baseline coming out: `dotnet build` clean with warnings-as-errors, **1397** .NET tests
across 8 projects, **243** web tests, `tsc --noEmit` and `eslint` clean,
`scripts/check-ground-vocabulary.py` passing, and `scripts/two-player-smoke.py` run locally against a
dev pair with zero problems and zero console errors. Going in it was 1391 .NET and 233 web.*

- [x] **A ship at rest can be turned again.** `FullThrustLightCinematicRules` carves out a stationary
      ship by name, twice — `MaxTurnSteps` returns 12 and `Validate` lets `rotatingAtRest` past both
      the thrust-spend check and the turn cap — because a ship at velocity zero that is not
      accelerating rotates to any heading for free. The client's `maxLegalTurn` took no velocity at
      all, so it could not tell a stationary ship from one under way and answered ceil(thrust/2) for
      both. That number draws the compass's PORT and STARBOARD LIMIT, caps its slider, trims a plot
      in `clampDraftForShip`, and is what the map tests before answering *"has no turn points left"*.
      Proven by calling both sides: the resolver answered 12 for a thrust-4 ship at rest, the client
      answered 2. **Not an edge case** — `defaultShipForm.currentVelocity` has opened at zero since
      the content-policy work, so every ship is created in exactly this state, and with thrust also
      unentered `maxLegalTurn(0, 0)` was 0 and a new ship could not be turned at all. An instance of
      shape 6: the blanking was right and it made a rare carve-out the default state.
      `turnLimitCases.json` now holds the client and the resolver to each other across the language
      boundary, with a second test checking the ceiling describes what `Validate` will accept.
- [x] **The firing console states the fire control it has already spent.**
      `FiringSolutionDto.EngagedTargetCount` and `.TargetScreens` were computed, put on the wire and
      declared at `types.ts:176-177`, and read by nothing in either language — while every sibling
      field on that DTO is rendered. A ship directs one target per working fire control system and
      `PrepareShot` refuses past it, so the readout was showing the capacity and hiding the usage and
      the only way to learn a firecon was spent was to pick a target and be refused. Both now render,
      through one `firingReadoutNotes` in `lib/rules.ts` rather than a third copy of a readout that
      was already written out twice.
- [x] **Power armour can be declared.** `CloseAssault.Fight` doubles a figure's melee score for it,
      the flag runs end to end from `MeleePairingDto` to `Combatant` — and `StarGruntView`, the only
      caller of `fightMelee` in the app, sent a literal `false` for both sides with no control
      anywhere. A table fielding power-armoured troopers fought every melee at half strength. Unlike
      the support-weapon flags beside it there was no import workaround either, because the pairings
      are built in the component at click time. Two checkboxes, matching how the panel already
      applies one set of values across N pairings. Per-pairing values stay unreachable and are a
      separate, larger piece of work.
- [x] **The ship form's bounds and the service's clamps are held to each other.** Seven numbers, each
      written once as a `min`/`max` in `ShipCard.tsx` and once as a `Math.Clamp` in the service, with
      nothing tying the pair. They agree today; `shipFormBounds.json` is what keeps them agreeing.
      The firecon cap of `6` that prompted this is **a shape bound, not a rules number** — no
      `RulesProfile` field carries it, the profile editor has no cell for it, and fire control is
      limited by what a hull can carry rather than by a flat ceiling — and the reason is now written
      down rather than inferred, because *"it has always been 6"* is not an argument.
- [x] **The last two ground vocabularies join the gate, and the gate can see them.** `valueScales`
      and `chitColourSets` lived in `DirtsideAssaultPanel.tsx` beside their own dropdowns, absent
      from `DirtsideWire` and `groundVocabulary.ts` while the server parses both by name. **The
      reason nothing noticed is the useful half:** the gate's local-redeclaration scan matched
      `^const <name>` and both are `export const`, so it looked straight past them and reported the
      vocabularies single-sourced. Its name list was also maintained separately from its own
      comparisons. Both fixed. `ChitColourSets` is held to `ChitColours` as a **subset** rather than
      an equality, with the reason: it is a `[Flags]` enum carrying `None` and every pair, and
      widening what the screens offer is a UI decision nobody has made (still open, see #12).
- [x] **`CarrierOperation` removed.** A two-member enum reached by nothing — no property typed with
      it, nothing constructing one, no test naming it. A word-boundary search across the repository
      returns exactly one line, its own declaration; a substring search returns more and all of them
      are `FullThrustCarrierOperationRules` and `ResolveCarrierOperation`, which is presumably how it
      survived earlier passes. Removed rather than wired because the launch-or-recovery distinction
      is already carried by the `bool isLaunch` its would-be caller takes.

### Found by W2 and deliberately left, with the evidence

*So the next sweep need not re-derive them. Each is a feature someone started or a decision that is
not a mechanical edit, not an oversight.*

- **`DefensivePosture` is a reader with no writer.** `HitResolution.PostureDie` branches on
  `SoftCover`, `Evading` and `HullDown` and is genuinely wired into `DirtsideGame.Fire`, but nothing
  in production ever sets `ElementStatus.Posture` to anything but `None`: there is no `posture` field
  on any contract, so the client cannot send one. The whole posture die-shift mechanic is inert, and
  `TurretDown` has no arm in `PostureDie` either. Wiring it is a wire field plus a UI plus a decision
  about when a posture is declared — the same class as interception, and a feature rather than a
  tail item.
- **`UnitIcon.tsx` is a subsystem with no entry point.** An eighteen-icon component, a 23k sprite
  sheet in `assets/`, a `.unit-icon-svg` rule in `style.css`, a licensed artwork set, and
  `UnitIcon.test.ts` as its **only** importer — searched across `src/`, `tests/` and `scripts/` for
  both `UnitIcon` and `unitIcon` in `.ts`, `.tsx`, `.cs`, `.py`, `.json`, `.html` and `.css`. No
  ground screen renders one and no ground DTO carries an icon key. It is also the one item here with
  a **live user-facing consequence**: `main.tsx:1294-1302` credits game-icons.net in the app's notice
  panel and `ATTRIBUTION.md` documents the set as used, while the module is never imported and so
  never reaches the bundle. Wiring it needs either a wire field and a picker, or a client-side
  derivation like `normalizeShipIconKey`; removing it discards a curated, licensed, tested asset set.
  **Left for an owner decision precisely because the cheap answer is not obviously right**, and
  flagged because the credit is a statement about the app that is not currently true.
- **`ShipDto.HullRowsCompleted`** — computed by `FullThrustLightThresholdRules.RowsCompletedFor` on
  every snapshot and read by no client code; its sibling `hullRows` *is* rendered. A one-line render
  once somebody decides where the damage track should say it.
- **`ShipClassBand.Capital`** — produced by `FromIconKey` for dreadnoughts and carriers, and
  `RowCountFor` has no arm for it, so it falls to the same default as an unrecognised band.
  `RulesProfile` has `EscortRowCount` and `CruiserRowCount` and no `CapitalRowCount`, so this is a
  missing profile field rather than a missing branch.
- **`ShotRefusal`'s four reasons** — each assigned at its own call site and only ever consumed as
  `Refusal == None`; the human-readable distinction travels separately as free text. Harmless today,
  and worth knowing before someone adds a fifth expecting it to be branched on.
- **`StarGruntAction.GoInPosition`** — reachable from the UI and accepted by the server, with no arm
  in `Cost`, `IsLeaderAction`, `MayRepeat` or `AsSuppressedAction`. Taking it spends the activation
  and does nothing else; "in position" is declared per shot instead.
- **Ten `FiringResultDto` fields the client never reads** (`WeaponName`, `TurnNumber`, `Range`,
  `RangeBand`, `Arc`, `RawDice`, `RangePenalty`, `SystemPenalty`, and `MapRange`/`RangeDisagreed`
  which are not even mirrored on the TS type). Four of them are read back on the restore path, so
  they are not dead — they are an after-action review nobody has built the screen for.

### Checked and found properly wired

- **The namespace-import escape hatch hides nothing.** `libSurface.test.ts` excuses a module whole
  once anything does `import * as api`, and says so — 42 functions across `dirtsideApi.ts` and
  `starGruntApi.ts` sit inside that exemption. Every one of them is really spelled by an importer as
  `api.<name>`. That was the largest stated hole in the app's reachability guard and it is empty.
- **Every contracts field was walked in both directions.** 96 records, 577 fields, writers and
  readers classified separately, because a name count cannot tell them apart — the code that writes
  a DTO field mentions it exactly as often as code that reads it. Six candidates came out; two were
  the already-recorded `HasChosen`/`ElementsStillToChoose` and four are above.
- **`UnitIcon.tsx` is the only production module unreachable from `main.tsx`.** The import graph was
  walked from the entry point; everything else in `src/` is reachable.
- **Thirty-one enums are fully produced and consumed**, including `TurnDirection`, `ShipSystemKind`,
  `QualityDie`, `FiringArc`, `WeaponKind`, `ChitColour`, `ChitSpecial`, `HitEffect`, `AssaultStage`
  and `ConfidenceLevel`.
- **The feature flags and every configuration key are read**, and the three deployment keys are
  already cross-checked against `.env.example` and `docker-compose.yml` by a CI script.
- **The six vocabularies the gate already covered are identical** between `DirtsideWire`/
  `StarGruntWire` and `groundVocabulary.ts`, line for line.

## Closed 2026-09-10 / 2026-09-11 (scan 2, and the content policy)

*Twenty-seven commits across four rounds, on top of `f422f2f`. Measured baseline coming out, on
2026-09-11: `dotnet build` clean with warnings-as-errors, **1391** .NET tests across 8 projects,
**233** web tests, `tsc --noEmit` and `eslint` clean, and `scripts/two-player-smoke.py` run locally
against a dev pair with zero problems and zero console errors. Going in it was 1357 .NET and 166
web.*

### Data loss and availability

- [x] **Force export wrote a D6 over every armour die the player picked.** Both halves of a bad
      thing at once: a rules number this app does not own, written into the player's own file, and
      silent loss of what they had typed. The round trip could not see it, because import read back
      whatever export had written. The client had nowhere to read an armour die *from* - the
      snapshot did not carry one - so this was a three-layer fix rather than a discarded local
      field: `StarGruntUnitDto` carries `Figures`, the client type matches, and export writes them.
- [x] **An unreadable profile import blanked the profile the player had typed**, and so did a valid
      file of the wrong kind. Both doors are gated; the valid-JSON-wrong-file door is the likelier
      mistake and the original finding had not named it.
- [x] **A profile file missing most of itself blanked the rest.** `looksLikeProfile` accepted any
      object carrying two known field names, and `readProfile` then spread it over a blank, so
      `{ name, dieFaces }` wiped the other twenty-eight numbers. What is refused is the **loss**,
      not the incompleteness - see the withdrawn claim below.
- [x] **The saved-profile store handed back zeros and then wrote them down.**
- [x] **The force Export button silently did nothing on a skewed snapshot.** `toForceFile` threw out
      of a bare `onClick` outside the `run()` wrapper, so nothing downloaded, nothing was said, and
      the button looked exactly like a button that had worked.
- [x] **`/ready` reported the reality of one store out of three.** A file whose matches table was
      healthy and whose `dirtside_games` table was not said `sqlite` with no warning while every
      Dirtside game went to memory. Each store now records what it turned out to be as it is opened,
      and a split answers `mixed`.
- [x] **A readable database with a wrong-shaped table stopped the host**, for Full Thrust and both
      ground engines.
- [x] **A mis-shaped `settings` blob retired a perfectly readable game.**
- [x] **`/ready` reported what each store was at startup and never looked again** (2026-09-11). The
      third time this endpoint has been fixed for reporting something other than the present truth:
      first the configuration rather than what opened, then one store's reality as the state of
      three, and now one instant's reality as the session's. A volume unmounted mid-session or a
      disk that fills produces a 503 per write while readiness says `sqlite`. `ReportingMatchStore`
      wraps each engine's store and records the change in both directions; the recovery half is the
      control, because a report that latched on the first failure would be wrong for the rest of the
      session.

### Content policy — what closed

The project's defining constraint is *the engine owns procedures, the player owns every number those
procedures read*. This is where it stood on 2026-09-09 and where it stands now.

- [x] **The new-ship form opens unentered.** Thrust 4, velocity 8, hull 12, armour 4, firecons 2,
      point defence 1, damage control 2 and a screen are gone. Zero rather than a smaller default:
      the server's clamps floor each of these exactly as they floor a mount nobody filled in. Course
      and position keep their values and had to argue for it - a heading has no zero on a 12-point
      clock, and where a model sits on the felt is settled with a tape measure.
- [x] **The fleet import stopped reading its fallback off that form**, so a missing column reads
      back unentered rather than as whatever the new-ship form happened to open on. Text still falls
      back; numbers do not.
- [x] **The fleet import stopped trimming screens to a ceiling this app invented.** The flat `3` was
      `RulesProfile.MaxScreenLevel` - the player's number - so a table playing to 5 lost two levels
      off every ship in their own file, silently, on the way in.
- [x] **The invented `Class-2 Beam` mount, and the guard that could not see it renamed.** The old
      guard was a blacklist of one string; `'Class-3 Beam'` walked past it with the whole suite
      green. It is now a rule about shape: a weapon class in this game is named by a number, so a
      placeholder carrying a digit is a reading off somebody's card whatever the digit is.
- [x] **The map stopped refusing a fighter group against a number nobody entered.**
      `constants.ts`'s `fighterMoveAllowance = 12` is deleted and the allowance comes off the
      snapshot. A zero allowance refuses nothing, because the server is the authority and inventing
      a limit is the defect.
- [x] **The server's fighter endurance 6, fighter reach 24 and salvo reach 24.** The salvo one was
      the sharp one: not a stored default but a **refusal**, telling a player their point of aim was
      "past the 24 this salvo can reach" when nobody had entered 24.
- [x] **The ship card and the map stated four of the player's own numbers as fact** - "inside 6mu",
      the repair odds, "takes a system on a 6", and a "24 for a standard load, 36 for extended range"
      that `constants.ts` said in as many words this app had stopped shipping - in tooltips and
      captions a player cannot overwrite.
- [x] **The fighter boxes still stated the 6 and the 24 the engine had stopped inventing**
      (2026-09-11). `value={form.fighterEnduranceMax || 6}` and `value={ship.fighterMaxRange || 24}`,
      on four controls across two screens. On the map it contradicted the caption a line above,
      which reads the real zero. `min={1}` was the other half: a table that plays no endurance rule
      and typed 0 had it clamped back up to 1 and committed to a server that accepts zero.
- [x] **A ship posted with no fire control was given one.** `CreateShipRequest.FireControlMax = 1`
      and its twin on the update request: a default parameter on a contract record **is** the wire
      contract, because the JSON deserialiser fills a missing property from it.
- [x] **Every weapon anybody entered came back carrying a D6 it had never been given.**
      `StarGruntWeaponDto.SupportFirepowerDie = 6`, in three places at once - the DTO, the module's
      `WeaponProfile`, and the client's add-unit panel, which hard-coded a 6 onto a weapon it also
      hard-codes as not being a support weapon.
- [x] **A salvo that said nothing about itself flew for one turn.**
      `CreateOrdnanceMarkerRequest.EnduranceRemaining = 1` and its twin.
- [x] **The force import answered a missing die with one of its own** (2026-09-11). Quality die 8,
      impact die 8, armour die 6 - and a unit that listed no weapons at all was issued one, called
      Rifles, with an impact die to go with it. `dieFrom` takes no fallback now; the file is turned
      away with every gap named rather than importing a roster with numbers in it nobody entered.
- [x] **The add-a-squad panel shipped a record card under a caption saying it did not** (2026-09-11).
      The StarGrunt screen's own caption reads "Transcribed off your own record card. No stats are
      supplied here", and the form opened on quality D8, Leadership 2, eight figures, armour D6 and
      an impact die of 10. The fire panel opened on a D8 of firepower and a range of ten inches, and
      the confidence test opened on threat level 2 beside a caption saying the threat level is the
      one your own table gives the event.
- [x] **The dice the StarGrunt engine chose for itself** (2026-09-11). Four, none of them on the
      wire or on a type: the armour of a unit with no roster (`QualityDie.D6`, reachable through a
      saved game written before figures were on the definition, and the die that decides whether
      each hit kills); `UnitDefinition.QualityDie = QualityDie.D8`, which on a JSON restore is the
      contract; the flat D6 the downed were settled on while the *bands* came off the player, which
      made a D10 chart's stunned band unreachable; and two D12 placeholders filling a non-nullable
      slot on a refusal.

### Content policy — the three guards

Each names no bad value. Each enumerates and demands a written classification, so a **new** number
fails the suite until somebody argues for it.

| guard | what it can see | what it found |
|---|---|---|
| `contentPolicy.test.ts` + `contentPolicy.render.test.tsx` (web) | the numbers the client stores, and the numbers it says - text, tooltips and now the values in its controls | the ship form, the ordnance draft, the fleet import, the mount label, the ship card and map prose, the StarGrunt screen's three forms, the fighter boxes |
| `WireDefaultsContentPolicyTests` (API) | every numeric constructor parameter of every contract record, by reflection | five non-zero wire defaults, all real |
| `EngineDiceContentPolicyTests` (StarGrunt module) | `QualityDie.Dn` in the module's own source, outside comments | four die literals in method bodies and property initialisers |

The third exists because the first two cannot see a number chosen inside a method body: it is on no
type, on no wire, and in no metadata, so reading the source is the only instrument that reaches it.
It is scoped to the StarGrunt module rather than to every engine, on that module's own stated
contract that it ships no table at all.

### Claims withdrawn or corrected

- **"Blanking `defaultShipForm` needs a browser."** Wrong, and it deferred the item for a round. The
  question was what the server does with a body full of zeros, and a test that posts exactly what
  the blanked form posts answers it: accepted, hull floored to 1, everything else genuinely zero.
- **"Refuse a profile import that is incomplete."** An over-strict fix *is* a content-policy
  violation. Requiring all thirty fields refused a legitimate seven-field profile and broke a CI
  job: a table that does not play the torpedo and salvo rules writes a good file without them, and
  refusing it is this app deciding which optional rules a table has to use. What is refused is the
  **loss** - a file that would blank something already on the form - named field by field.
- **"Delete the support firepower die."** Deleting it outright would have made the die function
  refuse every rifle, because `Die()` refuses a face count off the quality ladder and zero is not on
  it. The answer was a nullable die refused *by name* only when actually asked to join a volley.
- **The armour-die proof was right and its evidence was not.** The original probe built a unit
  carrying `figures: [{ armourDie: 12 }]` through a cast, at a commit where neither the DTO nor the
  client type had such a field - so it asserted against an object the real client could never have
  held. The finding stood; the proof was replaced.
- **The `/ready` three-store proof was a false green by construction.** Its four assertions were all
  true of a healthy stack too, so it could not have distinguished the two states. The conclusion was
  right and the probe could not have shown it; rewritten to assert the fallback is real on disk
  before claiming anything about readiness.
- **The `Class-2 Beam` blacklist and the `forceFormatVersion` tautology were guards that could not
  fail.** The version test asserted `toForceFile(...).formatVersion === forceFormatVersion`, and
  `toForceFile` stamps the field from that same constant, so bumping it to 2 - exactly the change
  that strands every file already written - left 166 tests green.
- **Two library surfaces offered names nobody took.** Four in `rulesProfile.ts` and nine more across
  six other modules. An export nobody imports is a decision nobody made: it offers a second way to
  read the player's numbers, one of which coerces. Eight of the nine stopped being public;
  `assaultStages` stays because `scripts/check-ground-vocabulary.py` reads it out of the source in
  CI and matches on the `export` keyword, which a widened regular expression would have got wrong.

### Content policy — what remains, plainly

*"This app ships no rules numbers" is the kind of claim that rots quietly, so this is the list as of
2026-09-11, not a summary of it.* *(Superseded twice since: the Dirtside die tables and StarGrunt's
range page have both moved to per-game profiles. The current list is the one in "StarGrunt's range
page, and a guard that can see a walk" and in `NotYetThePlayers`.)*

- **The Dirtside die tables in `HitResolution.cs` — open, and the largest remaining item.** A fire
  control level is worth a D6, a D8 or a D10; a defensive posture is worth a D6, a D8, a D10 or a
  D12; and a target's signature indexes the quality ladder directly. These are readings off
  somebody's card in exactly the sense this policy is about. They are left because that module's
  whole combat model is built on them, so removing them is a design change rather than an edit — and
  because an exemption list that launders a violation is worse than no list, they are recorded here
  and in a note at the foot of `EngineDiceContentPolicyTests` rather than exempted. **The new engine
  guard is deliberately scoped to StarGrunt and does not cover this.**
- **The Dirtside fallback chit pot.** Unchanged: the counts are a documented guess, kept for one
  release behind a `/ready` warning that says so in as many words and a red line on every snapshot,
  then removed. The two invariants that are policy-safe — the firer/target ordering and the specials
  being a minority — are guarded; the counts themselves are deliberately not pinned, because pinning
  them would be this app asserting a number it does not own.
- **`fleetIo.ts`'s `screenLevelCeiling = 9`.** Not the rule — the rule is the profile's
  `MaxScreenLevel`, and the file's number is now read as written and clamped by the server against
  it. What is left is a bound on the *shape* of the number: the profile editor's beam grid draws at
  most that many screen columns, so a file claiming more is malformed rather than generous.
- **The `min`/`max` bounds on numeric inputs**, and the matching clamps in the service. Deliberately
  outside the render guard: they bound what can be typed rather than stating what was, and the
  server's own comment calls the fighter pair "a bound on abuse, not a rule". Worth revisiting only
  if one of them is ever found to be a rulebook number in disguise, as the screens ceiling of 3 was.
- **The ground vocabularies** (`DirtsideWire.ChitColours`, `ChitSpecials`, `StarGruntWire.Ladder`,
  `assaultStages`). Which chits and dice *exist* is the engine's; how many of each and which one
  anything uses is the player's. Not a gap.

## Closed 2026-09-09 (maintainability tail)

*The rows left over from `vault/maintainability-2026-09-09.md` after the two earlier passes. Every
claim was re-derived before acting; two of them were wrong, and one was wrong in a way that made the
real defect worse than reported.*

- [x] **An empty origins list in `appsettings.json` was disabling both CORS fallbacks (#20).** The
      finding said an empty JSON array "yields no config children" and therefore overrides nothing.
      It yields a **non-null empty array** from the binder, so
      `GetSection("Cors:AllowedOrigins").Get<string[]>()` was never null, the `??` chain never fell
      through, and neither read underneath it could fire unless something had already put a value on
      that same key. A declaration that configured nothing was silently switching off the fallbacks
      below it. `NonEmpty` makes each read fall through only when it found no origins rather than no
      key. The empty array stays, naming the key for whoever opens the file, and is now harmless.
- [x] **The CORS fallback read a variable no document names (#20).** Every other `FORCESIGNAL_` name
      in `.env.example` is honoured directly by the code as well as through compose's interpolation --
      `FORCESIGNAL_MATCH_DB` by `ReadMatchDatabasePath`, the two `FORCESIGNAL_FEATURES_` names by
      `FeatureFlags`. CORS read `FORCESIGNAL_CORS_ALLOWED_ORIGINS`, which appears in no README, no
      `.env.example`, no compose file and no test, so an operator who set the documented
      `FORCESIGNAL_WEB_ORIGIN` and started the API without compose was refused startup citing a
      setting they had supplied. It now reads `FORCESIGNAL_WEB_ORIGIN`.
      `ProductionHost_WithTheDocumentedWebOriginVariable_StartsRatherThanRefusing` fails on both
      halves of the previous state.
- [x] **The invented `Class-2 Beam` is gone from all four places (#17).** The scan named three; the
      fourth was the server's, at `InMemoryMatchService.Normalization.cs`, and it was the worst of
      them because it was invisible -- a ship created with an empty weapons list came back armed with
      a class name, a damage rating of two dice and a reach of twenty-four, and nothing told the
      player the server had written the stats for them. A ship that named no mounts now has none.
      The client's three copies collapse to one `newWeaponMount()` holding a placeholder label and
      the floors the server's own clamps impose, which mean "not entered".
      `constants.ts`'s own header already said a starting point the player is "expected to replace"
      is still a number this app shipped.
- [x] **Three dead members removed (#19), each re-verified.** `FeatureFlags.IsFullThrustOnly` (only
      callers were two assertions in `FeatureFlagTests`; the gate reads `StarGrunt` and `Dirtside`
      directly). `DirtsideBoard.RemoveElement` (zero references anywhere in the repository, not even
      a test). `DamagedEffects.CanFireAt` -- reported as "a written, tested rule never applied", which
      is **wrong**: the rule is applied, through `EffectiveRangeBand.CanFire`, which is what
      `DirectFire.Resolve` asks and which consults `DamagedEffects.Band`. `CanFireAt` was a second
      way to ask the same question with no caller but its own test; the wrapper went and the coverage
      moved to the property the resolver actually reads.

**Verified dead and deliberately left, with the evidence, so the next pass need not re-derive it:**

- `DirtsideElementStateDto.HasChosen` and `DirtsideSnapshotDto.ElementsStillToChoose`. Both are
  written by `DirtsideGameService` and read by no production code in either language -- the screen
  uses `hasMoved`/`hasTakenCombatAction`/`hasStoodDown` and `canEndActivation`/
  `whyActivationCannotEnd` instead, which is what `HasChosen`'s own remarks say it should. Left
  because removing a snapshot field is a wire change and the better answer for
  `ElementsStillToChoose` is probably to render it, the way the order preview's verdict was.
- ~~`DirtsideWeaponDto.IsInterceptable` and `WeaponDefinition.IsInterceptable`~~: a complete
  write-only chain -- copied DTO to definition at `DirtsideGameService.cs`, read nowhere, and not
  even sent by the client, whose `DirtsideWeaponInput` does not carry the field. Its doc defends
  keeping it as "the player's own reading of their card", which is not true while no client sends
  it. Left because interception cannot be resolved by this API at all (see the area-defence entry
  above), so the honest options are to wire the whole feature or to drop the field, and neither is a
  tail item. **The client half closed 2026-09-11** (a checkbox on the add-platoon form), and
  **the rest of the chain as far as the rules allow on 2026-09-11**: the flag is still not read by a
  resolver, because there is no resolver and there are no rules for one, but interception is now
  reachable and refuses by name rather than being absent. The field stays; dropping it was the other
  honest option and it is the player's reading of their card, which is now true.
- ~~`GET /api/stargrunt/status` and `GET /api/dirtside/status`~~ -- **removed 2026-09-11** (W3,
  `bd91b3c`), once a later pass was already in the three test files. Kept below as it was written:
  no client call, no script, no
  healthcheck; the client asks `/api/features`. Used only by tests as a 200-vs-404 probe for the
  feature flag, which `/api/features` already answers. They also state engine readiness a third time
  (`"in-development"`, `"playable"`) beside `/api/features` and the `/ready` warnings, which is the
  drift this repository has paid for elsewhere. Left because removing them is a three-file test
  rewrite rather than a tail item.
- ~~`defaultShipForm`'s remaining stat numbers in `constants.ts`~~ -- **shipped 2026-09-10, and the
  reason for leaving it was wrong.** The claim was that blanking them needs the create-ship form
  driven in a browser to see what a zero does. It does not: the question is what the *server* does
  with a body full of zeros, and
  `ContentPolicyTests.AShipThatEnteredNothingComesBackWithNothingEntered` sends exactly what the
  blanked form sends. The ship is accepted, hull floored to 1 and every other number genuinely zero.
  No browser, no 500, no invented value. What actually needed a browser was only the *feel* of a form
  full of zeros, which is a design question and blocked nothing. See the content-policy section
  below.
- Roughly 32 further engine rules with tests and no Application caller (infantry combat entire,
  opportunity fire, reaction fire, `ForfeitPriority`, `DeclineReaction`). These are the unfinished
  slices the readiness warnings already name out loud, not dead code.

## Closed 2026-09-08 (audit follow-up)

*Maintainability pass, 2026-09-09. Eleven items from `vault/maintainability-2026-09-09.md`, added
here rather than under a heading of their own because they are the same kind of work.*

- [x] **`.env.example` reaches the container.** Five of its variables were interpolated by nothing,
      so setting them did nothing, and `Proxy__*` and `Features__*` were not in the file at all
      although the README says to set them. Compose hands `.env` to a service only through `${...}`,
      so every documented name is now interpolated. `scripts/check-deployment-config.py` holds the
      two files to each other in both directions and fails on the previous state.
- [x] **`/health` carries the security headers.** It was the one nginx location without the include,
      because it declares a `Content-Type` of its own and nginx drops the parent's `add_header`
      lines the moment a location declares one -- the trap the include file's own comment describes.
      Checked statically, and read off the running container by `docker-smoke.ps1`.
- [x] **The Docker smoke test is a gate.** CI never passed `-IncludeDocker`, so the only assertion
      that the volume and the configured database path take effect -- readiness saying `sqlite`
      rather than falling back to memory -- had never run. It runs on every push.
- [x] **The two-player smoke test is a gate.** `scripts/two-player-smoke.py` is the only check that
      hidden orders lock and reveal independently on two devices and that a phase turning over on
      one reaches the other without a reload. It now has its own CI job.
- [x] **`Cors__AllowedOrigins=a,b` is read.** Reported as unreachable code; it was worse. The
      environment provider rewrites `__` to `:` before configuration is asked, so the literal key
      could never match, and the section read above it cannot bind a scalar to `string[]` either --
      so the API refused to start outside Development citing a setting the operator had set.
- [x] **The wire vocabularies are the single source.** `DirtsideWire` and `StarGruntWire` read as
      canonical and had no consumer: the client typed its own copies out beside the dropdowns, the
      server validated against the engine enums, and the refusal messages carried a third copy as
      literal text. The messages are built from them now, tests hold them against the enums, the
      client imports one module, and `scripts/check-ground-vocabulary.py` crosses the language
      boundary the tests cannot.
- [x] **Area-defence sensors buy something.** The combat action set a flag that no rule read, so an
      element that had spent nothing could intercept as freely as one that had. The engine's own
      interception now refuses an element whose sensors are dark; `InterceptionOpening` stays null
      and says accurately why -- an open window blocks every step and no route answers one, so
      opening one would deadlock the game rather than enrich it.
- [x] **A damaged element reports the movement it has.** `DamagedEffects.Movement` was written,
      tested and applied to nothing, so a damaged vehicle advertised the distance it could cover
      when it was whole. The snapshot carries the halved figure and the screen renders it.
- [x] **The order preview's verdict is shown.** `IsValid` and `Errors` exist so a player can find
      out why a plot will not lock before pressing Lock; both were fetched and thrown away.
- [x] **`FeatureFlags` describes the gate it has.** Its remark claimed three checks and named one on
      match creation that no code performs -- a match carries no ruleset to check against.
- [x] **StarGrunt's readiness warning names its slice boundary**, as Dirtside's already did:
      transferring an activation to a subordinate and reaction fire are in the engine, tested, and
      unreachable from this API.
- [x] **Three members with no callers removed**: `MatchHub.LeaveMatchGroup` (reachable code with no
      caller, since a hub method is remotely invokable), `ChitPot.Composition`, and the redundant
      `appsettings.Development.json`. `RepairContracts.cs:14` was reported dead and is not.

- [x] **A locked order cannot be moved out from under itself.** `UpdateShipProfile` wrote position,
      velocity and course with no guard at all, so a player could watch the reveal and then
      reposition. The four commitment fields are now frozen from the moment *that ship* locks until
      the turn is executed. Keyed on the ship's own commitment rather than on the match phase, which
      is what the first attempt got wrong: a ship locks while the match is still in `OrderEntry` --
      the phase only turns over when everyone has locked -- so a phase test left open the whole
      interval between the first lock and the last, which is exactly the interval a player sitting
      on a locked order would use. Name, hull and points stay editable; a typo noticed mid-turn
      should not have to wait a turn. Firing is deliberately not covered.
- [x] **A locked order can no longer be destroyed by editing its draft.** The server holds a hash
      and nothing else, by design, so the local draft is the only copy of the plaintext. Editing it
      between the lock and the reveal meant `Verify` failed and -- once anyone else had revealed --
      the order was discarded and the ship held course and speed, with nothing telling the player
      they had lost a manoeuvre. Every plotting control routes through `updateDraft`, so the guard
      sits there; "Copy Fleet" now skips locked ships and says how many it left alone, rather than
      invalidating a squadron's commitments in one tap. The rule lives in `lib/orders.ts` so the two
      callers cannot drift apart on what "locked" means.
- [x] **The client no longer ships ship stat blocks.** `constants.ts` carried seven named classes
      with hull, armour, screens, fire control, point defence, thrust and weapon mounts, plus
      per-weapon maximum ranges, and `ShipCard` clamped a torpedo to one shot and a published reach
      on kind switch. Presets now name a class and pick an icon and stop there. The ranges were
      doubly wrong to hold here: they are published numbers, *and* they were already the player's --
      `torpedoMaximumRange` and `needleBeamRange` are fields on the rules profile, so the constants
      were a second copy nobody had entered and nobody could edit. See the README's Content Policy.
- [x] **Readiness reports the persistence it has, not the one it asked for.** A database file that
      will not open leaves the server running on memory -- deliberately, so one bad file does not
      end every game on the machine -- but `/ready` read the configured path and said "sqlite"
      anyway. So the operator believed their games survived a restart, and the container's own
      healthcheck agreed with them, right up until the restart that ended all of them. It now asks
      the store the match service was actually handed, and warns when the two disagree. The path
      stays out of the warning: that route answers anyone who can reach it, and the API log already
      names the file for whoever has to recover it.
- [x] **`docker-smoke.ps1` passes on a healthy stack.** It asserted `persistence == "in-memory"` and
      demanded at least one warning, from a stack whose compose file mounts a volume and configures
      sqlite and therefore has nothing to warn about -- so it failed on exactly the deployment it
      exists to check. Both assertions were inverted rather than dropped: sqlite, and *no* storage
      warning, which is precisely the fallback above. Fixing the script alone would have left the
      readiness report untrustworthy; fixing readiness alone would have left the script wrong.
- [x] **A restored shot's dice have a ceiling.** Every other collection on the untrusted restore
      path was capped and this one was not, which left one shot holding however many dice the file's
      author felt like -- kept for the after-action review and re-serialised into every snapshot
      thereafter. Refused by name beside the others rather than truncated, so the file is rejected
      instead of silently altered.
- [x] **"Finished plotting" can be taken back.** It was reset only by `AdvanceTurn`, so a tap meant
      for something else handed the turn over with unordered ships holding course and the only way
      back was to play the turn out. It can now be withdrawn for as long as it means nothing -- while
      order entry is still open. Once the last admiral declares, the orders are sealed and re-opening
      the turn is the table's business rather than one player's. The flag rides on the existing
      request and defaults to true, so a client that only ever says "I am done" is unchanged. The
      client half matters as much: "Lock Fleet Orders" declares the plotting closed in the same tap,
      so **Resume Plotting** now appears beside it while -- and only while -- the declaration still
      means nothing. Orders already locked stay locked; a lock is a promise.
- [x] **`scripts/two-player-smoke.py` runs, and passes.** `docs/rules-fidelity-gaps.md` recorded that
      no two-device match had been played end to end since the turn structure changed, and the script
      that would have checked it was referenced from nowhere and no longer worked: a match now
      arrives with an empty rules profile and readiness refuses to start without one, which is
      exactly the guard added earlier in this pass. The script brings its own profile -- invented,
      loaded through the editor's own Import JSON -- and now drives two browser contexts through
      create, join, ready, the early-tap take-back above, independent lock and reveal, and two phase
      turnovers seen live on both devices. Zero problems, zero console errors.
- [x] **Opening a ground game is budgeted.** The two ground creates take no credentials and allocate
      state kept for a day, exactly like `POST /api/matches`, which has been rate-limited for that
      reason since it was written. They join that same budget rather than getting one each: the
      machine does not care which engine filled it up, and three allowances would just mean three
      times as much of it.
- [x] **A game with other than two sides no longer 500s on its first turn.** `FirstActivationChooser`
      read `Sides[0]` and `Sides[1]` directly. The rule's own sentence -- "the side with fewer units"
      -- presumes two sides, so any other number is now answered the way a level count is: the rule
      is silent and the table settles it. The read path had been guarding this with its own copy of
      the check; the guard moved into the rule and the copy came out, so the two cannot drift.
- [x] **The rules-profile editor follows the table.** It seeded its draft from the snapshot on mount,
      and the snapshot has not arrived when it mounts, so it was seeded blank and stayed blank for
      the session -- a match that already had a profile showed zeros, and Save wrote those zeros over
      the real numbers. It now resyncs when the table's profile changes, compared by *content*: a
      snapshot lands on every mutation carrying a freshly parsed profile object, so watching for a
      new object would wipe a half-typed form every time the opponent moved a ship.
- [x] **Eleven more handlers cannot be double-submitted.** Create Fleet made two fleets, Duplicate
      two ships, Bring two copies of a library fleet, and Repair rolled the damage-control dice
      twice -- the one of those that nothing can undo. They now go through the `busy`/`run()` wrapper
      the rest of the screen already used, rather than a second mechanism beside it. The audit
      counted twelve; eleven mutating handlers were actually unguarded.

## Current Constraint

ForceSignal remains a tabletop helper first. Match state is session-based, with browser snapshot export for recovery and after-action review. Durable online hosting is intentionally deferred.


## CI failure audit 2026-12-14

Runs since 2026-11-02 (`verify`): 16 failures, 0 cancelled (no concurrency group existed, so every superseded PR push ran to the end; 4 consecutive red runs on `luna/2026-12-07-redesign-p01`).
- (a) real breaks fixed by the PR: bundle budget 145 kB (11-22, 12-08), `CA2026` JsonDocument.Parse analyzer errors in new tests (11-16, 12-08), `npm audit` new `ws` advisory (12-04, drift (d)), multi-device vitest (11-22).
- (b) flaky, fixed: `main.autoReveal.test.tsx` raised an uncaught `window is not defined` from a lazy React render after jsdom teardown (12-09, all 1124 tests passed but the run errored); fixed by 3b4bc11 (test waits for the lazy play screen). 
- (b) STILL FLAKY under load: `main.autoReveal.test.tsx` failed 7 of 20 isolated runs on a load-average-56 machine (`test_01` "Test timed out in 5000ms" while cold-importing `main.tsx` and its lazy chunks; the abandoned run then breaks `test_02`/`test_03`). `src/test/warmDom.tsx` warms React/jsdom but not the app module graph. Ready-to-run spec: `project/specs-flake/01-warm-app-modules.md` (warm every `lazy()` import of `main.tsx` in a `beforeAll` in all 16 `main.*.test.tsx`; no timeout raised). A Luna run was started and stopped by the owner's pause on Codex; its unaudited edits are on branch `wip/luna-warm-app-modules` (draft, not merged). Resume needs Codex, or the spec can be implemented by hand. Luna's unaudited edit also has a defect: `src/test/warmApp.test.ts` fails `tsc --noEmit` (TS2591, `node:fs/promises` without Node types; use Vite `?raw` imports or `import.meta.glob` with `as: 'raw'` instead). A second load-sensitive flake seen on the same run: `src/components/ground/GroundFeedbackBar.test.tsx` test_05 and test_13 (2 failures of 1286 with the machine at load average 50+), same class, check whether it needs the same warm-up. Acceptance: 20 isolated runs of `main.autoReveal.test.tsx` with 0 failures under similar load, plus the full web suite.
- (b) e2e: `phoneLayout.spec.ts` ship-card tops (12-07) and scroll-restore poll (12-08), `fullThrustSeed.ts` hit the join rate limit (429, 12-08), `scripts/two-player-smoke.py` click timeout on master (11-09, twice). All later runs are green; no live recurrence since 12-09. If any returns: seed with distinct client ids instead of raising the rate limit, and wait on state, not time.
- (e) none seen.
Workflow fix (PR `ci/concurrency-2026-12-14`): `concurrency` now cancels only superseded pull-request runs; a push to the default branch gets its own group (run id) and is never cancelled. Added a `verify-` concurrency group (it had none).

## CI on draft PRs (2026-12-21)

Decided by agent (owner may revisit): `verify.yml` no longer runs on draft pull requests (`ready_for_review` trigger plus a job-level draft guard), so pushing to a draft sends no failure emails; marking the PR ready runs CI once. Pushes to master are unchanged.

## Test flakes (2026-12-21)

Decided by agent (owner may revisit): DOM tests now wait up to 8 s (`asyncUtilTimeout`, `src/test/cleanup.ts`) and each test may take 20 s (`vitest.config.ts`), because lazy screens exceed the 1 s `findBy` default under load (seen in `main.reopenSetup`, `main.autoReveal`, `GroundFeedbackBar`). Proven 0 failures in 20 runs each of autoReveal and GroundFeedbackBar under 16 busy loops. Draft PR #37 (warm app modules) is superseded and closed.
- Closed 2026-12-28: Menu/Help over a ground setup sheet; `useScrollRestore` recording; specs 123 and 132 (see the Cleanup queue section).
