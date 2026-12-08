# ForceSignal workflow redesign proposal

Date: 2026-12-07. Reviewed: `origin/master` at `6502b8a`, in a throwaway worktree (now removed). File and line references are to that commit.

**The short version.** The complaint is accurate and it is structural, not cosmetic. ForceSignal is one long page per game, where the phase changes which parts of the page are folded. There are no screens, so there is nowhere to go back to. Several steps are also real one-way doors: some the server enforces, and some only the UI does. The proposal is to give the app four real screens (Home, Setup board, Play, Debrief) shared by all three games, make every setup step reversible until one named "Start battle" button, and cut the per-turn ceremony.

Mockups: [`mockups/setup-board.html`](mockups/setup-board.html). Screenshots from this run: [`screenshots/`](screenshots/) (105 files, 390×844 phone viewport; `-full` variants are whole-page captures).

---

## 1. What was run

The app ran. API on `:8917` (Development, in memory, both ground engines on), Vite on `:6517`, headless Chromium from `~/.cache/ms-playwright` driven by Playwright, two isolated phone contexts (390×844, touch) per game.

| Game | What was played | Result |
|---|---|---|
| Full Thrust, match A | Create, find and import a rules profile, two ships a side, join, ready, plot, lock, resume, reveal, advance to firing | Ships had the form's all-zero defaults, so nothing could move or shoot. Kept as evidence, then restarted. |
| Full Thrust, match B | Armed ships, turn 1 through firing on both phones, turn 2 through movement, guest leaves and rejoins, host ends the battle | Complete |
| StarGrunt II | Enter range numbers, start, join by game code, two squads a side, turn 1 (four activations), turn 2 to an attempted shot, leave | Complete. The shot was refused (no firepower die picked), which is itself finding P4. |
| Dirtside II | Enter die tables, start, join, one platoon a side, turn 1 (move, end activation on each phone), into turn 2 | Complete |

Not exercised: fighters, ordnance, repairs, assaults, snapshot restore, the Pixi map beyond one capture, desktop widths. The 2026-11-21 playtest covered most of those.

One difference from the owner's machine: the main checkout holds uncommitted work that locks ship profiles once play begins (roadmap entry "Owner decision implemented 2026-11-22"). `origin/master` does not have it, so **Edit Stats** still appeared during play in this run. The proposal treats the lock as decided.

---

## 2. The current flow, as built

### 2.1 Full Thrust

There are two "screens": the start form and one workspace page. Everything else is the same page with sections shown, hidden or folded by `snapshot.phase` (`main.tsx:1664-2460`). The three tabs (Ships, Play Map, Log) sit mid-page at about y=1058 to 4039 px and only swap the lower third.

```
              ┌────────────────────────── Leave Device Session (confirm) ──────────────────────────┐
              ▼                                                                                     │
        [Start form] ── Create ──► [Workspace page: one page, 4 to 9 phone screens tall] ───────────┘
              │                          │
              └── Join (any phase) ──────┘        Game system toggle in the top bar swaps the whole
                                                  page for StarGrunt or Dirtside at any moment.

 Phase (server)      What the player does                          Way back
 ─────────────────────────────────────────────────────────────────────────────────────────────
 FleetSetup          host: rules profile (page 6 of 7)             profile: re-apply, host only
                     host: table, points limit                     yes, any phase
                     each: add ships, edit, duplicate              edit yes; DELETE: none
                     each: Ready                                   UN-READY: none in the UI
        │  last player's Ready flips the phase at once, no confirm
        ▼  ONE-WAY (server): no route back to FleetSetup
 OrderEntry          plot each ship, Lock Fleet Orders             Resume Plotting, but the orders
        │                                                          table stays off for locked ships
        ▼  when all have declared
 OrdersLocked/Reveal each: press Reveal Fleet Orders               none (by design)
        ▼
 Movement            host only: press Advance Turn                 none
        ▼
 Firing              alternate: pick ship, Fire tab, Fire, Done    Undo Damage (last entry, local)
        │            host only: Advance Turn
        └──────────► OrderEntry, turn + 1
 Battle over         host End Battle, or one side has no ships     none; restore a snapshot
```

### 2.2 StarGrunt II and Dirtside II

A separate application inside the same shell: no room, no seats, no host, a different join mechanism, and its own page.

```
 [Setup form: every rules number, 2.4 screens (SG) / 3.6 screens (DS)]
      │  Start Game: numbers are frozen here. ONE-WAY (server)
      │  Join Game: a field at the very bottom of the same form
      ▼
 [Game page]  NotStarted: add units (no edit, no delete), import force
      │  Begin Turn: roster closes for the whole game. ONE-WAY (server), no confirm
      ▼
 ChoosingFirstActivator ─► Activating ⇄ (a unit activated: move, fire, assault, end) ─► TurnEnded
      ▲                                                                                   │
      └──────────────────────────── Begin Turn ◄──────────────────────────────────────────┘
 No end state. Leave Game: "this device will not find it again."
```

### 2.3 Sync

- Full Thrust: every command is an HTTP POST. The server then sends `MatchSnapshotChanged(matchId, version, reason)` to the match's SignalR group (`MatchEndpoints.cs:695`) and each client refetches the snapshot (`main.tsx:360-409`). The server is the only authority on phase.
- Ground: the same shape through `GroundGameHub` and `GroundGameChanged` (`GameTokenFilter.cs:80`, `lib/groundLive.ts:43-69`). Any device holding the game token may issue any command for either side.
- Hidden orders: the client holds each order's salt in `localStorage`, commits a hash, and reveals later. Losing local storage after locking stalls the turn, which the app already warns about.

Sync itself worked without a fault in every run. The problems are all in what the two phones are asked to do.

### 2.4 One-way doors, and who enforces them

| Door | Enforced by | Reference |
|---|---|---|
| Ready cannot be taken back | **UI only.** The server accepts `isReady: false`; the client only ever sends `true` and then disables the button. | `InMemoryMatchService.cs:384-411`, `main.tsx:754-761`, `main.tsx:1734` |
| A locked order cannot be re-plotted while others are still plotting | **UI, mostly.** The server accepts a re-lock in OrderEntry. After Resume Plotting the fleet orders table stays disabled for locked ships and the notice says "Orders already locked stay locked". The per-ship helm card still showed live controls; whether a re-lock from there succeeds was not tested. | `InMemoryMatchService.cs:1560-1612` (`isRelock`), run: `ft-23` |
| The last Ready starts the battle immediately | Server | `InMemoryMatchService.cs:414-419` |
| No return to fleet setup | Server (no such transition exists) | `InMemoryMatchService.cs` phase assignments |
| A ship or fleet cannot be deleted | Server (no endpoint) and UI (no button) | `MatchEndpoints.cs:301-453` |
| Rules profile frozen after setup | Server | `InMemoryMatchService.cs:456-459` |
| Ship profile frozen after setup | Server, in the owner's uncommitted work | roadmap 2026-11-22 |
| Only the host can advance movement and firing | Server | `InMemoryMatchService.cs:1721-1724` |
| A player who leaves cannot retake the seat | Server. Join always makes a new seat; claim exists only for restored matches. | `InMemoryMatchService.cs:288-313`, `Restore.cs:487-512` |
| Ground numbers frozen at Start Game | Server (profile is a create parameter) | `GroundCombatEndpoints.cs:51`, `:310`; UI text `StarGruntView.tsx:393` |
| Ground roster closes at the first Begin Turn | Server | `StarGruntGame.cs:80-84`, `DirtsideGame.cs:96` |
| A ground unit cannot be edited or removed | Server (no endpoint). The code says so: "as there is no taking a unit off". | `StarGruntGame.cs:88` |
| Ground games never conclude | Server (no end state) | `GroundCombatSession.cs:7` (`TurnPhase`) |

---

## 3. Core problems, ranked

### P1. It is one long page, not a workflow

Navigation is scrolling. Measured page heights on a 844 px phone:

| Moment | Page height | Phone screens |
|---|---|---|
| Host, match just created | 6,179 px | 7.3 |
| Host, rules editor open | 7,872 px | 9.3 |
| Guest, two ships added | 6,886 px | 8.2 |
| Order entry | 4,607 px | 5.5 |
| Firing | 3,300 to 4,100 px | 4 to 5 |
| StarGrunt, a unit activated | 3,968 px | 4.7 |
| Dirtside setup form | 3,007 px | 3.6 |

- The first thing the host is told to do is "Set the rules profile first". **Edit Numbers** is at y=5,146 px, on the sixth screen down. The ship form, which cannot usefully be filled in yet, is at the top (`ft-02`, `ft-03`).
- The page reflows under the player. Adding the first ship folds the shipyard and the viewport lands in "Points per player" and "Match commands" (`ft-08`).
- The sticky "what next" banner is the only orientation and it costs 20 to 25% of the screen (`ft-06`, `ft-33`). It tells the player where to scroll; it cannot take them there.
- Before any content, the header, three rows of buttons and the legal notice take the whole first screen in every phase (`ft-02`, `ft-42`).

This is the root of "chunky" and "no way to go back": there are no places, so there is no back.

### P2. Setup commits early, silently, and cannot be corrected

- **Ready** is offered as the primary button after one ship (`ft-08`). Once pressed it shows "Ready ✓" disabled (`ft-13`). The player can still add, edit and duplicate ships while "ready".
- The moment the last player presses Ready, both phones are in Order Entry (`ft-15`, `ft-16`). No summary, no confirm, no return.
- A ship added by mistake cannot be removed. The card offers Focus, Edit Stats and Duplicate only.
- The ship form defaults every number to zero, as content policy requires. In match A that produced four ships with thrust 0, hull 0 and no usable weapon, then a battle in which nothing could move or fire (`ft-28-host-firing-full`). After the owner's profile lock, that match is unrecoverable.
- Ground games are stricter. Every rules number must be typed before the game exists (`sg-01`, `ds-01`), a unit cannot be edited or removed, and Begin Turn closes the roster for good with no warning (`sg-09` shows the add form already gone).

### P3. Three games, three different front doors

- The game system is a toggle in the top bar, available at any time, including mid-match (`main.tsx:1541-1556`). It is not part of creating a game.
- Full Thrust has a four-word room code, seats and a host. Ground games have a 101-character game code, no seats and no host (`sg-04`).
- A ground guest must scroll past the whole numbers form to find the Join field: y=1,943 px in StarGrunt, y=2,954 px in Dirtside (`sg-05`, `ds-02`).
- Full Thrust keeps saved rules profiles in the browser. Ground games keep nothing, so the numbers are retyped every game.
- Leaving a ground game says "this device will not find it again" (`sg-17`).

### P4. Play is heavy on ceremony, and feedback is far from the control

- A Full Thrust turn needs three taps that carry no decision: **Reveal** on each phone, then **Advance Turn** twice, host only. The guest's screen reads "Waiting for Blue to press Advance Turn and move the ships" (`ft-26`).
- In firing the ship card still opens on **Helm**. The player scrolls about two screens to the card, then taps the Fire tab (`ft-28-host-firing-full`; `shipCardMode` defaults to `'helm'`, `main.tsx:92`).
- **Resume Plotting** reopens the turn, then tells the player "Orders already locked stay locked" and leaves the fleet orders table disabled for those ships (`ft-23`). It reads as a back button that does not go back.
- StarGrunt: the Fire button is at y=2,590 px and the line that reports a refused shot is at y=527 px. Pressing Fire with no firepower die showed nothing on screen (`sg-13`, `sg-13b`). An activation puts the close assault and "settle downed" forms above Fire (`sg-11-unit-activated-full`).
- Any ground device can press either side's buttons. That is flexible, but neither phone is ever told "your move".

### P5. No recovery and no "again"

- A guest who taps **Leave Device Session** and rejoins with the same name becomes "Red 2" with no ships. The original Red stays offline holding the firing turn, and the battle is stuck (`ft-41`; host's participant list read "Red: Offline, Red 2: Setting up").
- Joining is allowed in any phase and always creates a new, shipless player (`InMemoryMatchService.cs:288-313`).
- After the battle the same page stays up with a panel added (`ft-42`). There is no rematch or new game with the same fleets and numbers.
- Ground games have no end at all.

### What already works and should be kept

Server-authoritative snapshots, the room code and invite link, the next-step logic in `lib/nextStep.ts` and `lib/groundNextStep.ts` (reused as the engine of the new action bar), the fleet orders table, the shot result card, snapshot restore, and the content-policy stance on numbers.

---

## 4. Target workflow

### 4.1 What a two-phone match should feel like

1. **Home.** Recent games on this device, then "Start a new game" and "Join with a room code".
2. **New game.** Pick the system (Full Thrust, Dirtside, StarGrunt), name yourself, optionally pick a saved numbers profile. A room exists immediately. Nothing has to be typed first.
3. **Setup board.** One screen, four cards: Rules numbers, Table and points (or the ground equivalent), Your force, Players. Each card shows its state and opens a full-screen editor that returns to the board. The guest sees the same board with host-only cards read-only.
4. **Ready** is a toggle. When everyone is ready, the host presses **Start battle**, which states what it locks.
5. **Play.** The phase picks the screen. Plotting shows plotting; firing opens the firing ship. The primary action is always in a bottom bar. Reveal and movement happen without a button. Map, Ships and Log are bottom tabs.
6. **Debrief.** A screen of its own, with export, snapshot and "Play again with the same forces and numbers".

### 4.2 Navigation model

- **Four screens**, derived from server state by one pure function: `home | setup | play | debrief`. The server decides which you are on; the client never lets you sit on the wrong one.
- **Within a screen**, sub-screens (an editor sheet, a tab) are client state mirrored in the URL hash, so the phone's back button and a header back arrow close the sheet instead of leaving the app.
- **Header, always:** back arrow, screen title with turn and phase, room code chip (tap to copy or share), link state, menu.
- **Bottom action bar, always:** the one thing to do now, or who the table is waiting on. This replaces the sticky banner and uses the same logic.
- **Game menu:** room, numbers (view when locked), table and points, undo, public display, print, snapshot, leave, end battle. Everything in today's "Match commands" sidebar that is not the next move.

### 4.3 Back, edit and undo by stage

| Stage | Back | Edit | Undo |
|---|---|---|---|
| Home / New game / Join | Back arrow to Home | n/a | n/a |
| Setup board | Leave keeps the seat; reopen from Home | Every card, until Start battle. Ships and units can be deleted. | Not ready |
| Start battle | Host may return everyone to setup until the first order is locked (decision D4) | Then rules numbers and ship profiles lock (owner decision) | n/a |
| Orders | Unlock and re-plot until the last player locks | Plot sheet per ship | Unlock |
| Reveal, movement | Automatic. No back, by design: this is the commitment. | n/a | n/a |
| Firing | n/a | Range and target before firing | Existing damage undo; a shot is not undoable |
| Ground activation | Cancel an action form before it is sent | n/a | See decision D8 |
| Debrief | Home | n/a | Play again |

---

## 5. Server changes needed

None of these invents or alters a game rule. They change who may press what, and when setup closes.

| # | Change | Why | Needs decision |
|---|---|---|---|
| S1 | Remove ship; remove and rename fleet (FleetSetup only) | P2 | No |
| S2 | Explicit `start`: host only, requires everyone ready and the existing checks. `SetReady` stops changing the phase. | P2 | D1 |
| S3 | Return to setup while turn 1 has no locked order | P2 | D4 |
| S4 | Reclaim an offline seat with the room code | P5 | D2 |
| S5 | Refuse a brand-new seat once play has started (or admit as spectator) | P5 | D2 |
| S6 | Movement resolves when the last order is revealed, with no host tap; firing may be closed by either player once every ship has fired | P4 | D3 |
| S7 | Ground: create a game with an empty profile; set the profile while turn 0 | P2, P3 | No (still locked once turn 1 opens) |
| S8 | Ground: edit and remove a unit while turn 0 | P2 | No |
| S9 | Ground: `end` endpoint and a concluded state. No victor is computed. | P5 | No |
| S10 | Ground: short room code that resolves to the game and its token | P3 | D5 |
| S11 | Ground: one-step undo of the last command | P2 | D8 |

Already allowed by the server and needing only UI: un-ready, and (from reading `CommitOrder`; confirm with a test) re-plotting a locked order during order entry.

**Owner decisions respected.** Ship profiles stay locked from Start battle onward. No rule numbers are shipped or defaulted. No victory conditions are invented: Debrief reports what happened and says the rulebook decides.

**One content-policy note found while reading.** Dirtside's setup text says an empty chit pot "falls back to a built-in composition whose special-chit counts are a guess", and a blank firer walk "plays this app's built-in walk". Both are flagged on screen and the walk is listed in `NotYetThePlayers`, so this is known. Under S7 the setup board would show these as "not entered" cards, which makes the gap more visible, not less.

---

## 6. Alternative directions

### A. Stepper wizard

Linear setup: Rules → Table → Force → Review → Ready, one step per screen with Next and Back.

- For: the simplest thing to explain; back is literal.
- Against: setup is not linear for two people. The host enters numbers while the guest builds a force; the points limit gets changed after seeing both fleets. A wizard forces an order that the table does not have, and the guest's wizard would stall on a step that is the host's. It also hides the other player's progress.

### B. Setup board plus phase-driven play (recommended)

A hub screen of status cards, each opening a focused editor; play screens chosen by phase; one action bar.

- For: both players see the whole state at a glance, steps can be done in any order, every step has an obvious edit path, and it fits all three games with different cards.
- Against: the largest build. `main.tsx` (2,489 lines) and both ground views (1,228 and 1,366 lines) have to be split. Needs server changes S1, S2, S7, S8 to deliver its promise.
- A short stepper is still used *inside* the ship editor, where the task really is linear.

### C. Keep the single page, add a bottom tab bar and fix the doors

Tabs: Setup, Ships, Map, Log, Match. Add un-ready, delete, auto-reveal. No router, no board.

- For: roughly a quarter of B's work, and it removes most scrolling.
- Against: it keeps three different front doors and the phase-blind page. Players still have to know which tab the next action lives on. It treats the symptom.

### Recommendation

**B**, delivered so that C's cheap wins land first (Phase 0 below is most of C's door fixes). The owner said a substantial redesign is acceptable, and P1 and P3 cannot be fixed without real screens.

A second real tradeoff, inside B: **who starts the battle.**

- *Host presses Start battle* (recommended): one deliberate, named one-way door; matches the existing host role.
- *Auto-start with a 5-second cancellable countdown when all are ready*: no host bottleneck, but a timer on a tabletop where people are talking invites accidental starts.

---

## 7. Mockups

Open [`mockups/setup-board.html`](mockups/setup-board.html) for eleven phone frames: Home, New game, Join, Setup board (not ready and ready), Ship editor, Full Thrust plotting and firing, a ground activation, Game menu, Debrief.

The setup board, as ASCII:

```
┌──────────────────────────────────────┐
│ ‹  Setup        NOVA-COBALT ⧉  ● live│
├──────────────────────────────────────┤
│ RULES NUMBERS ✓                 Edit │
│ My table · d8 · bands of 10          │
├──────────────────────────────────────┤
│ TABLE AND POINTS ✓              Edit │
│ 72 × 48 · 1500 pts                   │
├──────────────────────────────────────┤
│ YOUR FLEET                      Edit │
│ Patrol Group · 2 ships · 840 pts     │
│ ! Vigil has no weapons               │
├──────────────────────────────────────┤
│ PLAYERS                              │
│ Blue (you, host)        setting up   │
│ Red            ready · 2 ships · 900 │
├──────────────────────────────────────┤
│ [            I'm ready             ] │
│ You can take this back until the     │
│ host starts the battle.              │
└──────────────────────────────────────┘
```

Play, firing:

```
┌──────────────────────────────────────┐
│ Turn 2 · Firing     YOUR SHOT     ☰  │
├──────────────────────────────────────┤
│ FIRING SHIP  Valiant     Switch ship │
│ Target [Crimson ▾]  Weapon [Beam 3 ▾]│
│ Range  [12 (map)]   Bearing fore, ok │
│ ┌──────────────────────────────────┐ │
│ │ Beam 3: 6, 2, 7 → 3 damage on    │ │
│ │ Crimson (1 armour, 2 hull)       │ │
│ └──────────────────────────────────┘ │
│            ( map, arcs )             │
├──────────────────────────────────────┤
│ [Done with Valiant]  [ Fire Beam 2 ] │
├──────────────────────────────────────┤
│   Fire  │  Map  │  Ships  │  Log     │
└──────────────────────────────────────┘
```

---

## 8. Phased plan

Each phase ships something usable on its own. Paths are under `src/`. "Decision" names a question in section 9 that must be answered first.

### Phase 0. Open the doors that are only painted shut (current page, no restructure)

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 0.1 Not ready | `ForceSignal.Web/src/main.tsx` (`markReady` :754, sidebar :1734), `lib/nextStep.ts` (`commandsForPhase` FleetSetup case) | When `me.isReady` in FleetSetup, show a secondary **Not ready** button that posts `{ isReady: false }`. Banner text becomes "You are ready. Tap Not ready to change your fleet." | `lib/nextStep.test.ts`: ready player gets an `unready` command. `main.test.tsx`: clicking it posts `isReady:false`. | No |
| 0.2 Re-plot after Resume | `main.tsx` (`resumePlotting` :908), `components/FleetOrdersTable.tsx`, `components/ShipCard.tsx` | After Resume Plotting in OrderEntry, the orders table and helm are enabled for the player's own locked ships; locking again re-commits with a new salt. First confirm with a test that the server's re-lock path replaces the earlier commitment. Message: "Plotting reopened. Change any order and lock again." | `main.test.tsx`: after resume, the table's buttons are enabled and a second lock posts a commit for an already-committed ship. Application test already covers re-lock; add one asserting the newer hash wins. | No |
| 0.3 Card follows the phase | `main.tsx` (`shipCardMode` :92) | On entering Firing with `firingParticipantId === me`, set mode `fire` and focus the first ship with `hasTargetOnMap !== false`. On entering OrderEntry, set `helm`. Never override a tab the player picked within the same phase. | `main.test.tsx`: snapshot change to Firing shows the fire controls without a click. | No |
| 0.4 Auto-reveal | `main.tsx` (`revealOwnedOrders` :921), `lib/nextStep.ts` | When the phase becomes OrdersLocked or Reveal and this device holds salts for all its unrevealed commitments, reveal once automatically. Keep the button when a salt is missing or the reveal fails. | `main.test.tsx`: phase change triggers one reveal call; a failed reveal leaves the manual button. | D3 |
| 0.5 Ground feedback beside the action | `components/ground/GroundNextStep.tsx`, `StarGruntView.tsx` (`run`/`fail` :227-260), `DirtsideView.tsx` | The last status or refusal is shown inside the sticky next-step bar as well as in its current place, with `role="alert"` for refusals. | `StarGruntView.test.tsx`, `DirtsideView.test.tsx`: a refused fire renders its message inside the next-step bar. | No |
| 0.6 Ground join first | `StarGruntView.tsx` :377-503, `DirtsideView.tsx` (setup return, `GroundJoin` at :582), `GroundShare.tsx` | Setup shows two blocks in this order: "Join a game" (code field), then "Start a new game" with the numbers form inside a `<details>` that is open by default only when the code field is empty. | Both view tests: the Join field precedes the first numbers input in DOM order. `e2e-ground/phoneLayout.spec.ts`: Join field is within the first viewport at 390×844. | No |
| 0.7 Honest leave text | `main.tsx` (leave confirm, about :1783-1790) | Confirm text states that rejoining creates a new player and the seat's ships stay with the old one, until WP 1.4 ships. | `main.test.tsx` string assertion. | No |

### Phase 1. Server: let setup be corrected, and matches be recovered

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 1.1 Remove ship | `ForceSignal.Contracts/Matches/MatchContracts.cs`, `ForceSignal.Application/Matches/InMemoryMatchService.cs` (beside `DuplicateShip` :784), `ForceSignal.Api/Endpoints/MatchEndpoints.cs`, `Web/src/main.tsx` (ship card actions) | `POST /api/ships/{id}/remove`: owner of the ship only, FleetSetup only, also clears `HomeCarrierShipId` references. UI: **Remove** on the ship card in setup, with confirm. | New `InMemoryMatchServiceRemoveShipTests.cs`: removes; refuses other player's ship (403); refuses outside FleetSetup (400); carrier reference cleared. Web: button visible only in setup. | No |
| 1.2 Remove and rename fleet | Same three server files; `main.tsx` fleet controls :1838-1875 | `POST /api/fleets/{id}/remove` (FleetSetup, owner, removes its ships) and `POST /api/fleets/{id}` (name, faction, colour; any phase). | Application tests for each refusal; web test for rename form. | No |
| 1.3 Explicit start | `InMemoryMatchService.cs` (`SetReady` :384-423), contracts, endpoints, `lib/nextStep.ts`, `types.ts` | New `POST /api/matches/{id}/start`, host only. Preconditions are exactly today's: everyone ready, at least one ship, ships ≥ participants, playable rules, nobody over points. `SetReady` no longer changes the phase. Host's primary command becomes **Start battle** when all are ready; guests read "Waiting for <host> to start". | Update every test that relies on ready-starts-the-match to call start (grep `SetReady(` in `tests/`). New tests: non-host refused; not-all-ready refused with the names; single-device match can start. `fullThrustSeed.ts` and `scripts/two-player-smoke.py` updated. | **D1** |
| 1.4 Reclaim a seat | `InMemoryMatchService.Restore.cs` (`GetSeats`, `ClaimSeat` :487), `MatchHub.cs` (connection state), `main.tsx` (`joinMatch` :511, seat picker :1603) | A seat whose participant is offline is listed as claimable to a caller with the room code. Claiming issues a fresh token and invalidates the old one. Join form offers "Take this seat back" when the room has offline seats. | Application: offline seat claimable, online seat refused, old token rejected afterwards, log line written. Web: join shows the seat picker for a room with an offline seat. | **D2** |
| 1.5 No new seats mid-battle | `InMemoryMatchService.cs` (`JoinMatch` :288) | After FleetSetup, `JoinMatch` refuses with "This battle has started. Take back an empty seat or ask the host for a snapshot." | Application test per phase. | **D2** |
| 1.6 Ground: edit and remove a unit before turn 1 | `Modules.StarGrunt/Game/StarGruntGame.cs` (beside `WithUnit` :70), `Modules.Dirtside/Game/DirtsideGame.cs` (:90), both `*GameService.cs`, `GroundCombatEndpoints.cs`, both contracts files, `starGruntApi.ts`, `dirtsideApi.ts`, both views' rosters | `WithoutUnit(id)` refuses when `Session.TurnNumber > 0` with the same wording style as `WithUnit`. `DELETE /api/{engine}/games/{id}/units/{unitId}`. Edit is remove plus add in one service call. UI: Edit and Remove on each roster card while turn 0. | Module tests: remove before turn 1 works, session rebuilt; refused after. Endpoint test. View tests: buttons only at turn 0. | No |
| 1.7 Ground: numbers after create | Both `*GameService.cs` create and a new `SetProfile`, `*RulesProfileMapping.cs`, `DirtsideChitPotMapping.cs`, endpoints, contracts, both views | Create accepts an empty profile (it already tolerates missing rows). `PUT /api/{engine}/games/{id}/profile` replaces the profile and, for Dirtside, the chit pot, while turn 0. Refused after with "The numbers are settled once the first turn opens." Units whose Leadership Value falls outside a changed range are named in the refusal. | Service tests: set at turn 0; refused at turn 1; leadership-range conflict named. `EngineDiceContentPolicyTests` still green with no new literals. | No |
| 1.8 Ground: end the game | `GroundGameRecord.cs`, both services, endpoints, contracts, `groundNextStep.ts`, both views | `POST /api/{engine}/games/{id}/end` sets `ConcludedAt` and `ConcludedBy` (free-text device label). Snapshot carries `concluded`. All commands refuse afterwards. No winner is computed. | Service tests: commands refused after end; persisted and reloaded. `groundNextStep.test.ts`: concluded step. | No |
| 1.9 Ground: room codes | `GroundGameRecord.cs`, `GroundGameGuards.cs`, both services, endpoints, `GroundShare.tsx` | Each game gets a join code from the same generator Full Thrust uses. `POST /api/{engine}/games/join { joinCode }` returns the handle, under the `RoomCodeLookup` rate limit. The long code keeps working. | Service and endpoint tests; rate-limit test mirroring the match one; `groundShare.test.ts`. | **D5** |
| 1.10 Movement without the host tap | `InMemoryMatchService.cs` (`RevealOrder` :1632-1710, `AdvanceTurn` :1714-1833) | When the last reveal verifies, the server resolves movement and enters Firing in the same call. `AdvanceTurn` from Firing may be called by any participant when `FiringParticipantId` is null; ending firing early stays host only. | Rewrite the movement-phase tests to expect Firing after the last reveal; new test for guest advancing a finished firing phase; early end still refused for a guest. | **D3** |
| 1.11 Return to setup | `InMemoryMatchService.cs`, contracts, endpoints | `POST /api/matches/{id}/reopen-setup`: host only, turn 1, OrderEntry, zero commitments. Sets FleetSetup and clears everyone's ready flag. | Application tests for each precondition. | **D4** |

### Phase 2. App shell: real screens

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 2.1 Extract the session | New `Web/src/lib/useMatchSession.ts`; `main.tsx` :72-470 | Move session, snapshot, SignalR wiring, `run`, notices and storage into a hook with the same behaviour. `App` only renders. No visible change. | Existing `main.test.tsx` passes unchanged. | No |
| 2.2 Screen function and hash | New `lib/screen.ts`, `lib/screen.test.ts`, `lib/useHashRoute.ts` | `screenFor({ session, snapshot, groundHandle, groundSnapshot })` returns `home`, `setup`, `play` or `debrief`. Sub-route (`#/setup/fleet/ship/<id>`) is client state; an invalid sub-route for the current screen falls back to the screen root. Browser back closes a sheet. | Pure tests for every phase and for battle over; hook test for back. | No |
| 2.3 Header and game menu | New `components/AppHeader.tsx`, `components/GameMenu.tsx`; remove topbar :1491-1556 and sidebar commands :1730-1795 from `main.tsx`; `style.css` | Header: back, title, room chip (copy and share), link state, menu. Menu holds room, table and points, numbers, undo damage, public display, print, snapshot, leave, end battle. | Component tests; `e2e-ground/touchTargets.spec.ts` extended to the header; axe spec still clean. | No |
| 2.4 Action bar | New `components/ActionBar.tsx` replacing `NextStepBanner.tsx`; `lib/nextStep.ts`, `lib/groundNextStep.ts` unchanged in logic | Fixed bottom bar: primary action, optional secondary, waiting text, last notice as a dismissable toast above it. Max height 120 px at 390 px width. | Component test; `stickyCover.spec.ts` updated; new assertion that the bar is under 15% of an 844 px viewport. | No |
| 2.5 Home | New `components/HomeScreen.tsx`, `lib/recentGames.ts` (+ test); `main.tsx` :1624-1661 | Recent games (all three systems) stored on create, join and each snapshot: system, code or handle, name, seat, last phase, time. Start and Join are separate. Backup and restore under "More". Legal notice collapses to one line with a "Details" disclosure holding today's full text and the `data-icon-status` marker. | `recentGames.test.ts` (cap 10, newest first, corrupt storage ignored). `UnitIcon.test.ts` and `contentPolicy.render.test.tsx` still pass. | **D6** |
| 2.6 Choose the system at New game | New `components/NewGameScreen.tsx`; remove `gameMode` toggles from the header | System picker shows only what `/api/features` offers. The active system comes from the open game, not a toggle. | `main.test.tsx`: no system buttons while a game is open; picker hides disabled engines. | No |

### Phase 3. Setup board, Full Thrust

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 3.1 Board and status | New `components/setup/SetupBoard.tsx`, `lib/setupStatus.ts` (+ test) | `setupStatus(snapshot, meId)` returns per card: state (`todo`, `done`, `locked`, `waiting`), one summary line, warnings (no rules, zero ships, over points, ship with thrust 0 and no weapons, hull 0). Board renders four cards and the player list. | Pure tests for each state and warning. Component test. | No |
| 3.2 Numbers sheet | New `components/setup/NumbersSheet.tsx` wrapping `RulesProfileEditor.tsx` | Full-screen sheet. Host edits; guest reads with "The host sets these". Saved-profile picker at the top. | Existing editor tests; sheet test for read-only guest. | No |
| 3.3 Fleet screen | New `components/setup/FleetScreen.tsx`; move import, export, library from `main.tsx` :1879-1965 | Ship list (name, class, points, warnings), Add ship, per-ship Edit, Duplicate, Remove (WP 1.1). Import, library and export under one "Bring or save a fleet" section. Points total against the limit. | Component tests; `fleetIo.test.ts` untouched. | 1.1 first |
| 3.4 Ship editor | New `components/setup/ShipEditor.tsx`; split `ShipProfileFields` in `ShipCard.tsx` into four field groups | Four steps: identity and drive, hull and systems, weapons, start position. Two-column fields at 390 px. Draft kept in component state; Save posts create or update. Closing with unsaved changes asks. | `shipFormBounds.test.tsx` still passes; new step-navigation test; `phoneLayout.spec.ts`: each step fits in two viewports. | No |
| 3.5 Ready and start | `ActionBar` wiring, `lib/nextStep.ts` | Bar shows I'm ready, Not ready, or (host, all ready) Start battle with the lock summary line. | `nextStep.test.ts` cases; two-phone e2e below. | 1.3 first |
| 3.6 Two-phone setup e2e | New `e2e-ground/setupBoard.spec.ts` | Two contexts at 390×844 create, join, enter numbers by import, add a ship each, ready, un-ready, edit, ready, start. Asserts: the primary action is inside the viewport at every step without scrolling, and the board is at most 1.5 viewports tall. | The spec itself. | No |

### Phase 4. Play screens, Full Thrust

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 4.1 Play layout | New `components/play/PlayScreen.tsx`; `main.tsx` :2000-2460 | Bottom tabs: phase tab (Orders or Fire), Map, Ships, Log. The phase tab is selected on every phase change. | Component test; `fullThrustLayout.spec.ts` updated. | No |
| 4.2 Orders | New `components/play/OrdersScreen.tsx` using `FleetOrdersTable.tsx` and the helm from `ShipCard.tsx` | One row per live ship with its plot summary; tap opens the helm as a sheet. Bar: Lock orders (n of m plotted), then Unlock and change until the phase turns. | Component tests; `mapDragPlot.spec.ts` still passes. | 0.2 first |
| 4.3 Fire | New `components/play/FireScreen.tsx` using `useFiringSolution.ts`, `ShotResultCard.tsx` | When it is my shot: firing ship selector (ships with targets first), target, weapon, range, Fire, result card directly under the form, Done with ship. When it is not: who is firing and their last result. | Component tests; `firingReadout.test.tsx` still passes. | No |
| 4.4 Ships and waiting | New `components/play/ShipsScreen.tsx` | Own ships then opponent's, damage entry, read-only profile (locked). Waiting states name who and what. | Component tests. | No |
| 4.5 Debrief and play again | New `components/DebriefScreen.tsx` from `BattleOverPanel.tsx`; `lib/rematch.ts` (+ test) | Totals, export, snapshot, Home. **Play again** creates a new match with the same rules profile and table, re-adds this player's fleets at their original profiles with no damage, and shows the new code for the other phone. | `rematch.test.ts`: request payloads built from a snapshot contain no damage state. | No |

### Phase 5. Ground games on the same shell

| WP | Files | Behaviour | Tests | Decision |
|---|---|---|---|---|
| 5.1 Ground setup board | New `components/ground/GroundSetupBoard.tsx`; split setup out of `StarGruntView.tsx` :377-503 and `DirtsideView.tsx` | Cards: Numbers (sheet with today's form; Dirtside adds chit pot and die tables as separate sheets), Forces by side, Devices. Bar: Begin turn 1, with "the roster and numbers lock" stated. | View tests moved to the new components; `phoneLayout.spec.ts`. | 1.6, 1.7 first |
| 5.2 Saved ground numbers | New `lib/groundProfileStore.ts` (+ test) | Save, load and forget named profiles per engine in `localStorage`, as Full Thrust does. Stores only what the player typed. | Store tests; `contentPolicy.test.ts` confirms no seeded profile. | No |
| 5.3 This device's side | `lib/groundShare.ts`, both views | Per device, client-side: "This phone plays blue / red / both". The action bar says "Your move" or "Waiting for red". No server enforcement. | `groundNextStep.test.ts` with a side filter. | D7 |
| 5.4 Activation screen | New `components/ground/ActivationScreen.tsx` from `StarGruntView.tsx` :640-930 and `DirtsideView.tsx` activation | The activated unit's summary, an action picker, and one action form at a time (Fire, Move, Assault, and so on). Refusal shows beside the submit button. Roster, Numbers and Log become tabs. | Existing view tests retargeted; new test that only one form is mounted. | No |
| 5.5 Ground debrief | `DebriefScreen.tsx`, WP 1.8 | End game from the menu; debrief shows units remaining per side and the log export. | View tests. | 1.8 first |

**Order of delivery.** Phase 0 can start today and needs one decision (D3, for WP 0.4 only). Phase 1 packages are independent of each other. Phase 2 is the only large refactor and should land before 3, 4 and 5, which can then run in parallel.

---

## 9. Questions for the owner

- **D1. Who starts the battle?** Recommended: the host presses **Start battle** once everyone is ready. Alternative: keep auto-start but add Not ready (Phase 0 only).
- **D2. May a player take back an offline seat with only the room code?** Recommended: yes, for offline seats only, logged for both players, and no new seats after the battle starts. Stricter option: the host must approve the claim.
- **D3. May reveal and movement happen without a button?** Recommended: auto-reveal on each phone and resolve movement when the last reveal lands; either player may advance once all ships have fired. This removes three taps a turn and the host bottleneck. It changes no rule, but it does remove the visible "reveal" moment, which some tables may like as ceremony.
- **D4. Should the host be able to send everyone back to setup before the first order is locked?** This is the one place the proposal touches "ship profiles are locked once play starts". Recommended: yes, defining "play starts" as the first locked order. If no, Start battle's lock summary matters even more.
- **D5. Ground room codes.** A four-word code is far weaker than today's 256-bit game token. Full Thrust already accepts that trade for a table-side tool. Accept it for ground games too?
- **D6. May the legal notice collapse to one line with a Details link** after the first visit, with the full text and artwork credit one tap away? **Decided by owner 2026-12-08: yes.** It collapses to one line on every visit (not only after the first), with a "Details" disclosure holding today's full text, the artwork credit and the `data-icon-status` marker.
- **D7. Ground seats.** Keep "the game is the table's" with a per-phone side preference (recommended), or add real seats so one phone cannot press the other side's buttons? **Decided by owner 2026-12-08: per-phone side preference, no server enforcement** (Phase 5.3).
- **D8. Ground undo.** Should a ground game allow undoing the last command, including one that rolled dice, if the undo is written to the log on both phones? Recommended: not in this project; revisit after Phase 5. **Decided by owner 2026-12-08: deferred; no S11 and no ground undo is built.**
- **D9. Zero-number ships.** Content policy forbids defaults, and a ship with hull 0 or thrust 0 can currently be taken into battle. Should Start battle refuse, or only warn on the board (recommended: warn, since thrust 0 may be a legitimate station)? **Decided by owner 2026-12-08: warn on the board, do not block Start battle** (Phase 3).

---

## 10. Prior evidence, and how this differs

- `docs/qa/2026-11-21-ux-playtest-report.md` listed 42 findings; the roadmap records nearly all as fixed. Those fixes are real and visible in this run (banner buttons, folded shipyard, enemy-first targets). The page model they were applied to is unchanged, which is why the app is measurably better and still feels the same.
- `docs/visuals/ux-review-2026-11-09.md` finding 7 already named the 6,000 to 12,000 px phone column. Folding brought it to 4,000 to 7,900 px.
- New in this review: the Ready and re-plot doors being UI-only; the seat lost on leave and rejoin; the ground join field below the numbers form; the three separate front doors; the measured distance between ground actions and their feedback.
