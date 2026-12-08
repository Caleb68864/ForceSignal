import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { dirtsideGameKey } from '../../constants.ts';
import { ApiRequestError, newId, readStored, writeStorage } from '../../lib/api.ts';
import * as api from '../../lib/dirtsideApi.ts';
import type { ChitPotDraft } from '../../lib/chitPot.ts';
import { chitPotSummary, emptyChitPotDraft, toChitPotInput } from '../../lib/chitPot.ts';
import type { ElementCard } from '../../lib/dirtsideCard.ts';
import { newElementCard, newWeaponCard, toElementInputs } from '../../lib/dirtsideCard.ts';
import type { DirtsideProfileDraft } from '../../lib/dirtsideProfile.ts';
import {
  emptyProfileDraft,
  builtInWalkQuestion,
  firerWalkSummary,
  firerWalkTouched,
  profileSummary,
  signatures,
  toProfileInput,
} from '../../lib/dirtsideProfile.ts';
import { wholeNumberFrom } from '../../lib/format.ts';
// The words the API accepts, not this screen's idea of them. See groundVocabulary.ts.
import {
  bands,
  chitColours,
  chitSpecials,
  fireControls,
  postures,
  wordsFor,
  qualityDice,
} from '../../lib/groundVocabulary.ts';

import { leadershipValuesOf, leadershipValuesSummary } from '../../lib/leadershipValues.ts';
import { normalizeGameHandle } from '../../lib/normalize.ts';
import { newestLogEntry } from '../../lib/newestLogEntry.ts';
import { useGroundLive } from '../../lib/groundLive.ts';
import type { GroundStatus } from '../../lib/screen.ts';
import type { DirtsideElementState, DirtsidePlatoonState, DirtsideSnapshot, GameHandle } from '../../types.ts';
import { DirtsideAssaultPanel } from './DirtsideAssaultPanel.tsx';
import { DirtsideElementCards } from './DirtsideElementCards.tsx';
import { DirtsideFirefightPanel } from './DirtsideFirefightPanel.tsx';
import { DirtsideNervePanel } from './DirtsideNervePanel.tsx';
import { GroundLog } from './GroundLog.tsx';
import { GroundNextStep, primaryWhen } from './GroundNextStep.tsx';
import { groundNextStep } from '../../lib/groundNextStep.ts';
import { GroundJoin, GroundShare } from './GroundShare.tsx';
import { Explain } from './Explain.tsx';

/** A number the card may not give. Blank means left out, not zero. */
function optionalWholeNumber(text: string, min: number, max: number) {
  return text.trim() === '' ? undefined : wholeNumberFrom(text, min, min, max);
}

/**
 * The Dirtside screen: vehicle-scale ground combat.
 *
 * A platoon activates and the elements inside it decide, so this screen is built around the element
 * rather than the unit. Each one takes one move and one combat action in whichever order it likes,
 * or neither - and the activation cannot close until every element still on the table has said
 * which, because sitting out gives up its go for the whole turn.
 *
 * Every disabled button and every refusal reason comes off the snapshot. The client renders; the
 * game decides.
 */
export function DirtsideView({ onStatus }: { onStatus?: (status: GroundStatus | null) => void } = {}) {
  // The game this device started, kept across a refresh. Read back on mount below.
  const [game, setGame] = useState<GameHandle | null>(() => readStored(dirtsideGameKey, normalizeGameHandle));
  const [snapshot, setSnapshot] = useState<DirtsideSnapshot | null>(null);
  // The reopen below is keyed on `[game, snapshot]`, and a failure that is not the server saying the
  // game is gone changes neither - so it used to run once and never again, leaving the screen
  // showing a disabled "Reopening last game..." with Forget Last Game as the only live control, and
  // that control throws the game away. A five-second hiccup at a table meant one available action
  // and it was the destructive one. `reopenAttempt` is what a Try Again can change to run it again.
  const [reopenFailed, setReopenFailed] = useState(false);
  const [reopenAttempt, setReopenAttempt] = useState(0);
  const [message, setMessage] = useState('');
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref is what actually stops a double tap: two clicks in the same frame both read the old
  // state, and `disabled={busy}` only takes effect after the re-render.
  const busyRef = useRef(false);

  const [gameName, setGameName] = useState('Dirtside');
  const [joinText, setJoinText] = useState('');
  const [platoonForm, setPlatoonForm] = useState({
    name: 'Alpha Troop',
    side: 'blue',
    kind: 'Armour',
    isCybertank: false,
    // Off the command marker. Blank when the card does not say - the platoon then does everything
    // except assault.
    qualityDie: '',
    leadershipValue: '',
  });
  // The elements themselves, per kind. These used to be one set of fields stamped onto every element
  // and opened on invented numbers; see dirtsideCard.ts.
  const [cards, setCards] = useState<ElementCard[]>(() => [newElementCard()]);
  const [editingPlatoonId, setEditingPlatoonId] = useState<string | null>(null);
  // Who can see the next move, by tape and eyeball. Cleared by the move it was asked about.
  const [watchers, setWatchers] = useState<string[]>([]);

  const [shot, setShot] = useState({
    elementId: '',
    weapon: '',
    targetUnitId: '',
    targetElementId: '',
    measuredBand: 'Close',
    // What the firer says the target is doing about being shot at. 'None' is a target in the open
    // and is what the control opens on, because that is the state a model is in until somebody says
    // otherwise - not a guess about the table.
    targetPosture: 'None',
    overHalf: false,
    willMoveOverHalf: false,
  });

  // What is in the bag, counted off the user's own sheet. Starts empty and stays empty unless they
  // count something in: a client that pre-filled it would be shipping the very numbers the server
  // admits it is guessing at.
  const [pot, setPot] = useState<ChitPotDraft>(emptyChitPotDraft);

  // Which die each row of the rulebook rolls. Starts empty and stays empty unless the user reads
  // them in. There is no fallback behind this one - a game with no rows refuses its first shot and
  // says which row it wanted - which is why the form says so rather than letting them find out.
  const [profile, setProfile] = useState<DirtsideProfileDraft>(emptyProfileDraft);

  /** Sets one row of one die table, or clears it when the user picks the blank option. */
  function setDieRow(table: 'fireControl' | 'posture' | 'signature', key: string, die: string) {
    setProfile((current) => ({ ...current, [table]: { ...current[table], [key]: die } }));
  }

  function say(text: string) {
    setMessage(text);
    setMessageIsError(false);
  }

  function fail(error: unknown) {
    setMessage(error instanceof Error ? error.message : String(error));
    setMessageIsError(true);
  }

  /**
   * Runs one command, refusing to start a second while the first is still going.
   *
   * The status line shows `note` when there is one, otherwise what the command logged. A command
   * that logged nothing used to leave the previous entry standing, so after one platoon activated
   * the line still described the last thing the other one did; `ifNothingLogged` says what
   * happened instead, and without it the line is cleared rather than left saying something old.
   */
  async function run(action: () => Promise<DirtsideSnapshot>, note?: string, ifNothingLogged?: string) {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const before = snapshot;
      const next = await action();
      setSnapshot(next);
      say(note ?? newestLogEntry(before, next) ?? ifNothingLogged ?? '');
    } catch (error) {
      fail(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  /** Opens a game started on another device, from its game code. */
  async function join(handle: GameHandle) {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const joined = await api.readGame(handle);
      writeStorage(dirtsideGameKey, handle);
      setGame(handle);
      setSnapshot(joined);
      say(`Joined ${joined.name}.`);
    } catch (error) {
      if (error instanceof ApiRequestError && [401, 403, 404].includes(error.status)) {
        fail(new Error('That game code does not open a game on this server.'));
      } else {
        fail(error);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function joinByCode(code: string) {
    try {
      const joining = await api.joinByCode(code);
      await join(joining);
    } catch (error) {
      fail(error instanceof ApiRequestError && error.status === 404 ? new Error('That room code does not open a game on this server.') : error);
    }
  }

  async function start() {
    if (busyRef.current) {
      return;
    }

    // Decided by agent 2026-11-21 (owner may revisit): a game started with no firer walk is asked
    // about, not refused. The server still plays its built-in walk and says so on every screen; this
    // is the one moment the table can still enter its own instead, before a shot has been rolled.
    if (!firerWalkTouched(profile) && !window.confirm(builtInWalkQuestion)) {
      setMessage('Enter your firer walk, or start again to play the built-in one.');
      setMessageIsError(false);
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const created = await api.createGame(gameName, toChitPotInput(pot), toProfileInput(profile));
      const handle = { gameId: created.gameId, token: created.token };
      writeStorage(dirtsideGameKey, handle);
      setGame(handle);
      setSnapshot(created.snapshot);
      say(`Started ${created.snapshot.name}.`);
    } catch (error) {
      fail(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function addNumericalRow() {
    setPot((current) => ({
      ...current,
      numericals: [...current.numericals, { colour: chitColours[0], value: '', count: '' }],
    }));
  }

  function setNumericalRow(index: number, change: Partial<ChitPotDraft['numericals'][number]>) {
    setPot((current) => ({
      ...current,
      numericals: current.numericals.map((row, at) => (at === index ? { ...row, ...change } : row)),
    }));
  }

  function removeNumericalRow(index: number) {
    setPot((current) => ({
      ...current,
      numericals: current.numericals.filter((_, at) => at !== index),
    }));
  }

  function setSpecialCount(special: string, count: string) {
    setPot((current) => ({ ...current, specials: { ...current.specials, [special]: count } }));
  }

  function leave() {
    if (window.confirm('Leave this game on this device? It stays on the server, but this device will not find it again.')) {
      localStorage.removeItem(dirtsideGameKey);
      setGame(null);
      setSnapshot(null);
      say('');
    }
  }

  // Following the game for changes made on another device holding its code. A push names the version
  // the game reached; one this screen already shows - its own command's - reads nothing.
  const shownVersion = useRef(-1);
  // A layout effect, so the ref is current before anything can deliver a push for this render: set
  // in a passive effect, a push landing straight after a render read the game again for nothing.
  useLayoutEffect(() => {
    shownVersion.current = snapshot?.version ?? -1;
  }, [snapshot]);
  const followChange = useCallback((version: number | null) => {
    if (!game || (version !== null && version <= shownVersion.current)) {
      return;
    }

    api.readGame(game)
      .then((next) => {
        if (next.version > shownVersion.current) {
          shownVersion.current = next.version;
          setSnapshot(next);
        }
      })
      .catch((error: unknown) => console.warn('[ForceSignal] could not read the ground game after a push', error));
  }, [game]);
  const link = useGroundLive('dirtside', snapshot ? game : null, followChange);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  useEffect(() => {
    onStatusRef.current?.(game && snapshot ? {
      system: 'dirtside', handle: game, name: snapshot.name, joinCode: snapshot.joinCode ?? null,
      turnNumber: snapshot.turnNumber, phase: snapshot.phase, concluded: Boolean(snapshot.concluded), link,
    } : null);
  }, [game, snapshot, link]);
  useEffect(() => {
    if (editingPlatoonId && !snapshot?.units.some((unit) => unit.id === editingPlatoonId)) {
      setEditingPlatoonId(null);
      setPlatoonForm({ name: 'Alpha Troop', side: 'blue', kind: 'Armour', isCybertank: false, qualityDie: '', leadershipValue: '' });
      setCards([newElementCard()]);
    }
  }, [editingPlatoonId, snapshot]);

  // A stored game is reopened on mount. One the server no longer has, or no longer lets this
  // device into, is forgotten rather than left to fail every action.
  useEffect(() => {
    if (!game || snapshot) {
      return;
    }

    let cancelled = false;
    api.readGame(game)
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setReopenFailed(false);
          setMessage(`Reopened ${next.name}.`);
          setMessageIsError(false);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiRequestError && [401, 403, 404].includes(error.status)) {
          // The server no longer has this game, or no longer lets this device in. Nothing a retry
          // could do, so it is forgotten rather than left to fail every action.
          localStorage.removeItem(dirtsideGameKey);
          setGame(null);
          setReopenFailed(false);
          setMessage('The game this device last played is no longer available. Start a new one.');
        } else {
          // Anything else - a 500, a dropped connection, a server mid-restart - may well work on the
          // next try, so the game handle is kept and a Try Again is offered. Forgetting it here
          // would throw away a game over a hiccup; offering nothing left the player only the button
          // that throws it away deliberately.
          setReopenFailed(true);
          setMessage(`${error instanceof Error ? error.message : String(error)} The game has not been forgotten - try again.`);
        }
        setMessageIsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [game, snapshot, reopenAttempt]);

  if (!game || !snapshot) {
    return (
      <section className="panel" aria-label="Dirtside">
        <h2>Dirtside II</h2>
        <p className="privacy">
          Vehicle-scale ground combat. No seats: the game is the table's, and any device given its
          game code plays it. Every number you enter comes off your own record cards - this app ships
          none of them.
        </p>
        {game ? null : <GroundJoin busy={busy} onJoin={(handle) => void join(handle)} onJoinByCode={(code) => void joinByCode(code)} onTextChange={setJoinText} />}
        <span className="label module-title">Start a new game</span>
        <details className="game-numbers new-game" open={joinText.trim() === ''}>
          <summary>Numbers for a new game</summary>
        <label>
          Game name
          <input value={gameName} onChange={(event) => setGameName(event.target.value)} />
        </label>

        <fieldset>
          <legend>Chit pot</legend>
          <p className="privacy">
            Count your own counter sheet in. Leave it empty and the server falls back to a built-in
            composition whose special-chit counts are a guess - every damage probability in the game
            rests on this, so it is worth the minute. It can only be set when the game is started.
          </p>
          {pot.numericals.map((row, index) => (
            <div className="row" key={`chit-row-${index}`}>
              <label>
                Colour
                <select
                  value={row.colour}
                  onChange={(event) => setNumericalRow(index, { colour: event.target.value })}
                >
                  {chitColours.map((colour) => <option key={colour} value={colour}>{colour}</option>)}
                </select>
              </label>
              <label>
                Number on the chit
                <input
                  inputMode="numeric"
                  value={row.value}
                  onChange={(event) => setNumericalRow(index, { value: event.target.value })}
                />
              </label>
              <label>
                How many
                <input
                  inputMode="numeric"
                  value={row.count}
                  onChange={(event) => setNumericalRow(index, { count: event.target.value })}
                />
              </label>
              {/* One of these per chit row, and the row's own fields are the only thing telling
                  them apart. A reader hearing six "Remove" buttons cannot pick the right one. */}
              <button
                className="ghost"
                type="button"
                aria-label={`Remove chit row ${index + 1}${row.colour ? `, ${row.colour}` : ''}${row.value ? ` ${row.value}` : ''}`}
                onClick={() => removeNumericalRow(index)}
              >
                Remove
              </button>
            </div>
          ))}
          <button className="ghost" type="button" onClick={addNumericalRow}>Add Numbered Chits</button>
          {chitSpecials.map((special) => (
            <label key={special}>
              {wordsFor(special)}
              <input
                inputMode="numeric"
                value={pot.specials[special] ?? ''}
                onChange={(event) => setSpecialCount(special, event.target.value)}
              />
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Die tables</legend>
          <p className="privacy">
            Which die each line of your own rulebook rolls. This app ships none of them, and there is
            no fallback: a game with a row missing refuses the shot that would have read it and says
            which row it wants. You only need the rows your table will actually use - a force with
            one grade of gunnery that never goes to ground needs three lines, not twelve. Like the
            chit pot, it can only be set when the game is started.
          </p>
          <div className="row">
            {fireControls.map((level) => (
              <label key={`fc-${level}`}>
                {level} gunnery
                <select
                  value={profile.fireControl[level] ?? ''}
                  onChange={(event) => setDieRow('fireControl', level, event.target.value)}
                >
                  <option value="">not entered</option>
                  {qualityDice.map((die) => <option key={die} value={die}>{die}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="row">
            {signatures.map((signature) => (
              <label key={`sig-${signature}`}>
                Signature {signature}
                <select
                  value={profile.signature[signature] ?? ''}
                  onChange={(event) => setDieRow('signature', signature, event.target.value)}
                >
                  <option value="">not entered</option>
                  {qualityDice.map((die) => <option key={die} value={die}>{die}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="row">
            {postures.map((posture) => (
              <label key={`posture-${posture}`}>
                {wordsFor(posture)}
                <select
                  value={profile.posture[posture] ?? ''}
                  onChange={(event) => setDieRow('posture', posture, event.target.value)}
                >
                  <option value="">not entered</option>
                  {qualityDice.map((die) => <option key={die} value={die}>{die}</option>)}
                </select>
              </label>
            ))}
          </div>
          <div className="row">
            <label>
              Systems-down repair die
              <select
                value={profile.systemsDownRecoveryDie}
                onChange={(event) =>
                  setProfile({ ...profile, systemsDownRecoveryDie: event.target.value })}
              >
                <option value="">not entered</option>
                {qualityDice.map((die) => <option key={die} value={die}>{die}</option>)}
              </select>
            </label>
            <label>
              Repair reaches
              <input
                inputMode="numeric"
                value={profile.systemsDownRecoveryRoll}
                onChange={(event) =>
                  setProfile({ ...profile, systemsDownRecoveryRoll: event.target.value })}
              />
            </label>
            <label>
              With backup systems
              <input
                inputMode="numeric"
                value={profile.systemsDownRecoveryRollWithBackup}
                onChange={(event) =>
                  setProfile({ ...profile, systemsDownRecoveryRollWithBackup: event.target.value })}
              />
            </label>
            <label title="How far an area-defence system reaches, in your own units, off your own rulebook. It makes an element eligible to intercept. It does not make interception work: what one rolls and what a success does to the shot are rules this app does not have.">
              Area-defence reach
              <input
                inputMode="numeric"
                value={profile.areaDefenceReach}
                onChange={(event) =>
                  setProfile({ ...profile, areaDefenceReach: event.target.value })}
              />
            </label>
          </div>
          <div className="table-fields">
            <label title="How many rungs an Under Fire marker costs a unit's fire-effectiveness check, off your own rulebook. Zero is an answer; blank is not entered, and a marked unit's firefight is then refused by name.">
              Rungs lost under fire
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.rungsLostUnderFire}
                onChange={(event) =>
                  setProfile({ ...profile, rungsLostUnderFire: event.target.value })}
              />
            </label>
          </div>
          <p className="privacy">
            The firer walk - how many rungs the firer's die moves from the one its sight rolls at
            medium range - off your own rulebook. All three or none: left blank, the game plays this
            app's built-in walk and says so on every screen.
          </p>
          <div className="table-fields">
            <label title="Rungs the firer's die moves up for a shot in the close band. Zero is an answer.">
              Firer walk: rungs up at close
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.firerWalkUpAtClose}
                onChange={(event) =>
                  setProfile({ ...profile, firerWalkUpAtClose: event.target.value })}
              />
            </label>
            <label title="Rungs the firer's die moves down for a shot in the long band. Zero is an answer.">
              Rungs down at long
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.firerWalkDownAtLong}
                onChange={(event) =>
                  setProfile({ ...profile, firerWalkDownAtLong: event.target.value })}
              />
            </label>
            <label title="Rungs down for a firer that moved, or will move, over half. Zero is an answer.">
              Rungs down moving over half
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.firerWalkDownMovingOverHalf}
                onChange={(event) =>
                  setProfile({ ...profile, firerWalkDownMovingOverHalf: event.target.value })}
              />
            </label>
          </div>
          <p className="privacy">
            Which numbers your command markers carry as Leadership Values - both ends, off your own
            rulebook. This app ships none, and a marker cannot carry one until they are entered.
          </p>
          <div className="table-fields">
            <label title="The smallest number a command marker in this game carries as a Leadership Value.">
              Lowest Leadership Value
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.lowestLeadershipValue}
                onChange={(event) =>
                  setProfile({ ...profile, lowestLeadershipValue: event.target.value })}
              />
            </label>
            <label title="The largest. Enter both ends or neither; half a range is refused.">
              Highest Leadership Value
              <input
                inputMode="numeric"
                placeholder="Not entered"
                value={profile.highestLeadershipValue}
                onChange={(event) =>
                  setProfile({ ...profile, highestLeadershipValue: event.target.value })}
              />
            </label>
          </div>
        </fieldset>

        <button type="button" disabled={busy || Boolean(game)} onClick={() => void start()}>
          {game ? (reopenFailed ? 'Could not reopen last game' : 'Reopening last game...') : 'Start Game'}
        </button>
        {game && reopenFailed ? (
          <button
            type="button"
            onClick={() => {
              setReopenFailed(false);
              setMessage('Reopening...');
              setMessageIsError(false);
              setReopenAttempt((attempt) => attempt + 1);
            }}
          >
            Try Again
          </button>
        ) : null}
        {game ? <button className="ghost" type="button" onClick={leave}>Forget Last Game</button> : null}
        </details>
        <p className={messageIsError ? 'constraint-line ground-status error' : 'constraint-line ground-status'} aria-live="polite" role={messageIsError ? 'alert' : undefined}>{message}</p>
      </section>
    );
  }

  // What this game's own profile says a Leadership Value is. Empty when nobody entered it, and then
  // the add-a-platoon panel offers none and says so.
  const leadershipValues = leadershipValuesOf(snapshot.profile);
  const activating = snapshot.units.find((unit) => unit.id === snapshot.activatingUnitId) ?? null;
  const numbersNeedingAttention = [
    Boolean(snapshot.chitPot?.isBuiltInDefaultGuess),
    Boolean(snapshot.profile && snapshot.profile.fireControl.length === 0),
    Boolean(snapshot.profile && !snapshot.profile.firerWalk),
  ].filter(Boolean).length;
  const step = groundNextStep({
    turnNumber: snapshot.turnNumber,
    phase: snapshot.phase,
    sides: snapshot.sides,
    activeSide: snapshot.activeSide,
    activatingName: activating?.name ?? null,
    unitCount: snapshot.units.length,
    concluded: snapshot.concluded,
    units: snapshot.units.map((unit) => ({
      side: unit.side,
      canActivate: unit.canActivate,
      hasActivated: unit.hasActivated,
      isOut: unit.elements.length > 0 && unit.elements.every((element) => element.isDestroyed),
    })),
  }, 'platoon');
  const enemies = activating
    ? snapshot.units.filter((unit) => unit.side !== activating.side)
    : [];
  const targetUnit = enemies.find((unit) => unit.id === shot.targetUnitId) ?? enemies[0] ?? null;
  const canStillFire = (element: DirtsideElementState) =>
    !element.isDestroyed && !element.isSystemsDown && !element.hasTakenCombatAction && !element.hasStoodDown;
  const firing = activating?.elements.find((element) => element.id === shot.elementId)
    ?? activating?.elements.find(canStillFire)
    ?? null;

  // Who the open activation is waiting on, as names rather than the ids the wire carries. Falls
  // back to the id when the roster does not know it, which is version skew rather than a normal
  // state - but printing nothing would be worse than printing something unfamiliar.
  const stillToChoose = snapshot.elementsStillToChoose.map(
    (id) => activating?.elements.find((element) => element.id === id)?.name ?? id,
  );

  return (
    <section className="panel" aria-label="Dirtside">
      <h2>{snapshot.name}</h2>
      {snapshot.concluded ? <p>This game was ended by {snapshot.concluded.concludedBy}.</p> : null}
      <GroundNextStep
        step={step}
        notice={{ text: message, isError: messageIsError }}
        action={
          step.primary === 'begin-turn' ? { label: 'Begin Turn', disabled: busy, onClick: () => void run(() => api.beginTurn(game), undefined, 'Turn opened.') }
            : step.primary === 'end-turn' ? { label: 'End Turn', disabled: busy, onClick: () => void run(() => api.endTurn(game), undefined, 'Turn ended.') }
              : step.primary === 'pass' && step.side ? { label: `${step.side} Passes`, disabled: busy, onClick: () => void run(() => api.pass(game, step.side as string), undefined, `${step.side} passed.`) }
                : step.primary === 'end-activation' && snapshot.canEndActivation ? { label: 'End Activation', disabled: busy, onClick: () => void run(() => api.endActivation(game), undefined, 'Activation ended.') }
                  : null
        }
      />
      {/* Open before the first turn, where the table checks them; folded after, one tap away, so they
          do not take the top of every turn (second playtest pass). The summary says how many are the
          app's guess or missing. */}
      <details className="game-numbers" key={snapshot.turnNumber === 0 ? 'setup' : 'play'} open={snapshot.turnNumber === 0}>
        <summary>
          This game's numbers
          {numbersNeedingAttention > 0 ? ` · ${numbersNeedingAttention} guessed or missing` : ''}
        </summary>
        {/*
          On every screen rather than only at the start: the composition moves every probability in
          the damage model, so a table settling an argument about a draw should be able to read what is
          in the bag without going back to whoever pressed Start Game.
        */}
        <p className={snapshot.chitPot?.isBuiltInDefaultGuess ? 'constraint-line warning' : 'constraint-line'}>
          Chit pot: {chitPotSummary(snapshot.chitPot)}
        </p>
        {/*
          Beside the pot, and for the same reason: a table arguing about a roll should be able to read
          which die the game thinks it is settling that roll with. The warning styling is on the case
          that ends in a refused shot, so the news arrives before the model is in somebody's hand.
        */}
        <p
          className={
            snapshot.profile && snapshot.profile.fireControl.length === 0
              ? 'constraint-line warning'
              : 'constraint-line'
          }
        >
          Die tables: {profileSummary(snapshot.profile)}
        </p>
        {/*
          Its own line, styled as the fallback pot is: the walk is the one profile entry the server
          fills in by itself, so a game playing it is told so rather than left to read a null.
        */}
        <p
          className={
            snapshot.profile && !snapshot.profile.firerWalk
              ? 'constraint-line warning'
              : 'constraint-line'
          }
        >
          Firer walk: {firerWalkSummary(snapshot.profile)}
        </p>
      </details>
      <GroundShare game={game} link={link} joinCode={snapshot.joinCode} />

      {/* One button highlighted - the one the next-step line names - and the rest off when the turn
          is not at their point (playtest M9: Begin Turn stayed highlighted mid-turn, and "X Goes
          First" stayed live after the choice was made). */}
      <div className="quick-actions">
        <button
          type="button"
          className={primaryWhen(step.primary === 'begin-turn')}
          disabled={busy || Boolean(snapshot.concluded) || !['NotStarted', 'TurnEnded'].includes(snapshot.phase)}
          onClick={() => void run(() => api.beginTurn(game), undefined, 'Turn opened.')}
        >
          Begin Turn
        </button>
        {snapshot.sides.map((side) => (
          <button
            key={`first-${side}`}
            className={primaryWhen(step.primary === 'choose-first')}
            type="button"
            disabled={busy || Boolean(snapshot.concluded) || snapshot.phase !== 'ChoosingFirstActivator'}
            onClick={() => void run(() => api.chooseFirstActivator(game, side, true), undefined, `${side} takes the first activation.`)}
          >
            {side} Goes First
          </button>
        ))}
        {snapshot.sides.map((side) => (
          <button
            key={`pass-${side}`}
            className={primaryWhen(step.primary === 'pass' && step.side === side)}
            type="button"
            disabled={busy || Boolean(snapshot.concluded) || snapshot.phase !== 'Activating' || Boolean(activating) || (Boolean(snapshot.activeSide) && snapshot.activeSide !== side)}
            onClick={() => void run(() => api.pass(game, side), undefined, `${side} passed.`)}
          >
            {side} Passes
          </button>
        ))}
        <button
          className={primaryWhen(step.primary === 'end-turn')}
          type="button"
          disabled={busy || Boolean(snapshot.concluded) || snapshot.phase !== 'Activating' || Boolean(activating)}
          onClick={() => void run(() => api.endTurn(game), undefined, 'Turn ended.')}
        >
          End Turn
        </button>
        {!snapshot.concluded ? <button className="ghost" type="button" disabled={busy} onClick={() => {
          if (window.confirm('End this game for everyone? Nothing more can be played in it.')) {
            void run(() => api.endGame(game, 'a device'), 'Game ended.');
          }
        }}>Finish Game</button> : null}
        <button className="ghost" type="button" disabled={busy} onClick={leave}>Leave Game</button>
      </div>

      {/* The activated platoon first, straight under the status, so its controls are not below the
          whole roster on a phone (playtest M10). */}
      {activating ? (
        <div className="card-module" aria-label="Activation">
          <span className="label module-title">{activating.name} is activated</span>
          <Explain topic="an activation">
            Each element takes one move and one combat action, in whichever order it likes, or
            neither. The activation cannot close until every element has said which - sitting out
            gives up its go for the whole turn.
          </Explain>
          {/*
            Who the activation is actually waiting on, by name.

            The server has computed this on every snapshot since Dirtside had a screen and nothing
            in either language read it, so a table learned it by asking each other across the table
            or by hovering a disabled button. The ids are turned into names here because the wire
            carries ids and nobody at a table calls a vehicle `alpha-2`.
          */}
          <p className="constraint-line" role="status" aria-live="polite">
            {stillToChoose.length === 0
              ? 'Every element has said what it is doing.'
              : `Waiting on: ${stillToChoose.join(', ')}.`}
          </p>
          {snapshot.opportunityWindow ? (
            <div role="group" aria-label="Opportunity fire">
              <p className="constraint-line">
                A move was seen. Each platoon below may give up its activation to fire on the mover, or
                let it go. The mover waits for the answers.
              </p>
              {snapshot.opportunityWindow.yetToAnswer.map((id) => {
                const name = snapshot.units.find((unit) => unit.id === id)?.name ?? id;
                return (
                  <div key={id} className="table-fields">
                    <span className="label">{name}</span>
                    <button type="button" disabled={busy || Boolean(snapshot.concluded)} aria-label={`Fire with ${name}`} onClick={() => void run(() => api.answerOpportunityFire(game, id))}>
                      Fire
                    </button>
                    <button type="button" className="ghost" disabled={busy || Boolean(snapshot.concluded)} aria-label={`Let it go ${name}`} onClick={() => void run(() => api.declineOpportunityFire(game, id))}>
                      Let It Go
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <fieldset aria-label="Seen by">
              <legend>The next move is seen by</legend>
              {enemies.map((unit) => (
                <label key={unit.id} title="By tape and eyeball. Tick nobody and no window opens.">
                  {unit.name}
                  <input
                    type="checkbox"
                    checked={watchers.includes(unit.id)}
                    onChange={(e) => setWatchers(e.target.checked
                      ? [...watchers, unit.id]
                      : watchers.filter((id) => id !== unit.id))}
                  />
                </label>
              ))}
            </fieldset>
          )}

          {activating.elements.filter((element) => !element.isDestroyed).map((element) => (
            <div key={element.id} className="table-fields">
              <span className="label">
                {element.name}
                {/* The one flag on this DTO that had no renderer. Beside the two it is built from,
                    so a reader can see that "has chosen" is not "has done both". */}
                {element.hasChosen ? '' : ' · still to choose'}
                {element.hasStoodDown ? ' · stood down' : ''}
                {element.hasMoved ? ' · moved' : ''}
                {element.hasTakenCombatAction ? ' · acted' : ''}
                {element.isDamaged ? ' · damaged' : ''}
                {element.isSystemsDown ? ' · systems down' : ''}
                {element.isImmobilised ? ' · immobilised' : ''}
                {element.movedOverHalf ? ' · moved far' : ''}
                {element.areaDefenceSensorsLive ? ' · sensors live' : ''}
                {/* What the tape may measure out to now. A DMG marker halves it, and the server has
                    already done the halving, so a damaged vehicle stops showing the movement it had
                    when it was whole - which is the number the player would otherwise work from. */}
                {element.isImmobilised ? '' : ` · move ${element.movement}`}
              </span>
              {/*
                Every button below carries the element's name in its `aria-label`.

                The visible label is the verb alone, which is right on screen because the name is in
                the `<span>` beside it - but that span is not attached to the buttons in any way a
                screen reader can follow, so on a two-platoon table the reader heard eight identical
                "Move" buttons with nothing to tell them apart. `ShipCard` already labels its
                per-row +/- controls this way; the pattern just was not carried to these screens.
              */}
              <button
                type="button"
                className="ghost"
                aria-label={`Move ${element.name}`}
                disabled={busy || Boolean(snapshot.concluded) || element.hasMoved || element.hasStoodDown || Boolean(element.isImmobilised)}
                title={element.isImmobilised
                  ? 'A Mobility chit took its tracks. It will never move again, though it may still fire.'
                  : element.hasStoodDown ? 'It sat this one out, so it is out for the turn.' : undefined}
                onClick={() => {
                  // Only the platoons that could still answer it: this is a question about this move.
                  const seenBy = watchers.filter((id) => enemies.some((unit) => unit.id === id));
                  void run(() => api.moveElement(game, element.id, shot.overHalf, seenBy));
                  setWatchers([]);
                }}
              >
                Move
              </button>
              <button
                type="button"
                className="ghost"
                aria-label={`Stand down ${element.name}`}
                disabled={busy || Boolean(snapshot.concluded) || element.hasMoved || element.hasTakenCombatAction || element.hasStoodDown}
                title="Sitting out gives up its go for the whole turn, so it cannot follow a move or a shot."
                onClick={() => void run(() => api.standDown(game, element.id))}
              >
                Stand Down
              </button>
              <button
                type="button"
                className="ghost"
                aria-label={`Area defence sensors ${element.areaDefenceSensorsLive ? 'off' : 'on'} for ${element.name}`}
                disabled={busy || Boolean(snapshot.concluded) || element.hasTakenCombatAction || element.hasStoodDown}
                title="Spends its one combat action, and buys interception for the rest of the turn."
                onClick={() => void run(() => api.setSensors(game, element.id, !element.areaDefenceSensorsLive))}
              >
                Sensors {element.areaDefenceSensorsLive ? 'Off' : 'On'}
              </button>
              {/*
                The other end of the Sensors button, and it always refuses.

                It is here because the refusal is the only honest thing this app can say about
                interception, and because without it the button above sells something a table can
                never collect: a combat action buys live sensors, live sensors buy the right to
                intercept, and nothing in this app can resolve an interception. That chain used to
                end in silence. Now it ends in a sentence naming the four rules nobody has written
                down - when a defender may declare, what is rolled and against what, what a success
                does to the shot, and whether an element may do it twice in a turn.

                Shown only once sensors are live, so it appears as the consequence of the purchase
                rather than as a permanently dead control on every vehicle.
              */}
              {element.areaDefenceSensorsLive ? (
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Intercept with ${element.name}`}
                  disabled={busy || Boolean(snapshot.concluded)}
                  title={element.canIntercept
                    ? 'Eligible to answer - and answering is refused: this app has no interception rules, and will say which are missing.'
                    : element.whyItCannotIntercept ?? undefined}
                  onClick={() => void run(() => api.intercept(game, activating.id, element.id))}
                >
                  Intercept
                </button>
              ) : null}
              {element.isSystemsDown || element.canRecoverSystems ? (
                <button
                  type="button"
                  className="ghost"
                  aria-label={`Recover systems on ${element.name}`}
                disabled={busy || Boolean(snapshot.concluded) || !element.canRecoverSystems}
                  title={element.canRecoverSystems
                    ? 'Spends its one combat action on getting the marker off. A miss can be tried again next activation.'
                    : element.whyItCannotRecoverSystems ?? undefined}
                  onClick={() => void run(() => api.recoverSystems(game, element.id))}
                >
                  Recover Systems
                </button>
              ) : null}
              <button
                type="button"
                className="ghost"
                aria-label={`Aim ${element.name}`}
                disabled={busy || Boolean(snapshot.concluded) || !canStillFire(element)}
                onClick={() => setShot((current) => ({ ...current, elementId: element.id, weapon: '' }))}
              >
                Aim This One
              </button>
              {/*
                The server's written refusal, as text rather than only as a tooltip.

                A `title` on a disabled button reaches a mouse and nothing else: a disabled control is
                not in the tab order and is not hoverable by keyboard, so the reason a player most
                needs - why this button will not work - was the one thing they could not get at.
                `End Activation` below already renders its reason as visible text; this is the same
                pattern applied to its neighbours.
              */}
              {element.isSystemsDown && !element.canRecoverSystems && element.whyItCannotRecoverSystems ? (
                <p className="constraint-line">{element.name}: {element.whyItCannotRecoverSystems}</p>
              ) : null}
              {element.isImmobilised ? (
                <p className="constraint-line">
                  {element.name}: a Mobility chit took its tracks. It will never move again, though it
                  may still fire.
                </p>
              ) : null}
            </div>
          ))}

          <label title="Measured with a tape at the table, so it is answered rather than worked out.">
            That move covers over half its movement
            <input
              type="checkbox"
              checked={shot.overHalf}
              onChange={(event) => setShot((current) => ({ ...current, overHalf: event.target.checked }))}
            />
          </label>

          <span className="label module-title">Direct fire</span>
          <Explain topic="a refused shot">
            A shot at something an earlier shot destroyed is refused, and costs nothing: the element
            keeps its shot for something still in the fight.
          </Explain>
          <div className="table-fields">
            <label>
              Firing element
              <select
                value={firing?.id ?? ''}
                onChange={(event) => setShot((current) => ({ ...current, elementId: event.target.value }))}
              >
                {activating.elements.filter(canStillFire).map((element) => (
                  <option key={element.id} value={element.id}>{element.name}</option>
                ))}
              </select>
            </label>
            <label>
              Weapon
              <select
                value={shot.weapon || firing?.weapons[0] || ''}
                onChange={(event) => setShot((current) => ({ ...current, weapon: event.target.value }))}
              >
                {(firing?.weapons ?? []).map((weapon) => (
                  <option key={weapon} value={weapon}>{weapon}</option>
                ))}
              </select>
            </label>
            <label>
              Target platoon
              <select
                value={targetUnit?.id ?? ''}
                onChange={(event) => setShot((current) => ({
                  ...current,
                  targetUnitId: event.target.value,
                  targetElementId: '',
                }))}
              >
                {enemies.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
              </select>
            </label>
            <label>
              Target element
              <select
                value={shot.targetElementId || targetUnit?.elements.find((e) => !e.isDestroyed)?.id || ''}
                onChange={(event) => setShot((current) => ({ ...current, targetElementId: event.target.value }))}
              >
                {(targetUnit?.elements ?? []).filter((element) => !element.isDestroyed).map((element) => (
                  <option key={element.id} value={element.id}>{element.name}</option>
                ))}
              </select>
            </label>
            <label title="The band the tape says the shot falls in.">
              Measured band
              <select
                value={shot.measuredBand}
                onChange={(event) => setShot((current) => ({ ...current, measuredBand: event.target.value }))}
              >
                {bands.map((band) => <option key={band} value={band}>{band}</option>)}
              </select>
            </label>
            {/*
              Declared per shot, beside the band, because it is the same kind of judgement: whether
              that vehicle is hull down *from here* is settled by two people looking across a table,
              not by a property of the vehicle. The engine has had the die-shift rule all along and
              nothing could reach it - there was no field on any contract, so every target in every
              game was in the open.
            */}
            <label title="What the target is doing about being shot at, as you see it from here. What each posture is worth comes off your own rulebook, on this game's die tables.">
              Target posture
              <select
                value={shot.targetPosture}
                onChange={(event) => setShot((current) => ({ ...current, targetPosture: event.target.value }))}
              >
                <option value="None">In the open</option>
                {postures.map((posture) => <option key={posture} value={posture}>{wordsFor(posture)}</option>)}
              </select>
            </label>
            <label title="Declared with the shot, and binding. The shot is penalised as if it had already moved; without it, the element is refused a move over half afterwards.">
              Will move over half its movement after firing
              <input
                type="checkbox"
                checked={shot.willMoveOverHalf}
                onChange={(event) => setShot((current) => ({ ...current, willMoveOverHalf: event.target.checked }))}
              />
            </label>
          </div>
          <div className="quick-actions">
            <button
              type="button"
              disabled={busy || Boolean(snapshot.concluded) || !firing || !targetUnit}
              onClick={() => void run(() => api.fire(game, {
                elementId: firing?.id ?? '',
                weapon: shot.weapon || firing?.weapons[0] || '',
                targetUnitId: targetUnit?.id ?? '',
                targetElementId:
                  shot.targetElementId
                  || targetUnit?.elements.find((element) => !element.isDestroyed)?.id
                  || '',
                measuredBand: shot.measuredBand,
                targetPosture: shot.targetPosture,
                willMoveOverHalf: shot.willMoveOverHalf,
              }))}
            >
              Fire
            </button>
            <button
              type="button"
              className={primaryWhen(snapshot.canEndActivation)}
              disabled={busy || Boolean(snapshot.concluded) || !snapshot.canEndActivation}
              title={snapshot.whyActivationCannotEnd ?? undefined}
              onClick={() => void run(() => api.endActivation(game), undefined, 'Activation ended.')}
            >
              End Activation
            </button>
          </div>
          {!snapshot.canEndActivation && snapshot.whyActivationCannotEnd ? (
            <p className="constraint-line">{snapshot.whyActivationCannotEnd}</p>
          ) : null}

          {activating.kind === 'DismountedInfantry' ? (
            <DirtsideFirefightPanel game={game} snapshot={snapshot} firing={activating} busy={busy} run={run} />
          ) : null}

          <DirtsideAssaultPanel game={game} snapshot={snapshot} activating={activating} busy={busy} run={run} />
        </div>
      ) : null}

      <div className="card-module" aria-label="Platoons">
        <span className="label module-title">Platoons</span>
        {snapshot.units.length === 0 ? (
          <p className="constraint-line">Nothing on the table yet.</p>
        ) : null}
        {snapshot.units.map((unit) => (
          <PlatoonCard
            key={unit.id}
            unit={unit}
            isActivating={unit.id === snapshot.activatingUnitId}
            waitingOnAnother={Boolean(snapshot.activatingUnitId) && unit.id !== snapshot.activatingUnitId}
            busy={busy}
            rosterOpen={snapshot.turnNumber === 0 && !snapshot.concluded}
            onEdit={() => {
              setEditingPlatoonId(unit.id);
              setPlatoonForm({ name: unit.name, side: unit.side, kind: unit.kind, isCybertank: unit.isCybertank, qualityDie: unit.qualityDie ?? '', leadershipValue: unit.leadershipValue == null ? '' : String(unit.leadershipValue) });
              const grouped = new Map<string, typeof unit.elements>();
              unit.elements.forEach((element) => {
                const baseName = element.name.replace(/ \d+$/, '');
                grouped.set(baseName, [...(grouped.get(baseName) ?? []), element]);
              });
              setCards([...grouped.entries()].map(([name, elements]) => {
                const first = elements[0];
                if (!first) return newElementCard();
                return { copies: elements.length, name, fireControl: 'Basic', signature: 0, armourValue: 0, movement: first.movement, hasBackupSystems: first.hasBackupSystems ?? false, assaultChits: first.assaultChits == null ? '' : String(first.assaultChits), killThreshold: first.killThreshold == null ? '' : String(first.killThreshold), weapons: first.weapons.length > 0 ? first.weapons.map((weaponName) => ({ ...newWeaponCard(), name: weaponName })) : [newWeaponCard()] };
              }));
            }}
            onRemove={() => window.confirm(`Remove ${unit.name} from the table?`) && void run(() => api.removePlatoon(game, unit.id), `${unit.name} removed.`)}
            onActivate={() => void run(() => api.beginActivation(game, unit.side, unit.id), undefined, `${unit.name} activated.`)}
          />
        ))}
      </div>

      <DirtsideNervePanel game={game} snapshot={snapshot} busy={busy} run={run} />

      {/* The roster closes at the first turn: the server rebuilds the session from it, so a platoon
          added later would restart the game from nothing, and it refuses. */}
      {snapshot.turnNumber === 0 && !snapshot.concluded ? (
        <div className="card-module" aria-label="Add platoon">
          <span className="label module-title">Add a platoon</span>
          <Explain topic="a record card">
            Every number here comes off your own record card. Signature runs 1 for the largest down to
            5 for the smallest. A weapon on a fixed mount can be fired before moving, never after.
          </Explain>
          <div className="table-fields">
            <label>Name<input value={platoonForm.name} readOnly={editingPlatoonId !== null} onChange={(e) => setPlatoonForm({ ...platoonForm, name: e.target.value })} /></label>
            <label>Side<input value={platoonForm.side} readOnly={editingPlatoonId !== null} onChange={(e) => setPlatoonForm({ ...platoonForm, side: e.target.value })} /></label>
            <label>
              Kind
              <select value={platoonForm.kind} onChange={(e) => setPlatoonForm({ ...platoonForm, kind: e.target.value })}>
                <option value="Armour">Armour</option>
                <option value="DismountedInfantry">Dismounted infantry</option>
              </select>
            </label>
            <label title="A cybertank carries no confidence marker at all, so nothing about morale applies to it.">
              Cybertank
              <input type="checkbox" checked={platoonForm.isCybertank} onChange={(e) => setPlatoonForm({ ...platoonForm, isCybertank: e.target.checked })} />
            </label>
          </div>
          <span className="label">The element cards, off your own sheets</span>
          <Explain topic="element cards">
            One card for each kind of element in the platoon. Every number opens at zero, which means
            nobody has entered it; this app carries no stat blocks.
          </Explain>
          <DirtsideElementCards cards={cards} onChange={setCards} />
          <span className="label">Close assault, off the card</span>
          <Explain topic="close assault numbers">
            Leave any of these blank when the card does not give it. The platoon can still move and
            shoot; it just cannot launch or receive a close assault until they are filled in.
          </Explain>
          <div className="table-fields">
            <label title="The die on the command marker.">
              Quality die
              <select value={platoonForm.qualityDie} onChange={(e) => setPlatoonForm({ ...platoonForm, qualityDie: e.target.value })}>
                <option value="">Not given</option>
                {qualityDice.map((die) => <option key={die} value={die}>{die}</option>)}
              </select>
            </label>
            {/*
              The numbers this game's own profile says are Leadership Values. This was a number box
              clamped to 0-9, which was a bound the app had put on a card without anybody entering it;
              it also let 99 and -4 through to a server that stored them, because the clamp was HTML
              and the server checked nothing.
            */}
            <label title={leadershipValuesSummary(snapshot.profile)}>
              Leadership value
              <select
                value={platoonForm.leadershipValue}
                disabled={leadershipValues.length === 0}
                onChange={(e) => setPlatoonForm({ ...platoonForm, leadershipValue: e.target.value })}
              >
                <option value="">Not given</option>
                {leadershipValues.map((value) => <option key={value} value={String(value)}>{value}</option>)}
              </select>
            </label>
          </div>
          <button
            type="button"
            disabled={busy || Boolean(snapshot.concluded)}
            onClick={() => {
              const leadershipValue = optionalWholeNumber(platoonForm.leadershipValue, 0, 9);
              const payload = {
                id: editingPlatoonId ?? newId(),
                name: platoonForm.name,
                side: platoonForm.side,
                kind: platoonForm.kind,
                isCybertank: platoonForm.isCybertank,
                ...(platoonForm.qualityDie ? { qualityDie: platoonForm.qualityDie } : {}),
                ...(leadershipValue === undefined ? {} : { leadershipValue }),
                elements: toElementInputs(cards, newId),
              };
              void run(async () => {
                const next = await (editingPlatoonId ? api.replacePlatoon(game, editingPlatoonId, payload) : api.addPlatoon(game, payload));
                setEditingPlatoonId(null);
                setPlatoonForm({ name: 'Alpha Troop', side: 'blue', kind: 'Armour', isCybertank: false, qualityDie: '', leadershipValue: '' });
                setCards([newElementCard()]);
                return next;
              }, editingPlatoonId ? `${platoonForm.name} updated.` : `${platoonForm.name} joined ${platoonForm.side}.`);
            }}
          >
            {editingPlatoonId ? 'Save Platoon' : 'Add Platoon'}
          </button>
          {editingPlatoonId ? <button className="ghost" type="button" disabled={busy} onClick={() => { setEditingPlatoonId(null); setPlatoonForm({ name: 'Alpha Troop', side: 'blue', kind: 'Armour', isCybertank: false, qualityDie: '', leadershipValue: '' }); setCards([newElementCard()]); }}>Cancel Edit</button> : null}
        </div>
      ) : null}

      <div className="card-module" aria-label="Battle log">
        <span className="label module-title">Battle log</span>
        <GroundLog log={snapshot.log} logStart={snapshot.logStart} ordered />
      </div>
    </section>
  );
}

function PlatoonCard({ unit, isActivating, waitingOnAnother = false, busy, onActivate, rosterOpen, onEdit, onRemove }: {
  unit: DirtsidePlatoonState;
  isActivating: boolean;
  /** Another platoon's activation is open. Said once, by the next-step line, not on every row. */
  waitingOnAnother?: boolean;
  busy: boolean;
  onActivate: () => void;
  rosterOpen: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  return (
    <div className="table-fields">
      <span className="label">
        {unit.name} · {unit.side}
        {unit.isCybertank ? ' · cybertank' : ` · ${unit.confidence}`}
        {unit.isUnderFire ? ' · under fire' : ''}
        {unit.isDisorganised ? ' · disorganised' : ''}
        {unit.hasActivated ? ' · gone' : ''}
      </span>
      <span className="constraint-line">
        {unit.elements.map((element) => describe(element)).join(' · ')}
      </span>
      <button
        type="button"
        aria-label={`${isActivating ? 'Activated' : 'Activate'} ${unit.name}`}
        disabled={busy || !unit.canActivate || isActivating}
        title={unit.whyItCannotActivate ?? undefined}
        onClick={onActivate}
      >
        {isActivating ? 'Activated' : 'Activate'}
      </button>
      {rosterOpen ? <>
        <button className="ghost" type="button" disabled={busy} aria-label={`Edit ${unit.name}`} onClick={onEdit}>Edit</button>
        <button className="ghost" type="button" disabled={busy} aria-label={`Remove ${unit.name}`} onClick={onRemove}>Remove</button>
      </> : null}
      {/* The refusal as text, not only as a tooltip on a control a keyboard cannot reach. */}
      {!unit.canActivate && !isActivating && !waitingOnAnother && !unit.hasActivated && unit.whyItCannotActivate ? (
        <p className="constraint-line">{unit.whyItCannotActivate}</p>
      ) : null}
    </div>
  );
}

function describe(element: DirtsideElementState) {
  if (element.isDestroyed) {
    return `${element.name}: out`;
  }

  const marks = [
    element.isDamaged ? 'damaged' : null,
    element.isSystemsDown ? 'systems down' : null,
    element.isImmobilised ? 'immobilised' : null,
    element.areaDefenceSensorsLive ? 'sensors live' : null,
  ].filter(Boolean);
  return `${element.name}${marks.length ? `: ${marks.join(', ')}` : ''}`;
}
