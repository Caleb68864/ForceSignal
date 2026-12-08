# Spec 40 - New game and Join screens (work package 2.6, components)

Task: L40
Depends: 33
Verify: src/ForceSignal.Web/src/components/NewGameScreen.test.tsx src/ForceSignal.Web/src/components/JoinScreen.test.tsx
Requires: src/ForceSignal.Web/src/components/NewGameScreen.tsx src/ForceSignal.Web/src/components/JoinScreen.tsx src/ForceSignal.Web/src/components/NewGameScreen.css src/ForceSignal.Web/src/components/JoinScreen.css src/ForceSignal.Web/src/components/NewGameScreen.test.tsx src/ForceSignal.Web/src/components/JoinScreen.test.tsx

## Goal

Today the game system is a toggle in the top bar, available at any time, and the Full Thrust create and join forms share one panel. From now on the system is chosen once, at New game, and
Join is its own screen. This spec builds the two screens as presentational components; spec 43 mounts them.

## Read

- `project/specs/README.md`: "The shell, in one page" (Home / New game) and the binding blocks for `NewGameScreen` and `JoinScreen` (props are binding).
- `src/ForceSignal.Web/src/main.tsx` lines ~1737 to 1773 (the current create and join forms: markup, labels, button text, `auth-form`, `auth-status`) and ~1639 to 1664 (the features-unread note and the two toggles
  being removed: **keep the note's exact sentence and its `Check Again` button**).
- `src/ForceSignal.Web/src/lib/screen.ts` (spec 33) for the `GroundSystem` type; if it does not exist yet, wait a minute and look again.
- `src/ForceSignal.Web/src/types.ts`: `FeatureFlags`.

## Allowed files

- `src/ForceSignal.Web/src/components/NewGameScreen.tsx`, `NewGameScreen.css`, `NewGameScreen.test.tsx` (new)
- `src/ForceSignal.Web/src/components/JoinScreen.tsx`, `JoinScreen.css`, `JoinScreen.test.tsx` (new)
- `project/specs/reports/40.md`

## Behaviour

**NewGameScreen**: `<section className="panel new-game" aria-label="New game">`.

1. `<h2>Which game</h2>` and a group `<div role="group" aria-label="Game system" className="system-picker">` of buttons, in this order:
   - `Full Thrust` (always shown; `aria-pressed` true; this is the only selectable one, it shows the Full Thrust form below),
   - `StarGrunt II` only when `features.starGrunt`, `Dirtside II` only when `features.dirtside`. Each of these two is a plain button whose click calls `onChooseGround('stargrunt' | 'dirtside')` and nothing else;
     each carries a `<small>` under its label: `infantry` / `vehicles` (and `fleets` under Full Thrust), the genres only, no rules.
   A small hint paragraph says: `StarGrunt II and Dirtside II open their own setup.` when at least one ground engine is offered.
2. When `featuresUnread` is true and the picker is shown, a `<p className="features-note" role="status">` with exactly today's sentence, `The server did not say which other games it offers, so StarGrunt and Dirtside are hidden for now.`,
   and a `<button className="ghost" type="button" onClick={onCheckAgain}>Check Again</button>` after it.
3. The Full Thrust form is a real `<form className="auth-form" onSubmit>` (Enter submits; `preventDefault`, then `onCreateFullThrust()`): `<label>Display name<input value={displayName} onChange=.../></label>` and
   `<button type="submit" disabled={busy}>Create Match</button>`. A line above the button: `A room is created at once. You can enter the rules numbers on the setup screen.`
4. `message`, when it has text: `<p className={`auth-status ${tone}`} role={tone === 'error' ? 'alert' : 'status'}>`.

**JoinScreen**: `<section className="panel join-screen" aria-label="Join a room">`: a form with `<label>Room code<input value={joinCode} onChange={(e) => onJoinCode(e.target.value.toUpperCase())} /></label>`,
`<label>Display name<input .../></label>` and `<button type="submit" disabled={busy}>Join Match</button>` (submit calls `onJoin()` after `preventDefault`); a line `Four words, like PIVOT-VIOLET-SEVEN-INDIGO.`; and the same message paragraph.

**CSS** (one file each, imported by the component): the same single-column look as the other screens (`max-width: 560px`, centred); system buttons are 56 px tall cards in a one-column list on a phone and
a row from 560 px up; the pressed one gets `var(--line-hot)` as its border.

## Tests

`NewGameScreen.test.tsx` (jsdom; titles `test_NN_...`), 8:

1. `test_01_with_no_ground_engines_only_full_thrust_is_offered`
2. `test_02_each_offered_ground_engine_has_its_own_button`: `starGrunt` only, `dirtside` only, both.
3. `test_03_choosing_a_ground_engine_calls_back_with_its_system_and_creates_nothing`
4. `test_04_the_full_thrust_form_creates_on_submit_and_on_enter`: click the button and `fireEvent.submit`.
5. `test_05_the_display_name_field_reports_changes`
6. `test_06_unread_features_show_the_note_and_check_again_calls_back`
7. `test_07_busy_disables_create`
8. `test_08_a_message_is_an_alert_or_a_status_by_tone`

`JoinScreen.test.tsx` (jsdom), 4:

9. `test_09_the_room_code_is_upper_cased_as_typed`
10. `test_10_submitting_calls_join_and_busy_disables_it`
11. `test_11_the_display_name_field_reports_changes`
12. `test_12_a_refusal_shows_as_an_alert`

## Acceptance

Tests 01 to 12 exist and pass; `tsc`, `eslint` clean; CSS files exist and are imported; nothing else changed.
