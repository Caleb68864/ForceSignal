/**
 * The StarGrunt screen: one device, passed around the table.
 *
 * Nothing here decides whether an action is allowed. Every disabled button and every reason beside
 * it comes off the snapshot, from the same checks the server enforces - which is the rule the Full
 * Thrust side paid for twice.
 *
 * The app holds no positions and computes no line of sight. Range and cover are declared per shot,
 * because that is how the game is played: with a tape measure and an eyeball.
 */

import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { starGruntGameKey } from '../../constants.ts';
import { ApiRequestError, newId, readStored, writeStorage } from '../../lib/api.ts';
import { fromForceFile, toForceFile } from '../../lib/forceIo.ts';
import { downloadText, wholeNumberFrom } from '../../lib/format.ts';
// The ladder the API accepts, not this screen's idea of it. See groundVocabulary.ts.
import { qualityLadder as ladder, wordsFor } from '../../lib/groundVocabulary.ts';
import { leadershipValuesOf, leadershipValuesSummary } from '../../lib/leadershipValues.ts';
import { normalizeGameHandle } from '../../lib/normalize.ts';
import { newestLogEntry } from '../../lib/newestLogEntry.ts';
import { possessive } from '../../lib/possessive.ts';
import { useGroundLive } from '../../lib/groundLive.ts';
import type { GroundStatus } from '../../lib/screen.ts';
import * as api from '../../lib/starGruntApi.ts';
import type { StarGruntProfileDraft } from '../../lib/starGruntProfile.ts';
import {
  listGroundProfiles,
  saveGroundProfile,
  forgetGroundProfile,
  starGruntDraftFrom,
  starGruntDraftFromProfile,
} from '../../lib/groundProfileStore.ts';
import {
  pastEffectiveRange,
  emptyStarGruntProfileDraft,
  starGruntProfileIsEmpty,
  starGruntProfileSummary,
  toStarGruntProfileInput,
  visibleBandRows,
} from '../../lib/starGruntProfile.ts';
import type { GameHandle, StarGruntRulesProfile, StarGruntSnapshot, StarGruntUnit } from '../../types.ts';
import { useScrollRestore } from './useScrollRestore.ts';
import { GroundLog } from './GroundLog.tsx';
import { GroundNextStep, primaryWhen } from './GroundNextStep.tsx';
import { groundNextStep } from '../../lib/groundNextStep.ts';
import { GroundJoin, GroundShare } from './GroundShare.tsx';
import { Explain } from './Explain.tsx';
import { GroundSetupBoard } from './GroundSetupBoard.tsx';
import { GroundSidePicker } from './GroundSidePicker.tsx';
import { useGroundSide } from './useGroundSide.ts';
import { useGroundSheet } from './useGroundSheet.ts';
import type { GroundSheetProps } from './useGroundSheet.ts';
import type { MenuCloseOptions } from './GroundMenu.tsx';
import { sideWords } from '../../lib/groundSide.ts';
import { ActivationScreen, ActionForm } from './ActivationScreen.tsx';
import { GroundTabs } from './GroundTabs.tsx';
import { debriefFromStarGrunt, logExportName, logExportText } from './groundDebrief.ts';

const GroundMenu = lazy(() => import('./GroundMenu.tsx').then((m) => ({ default: m.GroundMenu })));
const GroundDebriefScreen = lazy(() =>
  import('./GroundDebriefScreen.tsx').then((m) => ({ default: m.GroundDebriefScreen })),
);
const covers = ['None', 'Soft', 'Hard'];
// Only the actions that are pure declarations live here. Anything that rolls or names another unit
// - firing, shaking off suppression, rallying, reorganising - has a command and a button of its own,
// because this route carries no die source and no second unit.
const unarmedActions = ['Move', 'Dash', 'Observe', 'Communicate', 'GoInPosition'];
const commandLadder = ['Squad', 'Platoon', 'Company', 'Battalion', 'Regiment'];

/** Where a command level sits on the ladder, for deciding who may rally whom. */
function commandRank(level: string) {
  const rank = commandLadder.indexOf(level);
  return rank < 0 ? 0 : rank;
}

type UnitForm = {
  name: string;
  side: string;
  qualityDie: number;
  leadershipValue: number;
  figures: number;
  armourDie: number;
  weaponName: string;
  impactDie: number;
  fatigue: string;
  level: string;
};

type ShotForm = {
  targetId: string;
  weaponName: string;
  firepowerDie: number;
  supportWeapons: string[];
  distanceInches: number;
  cover: string;
  inPosition: boolean;
};

/**
 * What the three forms on this screen open on, hoisted out of the component so the content policy
 * can be held to by a test rather than by a caption.
 *
 * `lib/contentPolicy.test.ts` walks these. It could not before - they were `useState` seeds inside
 * the component and nothing outside could see them - and that gap is why an add-a-squad panel
 * captioned "No stats are supplied here" opened on a whole record card.
 *
 * Zero is this screen's spelling of "not entered", the same as the ship form's. Every die select
 * carries an unentered option so a form that has been filled in nowhere does not *look* filled in,
 * and the server refuses a die that is not on the ladder rather than choosing one.
 */
export const newUnitForm: UnitForm = {
  name: 'Alpha Squad',
  side: 'blue',
  qualityDie: 0,
  leadershipValue: 0,
  figures: 0,
  armourDie: 0,
  weaponName: 'Rifles',
  impactDie: 0,
  fatigue: 'Fresh',
  level: 'Squad',
};

/** What the fire panel opens on. The firepower die is off the player's own table, not this one. */
export const newShotForm: ShotForm = {
  targetId: '',
  weaponName: '',
  firepowerDie: 0,
  supportWeapons: [],
  distanceInches: 0,
  cover: 'None',
  inPosition: false,
};

/** What the close-assault panel opens on. */
export const newAssaultForm = {
  defenderId: '',
  terror: false,
  // Counted on the table rather than read off a rulebook: how many figures paired off, and how
  // many went down. Neither has a meaningful zero - the engine refuses an assault of no pairs and
  // a settle-up with nobody down - so these are the two exemptions this screen argues for.
  pairs: 1,
  threatLevel: 0,
  attackerShift: 0,
  defenderShift: 0,
  downed: 1,
  wonTheAssault: true,
  // Blank rather than typical. These started life as the published bands, which is the same
  // mistake as writing them into the engine - a default that happens to be somebody's numbers is
  // still those numbers, shipped.
  deadUpTo: 0,
  woundedUpTo: 0,
  // The die those two bands are read against. It was not on this form at all and the engine threw
  // a D6 regardless, so a table whose chart is written for a D10 had its top band made unreachable.
  fateDie: 0,
  // Unticked until the table says the defenders are in cover. Opening ticked meant a melee against
  // men in the open was fought with their cover bonus unless somebody noticed the box (second
  // playtest pass); like the power-armour flags below, it is a fact about the figures on the table.
  defendersInCover: false,
  // Whether the men on each side are in power armour, which doubles a melee score after the roll.
  // The contract carried these, `StarGruntGameService` passed them, and `CloseAssault.Fight`
  // applies them - and this screen, the only caller of `fightMelee` anywhere, sent a literal false
  // for both. So a table fielding power-armoured troopers fought every melee at half strength and
  // nothing on screen said the option existed.
  //
  // False is the right opening value and is not a content-policy default: it is "these men are not
  // in power armour", which is a fact about the figures on the table rather than a number off
  // anybody's card - the same argument `defendersInCover` and `terror` already make.
  attackerPowerArmour: false,
  defenderPowerArmour: false,
};

/**
 * The threat level the confidence and reaction tests open on.
 *
 * The caption beside this control has always said "the threat level is the one your own table gives
 * the event", and the control opened on 2 - so the app supplied one anyway, and a player who took a
 * test without touching it tested against a number off nobody's table.
 */
export const newThreatLevel = 0;

/** The threat levels a player may pick, with the unentered one this app opens on. */
const threatLevels = [0, 1, 2, 3, 4, 5, 6];

/**
 * What a die select says before anybody has picked one.
 *
 * Blanking a form is only half of it. A `<select>` holding a value none of its options carry shows
 * whichever option happens to be first, so a quality select seeded at zero over a ladder of
 * 4 to 12 would read "D4" while sending nothing - the form would look filled in and be empty, which
 * is worse than the number it replaced. So "not entered" is a value the control can actually hold.
 */
const unentered = 0;

export function StarGruntView({
  onStatus,
  menuOpen,
  onCloseMenu,
  onHome,
  sheet: sheetProp,
  onOpenSheet,
  onCloseSheet,
  sheetCovered,
}: {
  onStatus?: (status: GroundStatus | null) => void;
  menuOpen?: boolean;
  onCloseMenu?: (options?: MenuCloseOptions) => void;
  onHome?: () => void;
} & GroundSheetProps = {}) {
  // The game this device started, kept across a refresh. Read back on mount below.
  const [handle, setHandle] = useState<GameHandle | null>(() => readStored(starGruntGameKey, normalizeGameHandle));
  const [snapshot, setSnapshot] = useState<StarGruntSnapshot | null>(null);
  const [message, setMessage] = useState('Start a game to begin.');
  const [messageIsError, setMessageIsError] = useState(false);
  const [busy, setBusy] = useState(false);
  // The ref is what actually stops a double tap: two clicks in the same frame both read the old
  // state, and `disabled={busy}` only takes effect after the re-render.
  const busyRef = useRef(false);
  const [gameName, setGameName] = useState('');
  const [savedProfiles, setSavedProfiles] = useState(() => listGroundProfiles('stargrunt'));
  const [selectedSaved, setSelectedSaved] = useState('');
  const [savedName, setSavedName] = useState('');
  const {
    sheet,
    open: openSheet,
    close: closeSheet,
  } = useGroundSheet(['numbers', 'forces', 'device'] as const, {
    sheet: sheetProp,
    onOpenSheet,
    onCloseSheet,
  });
  const seededFor = useRef<'numbers' | null>(null);
  const [unitForm, setUnitForm] = useState<UnitForm>(newUnitForm);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [importSide, setImportSide] = useState('blue');
  // Read off the player's own threat table, which this app does not ship.
  const [threatLevel, setThreatLevel] = useState(newThreatLevel);
  const [assault, setAssault] = useState(newAssaultForm);
  const [shot, setShot] = useState<ShotForm>(newShotForm);
  const [activation, setActivation] = useState({
    unitId: snapshot?.activatingUnitId ?? null,
    form: 'actions',
    refusal: null as string | null,
  });
  const [gameTab, setGameTab] = useState('roster');
  const currentActivationUnitId = snapshot?.activatingUnitId ?? null;
  if (activation.unitId !== currentActivationUnitId) {
    setActivation({ unitId: currentActivationUnitId, form: 'actions', refusal: null });
  }
  const activationForm = activation.unitId === currentActivationUnitId ? activation.form : 'actions';
  const refusal = activation.unitId === currentActivationUnitId ? activation.refusal : null;
  const setActivationForm = (form: string) =>
    setActivation((current) => ({
      unitId: currentActivationUnitId,
      form,
      refusal: current.unitId === currentActivationUnitId ? current.refusal : null,
    }));
  const setRefusal = (message: string | null) =>
    setActivation((current) => ({
      unitId: currentActivationUnitId,
      form: current.unitId === currentActivationUnitId ? current.form : 'actions',
      refusal: message,
    }));
  // The range table off the user's own rulebook. Starts empty and stays empty unless they read it
  // in. There is no fallback behind it - a shot that needs an entry nobody made is refused, naming
  // it - which is why the form says so rather than letting them find out mid-firefight.
  const [profile, setProfile] = useState<StarGruntProfileDraft>(emptyStarGruntProfileDraft);
  useEffect(() => {
    if (sheet === 'numbers' && snapshot && seededFor.current !== 'numbers') {
      setProfile(starGruntDraftFromProfile(snapshot.profile));
      seededFor.current = 'numbers';
    } else if (sheet !== 'numbers') {
      seededFor.current = null;
    }
  }, [sheet, snapshot]);

  /**
   * Whether a threat level has been picked. "Not entered" used to roll as threat 0 and dropped a unit
   * two rungs (playtest M8); a number nobody entered is refused here, as everywhere else in the app.
   */
  function threatEntered() {
    if (threatLevel !== unentered) {
      return true;
    }

    setMessage('Pick a threat level first: the one your own table gives the event.');
    setMessageIsError(true);
    return false;
  }

  /** Sets one of the range table's plain numbers, keeping whatever was typed as typed. */
  function setProfileNumber(
    field:
      | 'effectiveBands'
      | 'softCoverShift'
      | 'hardCoverShift'
      | 'inPositionShift'
      | 'meleeCoverShift'
      | 'lowestLeadershipValue'
      | 'highestLeadershipValue',
    text: string,
  ) {
    setProfile((current) => ({ ...current, [field]: text }));
  }

  /** Sets one row of one of the range table's two tables, or clears it. */
  function setProfileRow(table: 'bandInches' | 'rangeDice', key: string, text: string) {
    setProfile((current) => ({ ...current, [table]: { ...current[table], [key]: text } }));
  }

  function say(text: string) {
    setRefusal(null);
    setMessage(text);
    setMessageIsError(false);
  }

  function fail(error: unknown) {
    // A refusal is the server's sentence, shown as written rather than reworded here.
    const text = error instanceof ApiRequestError ? error.message : 'That did not work.';
    setRefusal(text);
    setMessage(text);
    setMessageIsError(true);
  }

  /**
   * Runs a command and keeps whatever the server said about it, refusing to start a second while
   * the first is still going.
   *
   * The status line shows `note` when there is one, otherwise what the command logged, otherwise
   * nothing. It used to be written only when there was a note, and Fire has none - so a refused
   * shot's alert stayed up, still marked as an alert, over the shot that then went through.
   */
  async function run(work: () => Promise<StarGruntSnapshot>, note?: string): Promise<boolean> {
    if (busyRef.current) {
      return false;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const before = snapshot;
      const next = await work();
      setSnapshot(next);
      say(note ?? newestLogEntry(before, next) ?? '');
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const [sideChoice, setSideChoice] = useGroundSide('stargrunt', handle?.gameId ?? null, snapshot?.sides ?? []);

  /** Opens a game started on another device, from its game code. */
  async function join(joining: GameHandle) {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const joined = await api.readGame(joining);
      writeStorage(starGruntGameKey, joining);
      setHandle(joining);
      setSnapshot(joined);
      say(`Joined ${joined.name}.`);
    } catch (error) {
      setMessage(
        error instanceof ApiRequestError && [401, 403, 404].includes(error.status)
          ? 'That game code does not open a game on this server.'
          : error instanceof ApiRequestError
            ? error.message
            : 'That did not work.',
      );
      setMessageIsError(true);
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
      fail(
        error instanceof ApiRequestError && error.status === 404
          ? new Error('That room code does not open a game on this server.')
          : error,
      );
    }
  }

  async function start() {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    try {
      const chosen = savedProfiles.find((item) => item.name === selectedSaved);
      const initial = chosen
        ? toStarGruntProfileInput(starGruntDraftFrom(chosen.values) ?? emptyStarGruntProfileDraft())
        : null;
      const created = initial ? await api.createGame(gameName, initial) : await api.createGame(gameName);
      const next = { gameId: created.gameId, token: created.token };
      writeStorage(starGruntGameKey, next);
      setHandle(next);
      setSnapshot(created.snapshot);
      setProfile(starGruntDraftFromProfile(created.snapshot.profile));
      say(`Started ${created.snapshot.name}. Open the cards to set it up.`);
    } catch (error) {
      fail(error);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  function forgetCurrentGame() {
    localStorage.removeItem(starGruntGameKey);
    setHandle(null);
    setSnapshot(null);
    say('Start a game to begin.');
  }

  function leave() {
    if (
      window.confirm('Leave this game on this device? It stays on the server, but this device will not find it again.')
    ) {
      forgetCurrentGame();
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
  useEffect(() => {
    if (editingUnitId && !snapshot?.units.some((unit) => unit.id === editingUnitId)) {
      setEditingUnitId(null);
      setUnitForm(newUnitForm);
    }
  }, [editingUnitId, snapshot]);
  const followChange = useCallback(
    (version: number | null) => {
      if (!handle || (version !== null && version <= shownVersion.current)) {
        return;
      }

      api
        .readGame(handle)
        .then((next) => {
          if (next.version > shownVersion.current) {
            shownVersion.current = next.version;
            setSnapshot(next);
          }
        })
        .catch((error: unknown) => console.warn('[ForceSignal] could not read the ground game after a push', error));
    },
    [handle],
  );
  const link = useGroundLive('stargrunt', snapshot ? handle : null, followChange);
  useScrollRestore('forcesignal.ground-scroll.stargrunt', snapshot !== null);
  const onStatusRef = useRef(onStatus);
  onStatusRef.current = onStatus;
  useEffect(() => {
    onStatusRef.current?.(
      handle && snapshot
        ? {
            system: 'stargrunt',
            handle,
            name: snapshot.name,
            joinCode: snapshot.joinCode ?? null,
            turnNumber: snapshot.turnNumber,
            phase: snapshot.phase,
            concluded: Boolean(snapshot.concluded),
            link,
          }
        : null,
    );
  }, [handle, snapshot, link]);

  // A stored game is reopened on mount. One the server no longer has, or no longer lets this
  // device into, is forgotten rather than left to fail every action.
  useEffect(() => {
    if (!handle || snapshot) {
      return;
    }

    let cancelled = false;
    api
      .readGame(handle)
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setMessage(`Reopened ${next.name}.`);
          setMessageIsError(false);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) {
          return;
        }

        if (error instanceof ApiRequestError && [401, 403, 404].includes(error.status)) {
          localStorage.removeItem(starGruntGameKey);
          setHandle(null);
          setMessage('The game this device last played is no longer available. Start a new one.');
        } else {
          setMessage(error instanceof ApiRequestError ? error.message : 'That did not work.');
        }
        setMessageIsError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [handle, snapshot]);

  if (!handle || !snapshot) {
    return (
      <section className="stargrunt card-module" aria-label="StarGrunt setup">
        <span className="label module-title">StarGrunt II</span>
        <p className="constraint-line">
          Infantry scale. No seats: the game is the table's, and any device given its game code plays it. Bring your own
          rules: every die below is one you read off your own record card.
        </p>
        {handle ? null : (
          <GroundJoin
            busy={busy}
            onJoin={(joining) => void join(joining)}
            onJoinByCode={(code) => void joinByCode(code)}
          />
        )}
        <span className="label module-title">Start a new game</span>
        <label>
          Game name
          <input value={gameName} onChange={(event) => setGameName(event.target.value)} />
        </label>
        {savedProfiles.length ? (
          <label>
            Saved numbers
            <select value={selectedSaved} onChange={(event) => setSelectedSaved(event.target.value)}>
              <option value="">None - enter them on the board</option>
              {savedProfiles.map((item) => (
                <option key={item.name} value={item.name}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <button type="button" disabled={busy || Boolean(handle)} onClick={start}>
          {handle ? 'Reopening last game...' : 'Start Game'}
        </button>
        {handle ? (
          <button className="ghost" type="button" onClick={leave}>
            Forget Last Game
          </button>
        ) : null}
        <p
          className={messageIsError ? 'constraint-line ground-status error' : 'constraint-line ground-status'}
          aria-live="polite"
          role={messageIsError ? 'alert' : undefined}
        >
          {message}
        </p>
      </section>
    );
  }

  const game = handle;
  const activating = snapshot.units.find((unit) => unit.id === snapshot.activatingUnitId);
  const step = groundNextStep(
    {
      concluded: snapshot.concluded,
      turnNumber: snapshot.turnNumber,
      phase: snapshot.phase,
      sides: snapshot.sides,
      activeSide: snapshot.activeSide,
      activatingSide: activating?.side ?? null,
      activatingName: activating?.name ?? null,
      firstActivationChooser: snapshot.firstActivationChooser,
      unitCount: snapshot.units.length,
      units: snapshot.units.map((unit) => ({
        side: unit.side,
        canActivate: unit.canActivate,
        hasActivated: unit.hasActivated,
        isOut: unit.figuresAlive <= 0,
      })),
    },
    'unit',
    sideChoice,
  );
  const displayStep = { ...step, you: !snapshot.concluded && step.yourMove ? `Your move. ${step.you}` : step.you };
  const canPlay = snapshot.units.length >= 2 && snapshot.sides.length === 2 && !snapshot.concluded;
  // The server refuses new units once the first turn has begun (`StarGruntGame.WithUnit`).
  const rosterOpen = snapshot.turnNumber === 0 && !snapshot.concluded;
  const deviceSide = sideWords(sideChoice);
  const debrief = debriefFromStarGrunt(snapshot);
  const menu = menuOpen ? (
    <Suspense fallback={null}>
      <GroundMenu
        roomCode={snapshot.joinCode ?? null}
        you={`This phone plays ${deviceSide}`}
        concluded={Boolean(snapshot.concluded)}
        busy={busy}
        onSaveSnapshot={() => {
          const slug =
            snapshot.name
              .trim()
              .toLowerCase()
              .replace(/[^a-z0-9]+/g, '-')
              .replace(/^-|-$/g, '') || 'ground-game';
          downloadText(`${slug}-snapshot.json`, 'application/json', JSON.stringify(snapshot, null, 2));
        }}
        onExportLog={() => downloadText(logExportName(debrief), 'text/plain', logExportText(debrief))}
        onEndGame={() => void run(() => api.endGame(game, 'a device'), 'Game ended.')}
        onLeave={() => {
          forgetCurrentGame();
          if (onHome) onHome();
          else onCloseMenu?.();
        }}
        onClose={(options) => onCloseMenu?.(options)}
      >
        <h3>Numbers</h3>
        <p className={starGruntProfileIsEmpty(snapshot.profile) ? 'constraint-line warning' : 'constraint-line'}>
          Range table: {starGruntProfileSummary(snapshot.profile)}
        </p>
        <GroundSidePicker
          sides={[...new Set([...snapshot.sides, ...snapshot.units.map((unit) => unit.side)])]}
          choice={sideChoice}
          onChange={setSideChoice}
        />
        <GroundShare game={game} link={link} joinCode={snapshot.joinCode} />
      </GroundMenu>
    </Suspense>
  ) : null;
  if (snapshot.concluded) {
    return (
      <section className="stargrunt" aria-label="StarGrunt game">
        <div className="card-module">
          <span className="label module-title">{snapshot.name}</span>
          <GroundNextStep step={displayStep} notice={{ text: message, isError: messageIsError }} />
          {menu}
        </div>
        <Suspense fallback={null}>
          <GroundDebriefScreen
            debrief={debrief}
            onExportLog={() => downloadText(logExportName(debrief), 'text/plain', logExportText(debrief))}
            onHome={() => onHome?.()}
          />
        </Suspense>
      </section>
    );
  }
  // Enemies first, so the default is one (playtest M2: both red squads shot their own side's unit
  // because it came first in the roster). Own-side units stay in the list - whether a table allows
  // fire on them is its rulebook's call - but each option says whose it is, and firing on one asks.
  const targets = snapshot.units
    .filter((unit) => unit.id !== activating?.id && unit.figuresAlive > 0)
    .sort((a, b) => Number(a.side === activating?.side) - Number(b.side === activating?.side));
  // A target chosen in an earlier activation may be this unit, or gone: fall back to the first.
  const targetFor = (id: string) => targets.find((unit) => unit.id === id) ?? targets[0];
  const shotTarget = targetFor(shot.targetId);
  const assaultTarget = targetFor(assault.defenderId);
  const withinReachOrConfirmed = () => {
    const weapon = activating?.weapons.find(
      (candidate) => candidate.name === (shot.weaponName || activating.weapons[0]?.name),
    );
    const why = activating
      ? pastEffectiveRange(snapshot.profile, activating.qualityDie, shot.distanceInches, weapon?.isCloseRange ?? false)
      : null;
    return !why || window.confirm(`${why} The shot can score nothing. Fire anyway?`);
  };
  const againstOwnSide = (target: StarGruntUnit | undefined, doing: string) =>
    !target ||
    !activating ||
    target.side !== activating.side ||
    window.confirm(`${target.name} is on ${target.side}, ${possessive(activating.name)} own side. ${doing} anyway?`);

  if (snapshot.turnNumber === 0 && !snapshot.concluded) {
    const profileEmpty = !snapshot.profile || starGruntProfileIsEmpty(snapshot.profile);
    const sides = [...new Set([...snapshot.sides, ...snapshot.units.map((unit) => unit.side)])];
    const counts = snapshot.sides
      .map((side) => `${side}: ${snapshot.units.filter((unit) => unit.side === side).length} units`)
      .join(', ');
    const forceReady =
      snapshot.sides.length === 2 && snapshot.sides.every((side) => snapshot.units.some((unit) => unit.side === side));
    const savedValue = (item: string) => savedProfiles.find((entry) => entry.name === item);
    const sheetContent =
      sheet === 'numbers' ? (
        <>
          <fieldset>
            <legend>Range table</legend>
            <p className="privacy">
              The numbers off your own rulebook's range page. This app ships none of them and there is no fallback: a
              shot that needs an entry you have not made is refused, and says which. You only need what your table will
              use - one kind of troops shooting across open ground needs one band width and the rows it shoots at. It
              can only be set when the game is started.
            </p>
            <div className="row">
              {ladder.map((die) => (
                <label key={`band-${die}`}>
                  Band for D{die} troops, inches
                  <input
                    inputMode="numeric"
                    placeholder="Not entered"
                    value={profile.bandInches[String(die)] ?? ''}
                    onChange={(event) => setProfileRow('bandInches', String(die), event.target.value)}
                  />
                </label>
              ))}
            </div>
            <div className="row">
              {/* One row per band filled in, and one more: how many bands a page has is its own. */}
              {visibleBandRows(profile).map((band) => (
                <label key={`range-${band}`}>
                  Range die, {band} band{band === 1 ? '' : 's'} out
                  <select
                    value={profile.rangeDice[String(band)] ?? ''}
                    onChange={(event) => setProfileRow('rangeDice', String(band), event.target.value)}
                  >
                    <option value="">Not entered</option>
                    {ladder.map((die) => (
                      <option key={die} value={String(die)}>
                        D{die}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <div className="row">
              <label title="How many bands out small arms still have an effective shot at a target in the open.">
                Bands of effective range
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.effectiveBands}
                  onChange={(event) => setProfileNumber('effectiveBands', event.target.value)}
                />
              </label>
              <label title="Rungs soft cover moves the range die and the armour die up. Zero is an answer.">
                Soft cover, rungs
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.softCoverShift}
                  onChange={(event) => setProfileNumber('softCoverShift', event.target.value)}
                />
              </label>
              <label title="Rungs hard cover moves the range die and the armour die up. Zero is an answer.">
                Hard cover, rungs
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.hardCoverShift}
                  onChange={(event) => setProfileNumber('hardCoverShift', event.target.value)}
                />
              </label>
              <label title="Rungs a target settled into its position adds, on top of any cover.">
                Dug in, rungs
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.inPositionShift}
                  onChange={(event) => setProfileNumber('inPositionShift', event.target.value)}
                />
              </label>
              <label title="Rungs cover is worth to a defender in the first round of a melee.">
                Melee cover, rungs
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.meleeCoverShift}
                  onChange={(event) => setProfileNumber('meleeCoverShift', event.target.value)}
                />
              </label>
            </div>
            <p className="privacy">
              Which numbers your record cards carry as Leadership Values - both ends, off your own rulebook. This app
              ships none, and a squad cannot go on the table until they are entered.
            </p>
            <div className="row">
              <label title="The smallest number a record card in this game carries as a Leadership Value.">
                Lowest Leadership Value
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.lowestLeadershipValue}
                  onChange={(event) => setProfileNumber('lowestLeadershipValue', event.target.value)}
                />
              </label>
              <label title="The largest. Enter both ends or neither; half a range is refused.">
                Highest Leadership Value
                <input
                  inputMode="numeric"
                  placeholder="Not entered"
                  value={profile.highestLeadershipValue}
                  onChange={(event) => setProfileNumber('highestLeadershipValue', event.target.value)}
                />
              </label>
            </div>
          </fieldset>
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              void run(
                () => api.setProfile(game, toStarGruntProfileInput(profile) ?? null),
                'Numbers saved to the game.',
              ).then((ok) => {
                if (ok) closeSheet();
              })
            }
          >
            Save numbers
          </button>
          <section className="card-module" aria-label="Saved numbers">
            <h3>Saved numbers</h3>
            <label>
              Name
              <input value={savedName} onChange={(event) => setSavedName(event.target.value)} />
            </label>
            <button type="button" onClick={() => setSavedProfiles(saveGroundProfile('stargrunt', savedName, profile))}>
              Save these numbers for later
            </button>
            <label>
              Saved set
              <select value={selectedSaved} onChange={(event) => setSelectedSaved(event.target.value)}>
                <option value="">Choose a set</option>
                {savedProfiles.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    {entry.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={!savedValue(selectedSaved)}
              onClick={() => {
                const item = savedValue(selectedSaved);
                if (item) {
                  setProfile(starGruntDraftFrom(item.values) ?? emptyStarGruntProfileDraft());
                  say(`Loaded ${item.name}. Press Save numbers to use them in this game.`);
                }
              }}
            >
              Load
            </button>
            <button
              type="button"
              disabled={!savedValue(selectedSaved)}
              onClick={() => setSavedProfiles(forgetGroundProfile('stargrunt', selectedSaved))}
            >
              Forget
            </button>
          </section>
        </>
      ) : sheet === 'device' ? (
        <>
          <GroundSidePicker sides={snapshot.sides} choice={sideChoice} onChange={setSideChoice} />
          <GroundShare game={game} link={link} joinCode={snapshot.joinCode} />
        </>
      ) : sheet === 'forces' ? (
        <>
          {sides.map((side) => (
            <section key={side} aria-label={`${side} units`}>
              <h3>{side}</h3>
              {snapshot.units
                .filter((unit) => unit.side === side)
                .map((unit) => (
                  <div key={unit.id} className="card-module">
                    <strong>{unit.name}</strong>
                    <button
                      type="button"
                      aria-label={`Edit ${unit.name}`}
                      onClick={() => {
                        const weapon = unit.weapons[0];
                        setEditingUnitId(unit.id);
                        setUnitForm({
                          name: unit.name,
                          side: unit.side,
                          qualityDie: unit.qualityDie,
                          leadershipValue: unit.leadershipValue ?? 0,
                          figures: unit.figures.length,
                          armourDie: unit.figures[0]?.armourDie ?? 0,
                          weaponName: weapon?.name ?? '',
                          impactDie: weapon?.impactDie ?? 0,
                          fatigue: unit.fatigue,
                          level: unit.level,
                        });
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove ${unit.name}`}
                      onClick={() =>
                        window.confirm(`Remove ${unit.name} from the table?`) &&
                        void run(() => api.removeUnit(game, unit.id), `${unit.name} removed.`)
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}
            </section>
          ))}
          <AddUnitPanel
            form={unitForm}
            busy={busy}
            profile={snapshot.profile}
            onChange={(patch) => setUnitForm((current) => ({ ...current, ...patch }))}
            editing={editingUnitId !== null}
            onCancelEdit={() => {
              setEditingUnitId(null);
              setUnitForm(newUnitForm);
            }}
            onAdd={() =>
              void run(
                async () => {
                  const next = await (editingUnitId
                    ? api.replaceUnit(game, editingUnitId, {
                        id: editingUnitId,
                        name: unitForm.name,
                        side: unitForm.side,
                        level: unitForm.level,
                        qualityDie: unitForm.qualityDie,
                        leadershipValue: unitForm.leadershipValue,
                        figures: Array.from({ length: unitForm.figures }, () => ({ armourDie: unitForm.armourDie })),
                        weapons: [
                          {
                            name: unitForm.weaponName,
                            impactDie: unitForm.impactDie,
                            isSupport: false,
                            isCloseRange: false,
                            supportFirepowerDie: 0,
                            neverJoinsSquadFire: false,
                          },
                        ],
                        fatigue: unitForm.fatigue,
                      })
                    : api.addUnit(game, {
                        id: newId(),
                        name: unitForm.name,
                        side: unitForm.side,
                        level: unitForm.level,
                        qualityDie: unitForm.qualityDie,
                        leadershipValue: unitForm.leadershipValue,
                        figures: Array.from({ length: unitForm.figures }, () => ({ armourDie: unitForm.armourDie })),
                        weapons: [
                          {
                            name: unitForm.weaponName,
                            impactDie: unitForm.impactDie,
                            isSupport: false,
                            isCloseRange: false,
                            supportFirepowerDie: 0,
                            neverJoinsSquadFire: false,
                          },
                        ],
                        fatigue: unitForm.fatigue,
                      }));
                  setEditingUnitId(null);
                  setUnitForm(newUnitForm);
                  return next;
                },
                editingUnitId ? `${unitForm.name} updated.` : `${unitForm.name} joined ${unitForm.side}.`,
              )
            }
          />
          <div className="card-module" aria-label="Force transfer">
            <span className="label module-title">Force transfer</span>
            {snapshot.sides.map((side) => (
              <button
                key={side}
                type="button"
                className="ghost"
                onClick={() => {
                  try {
                    downloadText(
                      `${side}-force.json`,
                      'application/json',
                      JSON.stringify(toForceFile(side, snapshot.units), null, 2),
                    );
                    say(`Exported ${side}.`);
                  } catch (error) {
                    setMessage(error instanceof Error ? error.message : 'That force could not be written to a file.');
                    setMessageIsError(true);
                  }
                }}
              >
                Export {side}
              </button>
            ))}
            <label>
              Side
              <input value={importSide} onChange={(event) => setImportSide(event.target.value)} />
            </label>
            <button className="ghost" type="button" onClick={() => fileInput.current?.click()}>
              Import Force
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (event) => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (!file) return;
                try {
                  const force = fromForceFile(JSON.parse(await file.text()));
                  const side = importSide.trim() || force.side;
                  for (const imported of force.units) await api.addUnit(game, { ...imported, id: newId(), side });
                  setSnapshot(await api.readGame(game));
                  say(`Imported ${force.units.length} ${force.units.length === 1 ? 'unit' : 'units'} into ${side}.`);
                } catch (error) {
                  setMessage(error instanceof Error ? error.message : 'That file could not be read.');
                  setMessageIsError(true);
                }
              }}
            />
          </div>
        </>
      ) : null;
    return (
      <section className="stargrunt" aria-label="StarGrunt game">
        <GroundNextStep
          step={step}
          notice={{ text: message, isError: messageIsError }}
          action={
            step.primary === 'begin-turn' && canPlay
              ? {
                  label: 'Begin Turn',
                  disabled: busy,
                  onClick: () => void run(() => api.beginTurn(game), 'Turn opened.'),
                }
              : null
          }
        />
        <GroundSetupBoard
          title={snapshot.name}
          lead="Set the game up, then Begin Turn. Begin Turn locks the roster and the numbers for the whole game."
          cards={[
            {
              id: 'numbers',
              title: 'Numbers',
              state: profileEmpty ? 'Range table not entered' : starGruntProfileSummary(snapshot.profile),
              tone: profileEmpty ? 'attention' : 'ready',
              onOpen: () => {
                setProfile(starGruntDraftFromProfile(snapshot.profile));
                seededFor.current = 'numbers';
                openSheet('numbers');
              },
            },
            {
              id: 'forces',
              title: 'Forces',
              state: counts || 'No sides',
              tone: forceReady ? 'ready' : 'attention',
              onOpen: () => openSheet('forces'),
            },
            {
              id: 'device',
              title: 'This device',
              state: `This phone plays ${deviceSide}`,
              tone: 'idle',
              onOpen: () => openSheet('device'),
            },
          ]}
          sheet={
            sheet
              ? {
                  title: sheet === 'numbers' ? 'Numbers' : sheet === 'forces' ? 'Forces' : 'This device',
                  onClose: closeSheet,
                  covered: sheetCovered,
                  children: sheetContent,
                }
              : null
          }
        />
        <div className="quick-actions">
          <button
            type="button"
            disabled={busy || !canPlay}
            onClick={() => void run(() => api.beginTurn(game), 'Turn opened.')}
          >
            Begin Turn
          </button>
        </div>
        {menu}
      </section>
    );
  }

  const rosterPanel = (
    <>
      {[...new Set([...snapshot.sides, ...snapshot.units.map((unit) => unit.side)])].map((side, sideIndex) => (
        <section
          key={side}
          className={`stargrunt-roster-side side-${sideIndex % 2 === 0 ? 'a' : 'b'}`}
          aria-label={`${side} units`}
        >
          <span className="label">{side}</span>
          <div className="stargrunt-roster">
            {snapshot.units
              .filter((unit) => unit.side === side)
              .map((unit) => (
                <UnitCard
                  key={unit.id}
                  unit={unit}
                  isActivating={unit.id === snapshot.activatingUnitId}
                  waitingOnAnother={Boolean(snapshot.activatingUnitId) && unit.id !== snapshot.activatingUnitId}
                  busy={busy || Boolean(snapshot.concluded)}
                  rosterOpen={rosterOpen}
                  onEdit={() => {
                    const weapon = unit.weapons[0];
                    setEditingUnitId(unit.id);
                    setUnitForm({
                      name: unit.name,
                      side: unit.side,
                      qualityDie: unit.qualityDie,
                      leadershipValue: unit.leadershipValue ?? 0,
                      figures: unit.figures.length,
                      armourDie: unit.figures[0]?.armourDie ?? 0,
                      weaponName: weapon?.name ?? '',
                      impactDie: weapon?.impactDie ?? 0,
                      fatigue: unit.fatigue,
                      level: unit.level,
                    });
                  }}
                  onRemove={() =>
                    window.confirm(`Remove ${unit.name} from the table?`) &&
                    run(() => api.removeUnit(game, unit.id), `${unit.name} removed.`)
                  }
                  onActivate={() => run(() => api.beginActivation(game, unit.side, unit.id), `${unit.name} activated.`)}
                  onTest={() =>
                    threatEntered() &&
                    run(() => api.confidenceTest(game, unit.id, threatLevel), `${unit.name} tested its nerve.`)
                  }
                  onToggleDisorganised={() =>
                    run(
                      () => api.setDisorganised(game, unit.id, !unit.isDisorganised),
                      `${unit.name} is ${unit.isDisorganised ? 'back in order' : 'disorganised'}.`,
                    )
                  }
                />
              ))}
          </div>
        </section>
      ))}

      {/* The roster closes at the first turn: the server rebuilds the session from it, so a unit
          added later would restart the game from nothing, and it refuses. */}
      {rosterOpen ? (
        <AddUnitPanel
          form={unitForm}
          busy={busy}
          profile={snapshot.profile}
          onChange={(patch) => setUnitForm((current) => ({ ...current, ...patch }))}
          editing={editingUnitId !== null}
          onCancelEdit={() => {
            setEditingUnitId(null);
            setUnitForm(newUnitForm);
          }}
          onAdd={() =>
            run(
              async () => {
                const next = await (editingUnitId
                  ? api.replaceUnit(game, editingUnitId, {
                      id: editingUnitId,
                      name: unitForm.name,
                      side: unitForm.side,
                      level: unitForm.level,
                      qualityDie: unitForm.qualityDie,
                      leadershipValue: unitForm.leadershipValue,
                      figures: Array.from({ length: unitForm.figures }, () => ({ armourDie: unitForm.armourDie })),
                      weapons: [
                        {
                          name: unitForm.weaponName,
                          impactDie: unitForm.impactDie,
                          isSupport: false,
                          isCloseRange: false,
                          supportFirepowerDie: 0,
                          neverJoinsSquadFire: false,
                        },
                      ],
                      fatigue: unitForm.fatigue,
                    })
                  : api.addUnit(game, {
                      id: newId(),
                      name: unitForm.name,
                      side: unitForm.side,
                      level: unitForm.level,
                      qualityDie: unitForm.qualityDie,
                      leadershipValue: unitForm.leadershipValue,
                      // Exactly as many as were entered. `Math.max(1, ...)` put a figure in a squad nobody had
                      // counted, and through the armour select that figure came with a die as well.
                      figures: Array.from({ length: unitForm.figures }, () => ({ armourDie: unitForm.armourDie })),
                      weapons: [
                        {
                          name: unitForm.weaponName,
                          impactDie: unitForm.impactDie,
                          isSupport: false,
                          isCloseRange: false,
                          // The panel above builds a weapon that is not a support weapon, so no die is added to
                          // anybody's volley. It carried a 6 regardless - a die rating off a record card
                          // nobody had opened.
                          supportFirepowerDie: 0,
                          neverJoinsSquadFire: false,
                        },
                      ],
                      fatigue: unitForm.fatigue,
                    }));
                setEditingUnitId(null);
                setUnitForm(newUnitForm);
                return next;
              },
              editingUnitId ? `${unitForm.name} updated.` : `${unitForm.name} joined ${unitForm.side}.`,
            )
          }
        />
      ) : null}
    </>
  );
  const forceTransferPanel = (
    <div className="card-module" aria-label="Force transfer">
      <span className="label module-title">Force transfer</span>
      <Explain topic="a force file">
        A force is a lot of dice to type. Export writes the roster at full strength with a format version, so the file
        still opens later.
      </Explain>
      {rosterOpen ? (
        <label>
          Side
          <input value={importSide} onChange={(event) => setImportSide(event.target.value)} />
        </label>
      ) : null}
      <div className="quick-actions">
        {snapshot.sides.map((side) => (
          <button
            key={`export-${side}`}
            className="ghost"
            type="button"
            // Export is the one control here that does not go through `run()`, because it writes
            // a file rather than asking the server anything - and it was the one control with no
            // error handling at all. A snapshot whose units carry no figure roster made
            // `toForceFile` throw out of a bare event handler: nothing downloaded, `say` never
            // ran, no message appeared, and the button looked like it had worked. Import, three
            // elements below, has caught its own failures since it was written.
            onClick={() => {
              try {
                downloadText(
                  `${side}-force.json`,
                  'application/json',
                  JSON.stringify(toForceFile(side, snapshot.units), null, 2),
                );
              } catch (error) {
                setMessage(error instanceof Error ? error.message : 'That force could not be written to a file.');
                setMessageIsError(true);
                return;
              }

              say(`Exported ${side}.`);
            }}
          >
            Export {side}
          </button>
        ))}
        {/* Importing adds units, so it closes with the roster. Export stays open all game. */}
        {rosterOpen ? (
          <button className="ghost" type="button" onClick={() => fileInput.current?.click()}>
            Import Force
          </button>
        ) : null}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) {
            return;
          }

          try {
            const force = fromForceFile(JSON.parse(await file.text()));
            const side = importSide.trim() || force.side;
            for (const imported of force.units) {
              // Fresh ids: the same file may be imported for both sides, and a game cannot hold
              // two units under one name.
              await api.addUnit(game, { ...imported, id: newId(), side });
            }

            setSnapshot(await api.readGame(game));
            say(`Imported ${force.units.length} ${force.units.length === 1 ? 'unit' : 'units'} into ${side}.`);
          } catch (error) {
            setMessage(error instanceof Error ? error.message : 'That file could not be read.');
            setMessageIsError(true);
          }
        }}
      />
    </div>
  );

  return (
    <section className="stargrunt" aria-label="StarGrunt game">
      <div className="card-module">
        <span className="label module-title">{snapshot.name}</span>
        <GroundNextStep
          step={displayStep}
          notice={{ text: message, isError: messageIsError }}
          action={
            step.primary === 'begin-turn' && canPlay
              ? { label: 'Begin Turn', disabled: busy, onClick: () => run(() => api.beginTurn(game), 'Turn opened.') }
              : step.primary === 'choose-first' && snapshot.firstActivationChooser
                ? {
                    label: `${snapshot.firstActivationChooser} goes first`,
                    disabled: busy,
                    onClick: () =>
                      run(
                        () => api.chooseFirstActivator(game, snapshot.firstActivationChooser as string, true),
                        `${snapshot.firstActivationChooser} takes the first activation.`,
                      ),
                  }
                : step.primary === 'end-turn'
                  ? { label: 'End Turn', disabled: busy, onClick: () => run(() => api.endTurn(game), 'Turn ended.') }
                  : step.primary === 'pass' && step.side
                    ? {
                        label: `${step.side} passes`,
                        disabled: busy,
                        onClick: () => run(() => api.pass(game, step.side as string), `${step.side} passed.`),
                      }
                    : step.primary === 'end-activation' && activating
                      ? {
                          label: 'End Activation',
                          disabled: busy,
                          onClick: () => run(() => api.endActivation(game), `${activating.name} is done.`),
                        }
                      : null
          }
        />
        {snapshot.turnNumber === 0 ? (
          <details className="game-numbers" open>
            <summary>
              This game's numbers{starGruntProfileIsEmpty(snapshot.profile) ? ' · range table not entered' : ''}
            </summary>
            <p className={starGruntProfileIsEmpty(snapshot.profile) ? 'constraint-line warning' : 'constraint-line'}>
              Range table: {starGruntProfileSummary(snapshot.profile)}
            </p>
          </details>
        ) : null}
        <GroundShare game={game} link={link} joinCode={snapshot.joinCode} />
        {menu}
        <div className="quick-actions">
          <button
            className={primaryWhen(step.primary === 'begin-turn')}
            type="button"
            disabled={busy || !canPlay || !['NotStarted', 'TurnEnded'].includes(snapshot.phase)}
            onClick={() => run(() => api.beginTurn(game), 'Turn opened.')}
          >
            Begin Turn
          </button>
          {snapshot.sides.map((side) => (
            <button
              key={`first-${side}`}
              className={primaryWhen(
                step.primary === 'choose-first' &&
                  (!snapshot.firstActivationChooser || snapshot.firstActivationChooser === side),
              )}
              type="button"
              disabled={busy || Boolean(snapshot.concluded) || snapshot.phase !== 'ChoosingFirstActivator'}
              onClick={() =>
                run(() => api.chooseFirstActivator(game, side, true), `${side} takes the first activation.`)
              }
            >
              {side} goes first
            </button>
          ))}
          {snapshot.sides.map((side) => (
            <button
              key={`pass-${side}`}
              className={primaryWhen(step.primary === 'pass' && step.side === side)}
              type="button"
              disabled={
                busy ||
                Boolean(snapshot.concluded) ||
                snapshot.phase !== 'Activating' ||
                Boolean(activating) ||
                (Boolean(snapshot.activeSide) && snapshot.activeSide !== side)
              }
              onClick={() => run(() => api.pass(game, side), `${side} passed.`)}
            >
              {side} passes
            </button>
          ))}
          <button
            className={primaryWhen(step.primary === 'end-turn')}
            type="button"
            disabled={busy || Boolean(snapshot.concluded) || snapshot.phase !== 'Activating' || Boolean(activating)}
            onClick={() => run(() => api.endTurn(game), 'Turn ended.')}
          >
            End Turn
          </button>
        </div>
      </div>

      <div className="card-module">
        <span className="label module-title">Confidence test</span>
        <Explain topic="a confidence test">
          Taken the moment something bad happens, to whichever unit it happened to - not an action, and not only on its
          own go. The threat level is the one your own table gives the event.
        </Explain>
        <label>
          Threat level
          <select value={threatLevel} onChange={(event) => setThreatLevel(Number(event.target.value))}>
            {threatLevels.map((level) => (
              <option key={level} value={level}>
                {level === unentered ? 'Not entered' : level}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* The activated unit first, straight under the status: on a phone its Fire button used to sit
          below the whole roster and both assault forms (playtest M10). */}
      {snapshot.turnNumber >= 1 && activating && !snapshot.concluded ? (
        <ActivationScreen
          name={activating.name}
          summary={
            <p>
              {activating.side} · {activating.level} · {activating.figuresAlive} of {activating.fullStrength} figures ·{' '}
              {activating.suppressionMarkers} suppression markers · {activating.confidence}
              {activating.isDisorganised ? ' · disorganised' : ''}
              {activating.isInCover ? ' · in cover' : ''}
              {activating.nextMoveLeavesCover ? ' · leaves cover' : ''}
            </p>
          }
          choices={[
            { id: 'actions', label: 'Actions' },
            { id: 'fire', label: 'Fire' },
            { id: 'assault', label: 'Close assault' },
          ]}
          chosen={activationForm}
          onChoose={(id) => {
            setActivationForm(id);
            setRefusal(null);
          }}
        >
          {activationForm === 'actions' ? (
            <ActionForm
              submitLabel="End Activation"
              disabled={busy}
              refusal={refusal}
              onSubmit={() => void run(() => api.endActivation(game), `${activating.name} is done.`)}
            >
              <div className="card-module" aria-label="Actions">
                <div className="quick-actions">
                  {unarmedActions.map((action) => (
                    <button
                      key={action}
                      className="ghost"
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => api.takeStep(game, action), `${activating.name}: ${wordsFor(action)}.`)}
                    >
                      {wordsFor(action)}
                    </button>
                  ))}
                  <button
                    className="ghost"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () => api.setLeavesCover(game, activating.id, !activating.nextMoveLeavesCover),
                        activating.nextMoveLeavesCover ? 'Move is under cover.' : 'Move leaves cover.',
                      )
                    }
                  >
                    {activating.nextMoveLeavesCover ? 'Move Stays In Cover' : 'Move Leaves Cover'}
                  </button>
                  {activating.nextMoveLeavesCover && !activating.reactionTestCleared ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        threatEntered() &&
                        run(
                          () => api.reactionTest(game, activating.id, threatLevel),
                          `${activating.name} steeled itself.`,
                        )
                      }
                    >
                      Reaction Test
                    </button>
                  ) : null}
                  {activating.isDisorganised ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => run(() => api.reorganise(game, activating.id), `${activating.name} reorganised.`)}
                    >
                      Reorganise
                    </button>
                  ) : null}
                  {snapshot.units
                    // Rallying comes from above, so only subordinates on the same side are offered.
                    .filter(
                      (other) =>
                        other.id !== activating.id &&
                        other.side === activating.side &&
                        commandRank(other.level) < commandRank(activating.level),
                    )
                    .map((other) => (
                      <button
                        key={`rally-${other.id}`}
                        className="ghost"
                        type="button"
                        disabled={busy}
                        onClick={() => run(() => api.rally(game, activating.id, other.id), `Rallying ${other.name}.`)}
                      >
                        Rally {other.name}
                      </button>
                    ))}
                  {activating.suppressionMarkers > 0 ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        run(
                          () => api.removeSuppression(game, activating.id),
                          `${activating.name} tried to get its head up.`,
                        )
                      }
                    >
                      Get Heads Up ({activating.suppressionMarkers} pinned)
                    </button>
                  ) : null}
                </div>
              </div>
            </ActionForm>
          ) : activationForm === 'assault' ? (
            <ActionForm
              submitLabel="Charge"
              disabled={busy || targets.length === 0}
              refusal={refusal}
              onSubmit={() =>
                againstOwnSide(assaultTarget, 'Charge it') &&
                run(
                  () => api.declareCharge(game, activating.id, assaultTarget?.id ?? '', assault.threatLevel),
                  `${activating.name} was ordered in.`,
                )
              }
              extra={
                <button
                  className="ghost"
                  type="button"
                  disabled={busy || targets.length === 0}
                  onClick={() =>
                    run(
                      () => api.defenderStands(game, activating.id, assaultTarget?.id ?? '', assault.terror),
                      'The defenders were tested.',
                    )
                  }
                >
                  Defender Stands?
                </button>
              }
            >
              <div className="card-module" aria-label="Close assault">
                <span className="label module-title">Close assault</span>
                <Explain topic="a charge">
                  A charge spends the whole activation. Threat levels, weapon shifts and the bands that read a downed
                  figure all come off your own tables. What this works out is the odds the defenders face, and it will
                  not let a unit that has lost its nerve charge at all. Who fights whom is yours to pair off - the
                  attacker takes one each, the defender allocates the rest.
                </Explain>
                <label>
                  Target
                  <select
                    value={assaultTarget?.id ?? ''}
                    onChange={(event) => setAssault((current) => ({ ...current, defenderId: event.target.value }))}
                  >
                    {targets.map((target) => (
                      <option key={target.id} value={target.id}>
                        {targetLabel(target, activating)}
                      </option>
                    ))}
                  </select>
                </label>
                <label title="Agreed between the players before the game, not something this app decides.">
                  Terror
                  <input
                    type="checkbox"
                    checked={assault.terror}
                    onChange={(event) => setAssault((current) => ({ ...current, terror: event.target.checked }))}
                  />
                </label>
                <label>
                  Pairs
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={assault.pairs}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, pairs: wholeNumberFrom(event.target.value, 1, 1, 20) }))
                    }
                  />
                </label>
                <label title="What the charge asks of the attackers, off your own table.">
                  Charge threat
                  <input
                    type="number"
                    min="0"
                    max="9"
                    value={assault.threatLevel}
                    onChange={(event) =>
                      setAssault((current) => ({
                        ...current,
                        threatLevel: wholeNumberFrom(event.target.value, 0, 0, 9),
                      }))
                    }
                  />
                </label>
                <label title="Die types the attacker's close-combat weapon is worth, off your own table.">
                  Attacker shift
                  <input
                    type="number"
                    min="0"
                    max="4"
                    value={assault.attackerShift}
                    onChange={(event) =>
                      setAssault((current) => ({
                        ...current,
                        attackerShift: wholeNumberFrom(event.target.value, 0, 0, 4),
                      }))
                    }
                  />
                </label>
                <label title="Die types the defender's close-combat weapon is worth.">
                  Defender shift
                  <input
                    type="number"
                    min="0"
                    max="4"
                    value={assault.defenderShift}
                    onChange={(event) =>
                      setAssault((current) => ({
                        ...current,
                        defenderShift: wholeNumberFrom(event.target.value, 0, 0, 4),
                      }))
                    }
                  />
                </label>
                <label title="Cover helps a defender in the first round only, once the attackers are in among them.">
                  Defenders in cover
                  <input
                    type="checkbox"
                    checked={assault.defendersInCover}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, defendersInCover: event.target.checked }))
                    }
                  />
                </label>
                <label title="Power armour doubles a figure's score after the roll rather than shifting the die before it.">
                  Attackers in power armour
                  <input
                    type="checkbox"
                    checked={assault.attackerPowerArmour}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, attackerPowerArmour: event.target.checked }))
                    }
                  />
                </label>
                <label title="Power armour doubles a figure's score after the roll rather than shifting the die before it.">
                  Defenders in power armour
                  <input
                    type="checkbox"
                    checked={assault.defenderPowerArmour}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, defenderPowerArmour: event.target.checked }))
                    }
                  />
                </label>
                <div className="quick-actions">
                  <button
                    className="ghost"
                    type="button"
                    disabled={busy || targets.length === 0}
                    onClick={() =>
                      run(
                        () => api.defenderStands(game, activating.id, assaultTarget?.id ?? '', assault.terror),
                        'The defenders were tested.',
                      )
                    }
                  >
                    Defender Stands?
                  </button>
                  <button
                    className="ghost"
                    type="button"
                    disabled={busy || targets.length === 0}
                    onClick={() =>
                      run(
                        () =>
                          api.fightMelee(game, {
                            attackerId: activating.id,
                            defenderId: assaultTarget?.id ?? '',
                            pairings: Array.from({ length: Math.max(1, assault.pairs) }, () => ({
                              attackerShift: assault.attackerShift,
                              defenderShift: assault.defenderShift,
                              attackerPowerArmour: assault.attackerPowerArmour,
                              defenderPowerArmour: assault.defenderPowerArmour,
                            })),
                            defendersInCover: assault.defendersInCover,
                          }),
                        'A round of melee was fought.',
                      )
                    }
                  >
                    Fight Round
                  </button>
                </div>
                <Explain topic="settling the downed">
                  Once somebody holds the ground, count this unit's down and read them off your own table. A stunned man
                  gets up again on the winning side and is taken on the losing one, which is why it waits until the
                  fighting stops.
                </Explain>
                <label>
                  Down
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={assault.downed}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, downed: wholeNumberFrom(event.target.value, 1, 1, 20) }))
                    }
                  />
                </label>
                <label title="Rolls up to and including this are dead. Off your own table - this app has no suggestion.">
                  Dead up to
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={assault.deadUpTo}
                    onChange={(event) =>
                      setAssault((current) => ({ ...current, deadUpTo: wholeNumberFrom(event.target.value, 1, 1, 12) }))
                    }
                  />
                </label>
                <label title="The die your own table reads those bands against. Without it the bands say nothing, so the game asks rather than picking one.">
                  Settled on
                  <select
                    value={assault.fateDie}
                    onChange={(event) => setAssault((current) => ({ ...current, fateDie: Number(event.target.value) }))}
                  >
                    <option value={unentered}>Not entered</option>
                    {ladder.map((face) => (
                      <option key={face} value={face}>
                        D{face}
                      </option>
                    ))}
                  </select>
                </label>
                <label title="Rolls above dead and up to this are wounded; anything higher is stunned.">
                  Wounded up to
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={assault.woundedUpTo}
                    onChange={(event) =>
                      setAssault((current) => ({
                        ...current,
                        woundedUpTo: wholeNumberFrom(event.target.value, 1, 1, 12),
                      }))
                    }
                  />
                </label>
                <label title="True when this unit's side holds the ground at the finish.">
                  Held the ground
                  <input
                    type="checkbox"
                    checked={assault.wonTheAssault}
                    onChange={(event) => setAssault((current) => ({ ...current, wonTheAssault: event.target.checked }))}
                  />
                </label>
                <div className="quick-actions">
                  <button
                    className="ghost"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(
                        () =>
                          api.settleTheDowned(
                            game,
                            activating.id,
                            assault.downed,
                            assault.wonTheAssault,
                            assault.deadUpTo,
                            assault.woundedUpTo,
                            assault.fateDie,
                          ),
                        `${activating.name} counted its down.`,
                      )
                    }
                  >
                    Settle Downed
                  </button>
                </div>
              </div>
            </ActionForm>
          ) : activationForm === 'fire' && activating ? (
            <ActionForm
              submitLabel="Fire"
              disabled={
                busy ||
                Boolean(snapshot.concluded) ||
                !activating.weaponLegality.find(
                  (entry) => entry.name === (shot.weaponName || activating.weapons[0]?.name),
                )?.canFire ||
                targets.length === 0
              }
              refusal={refusal}
              onSubmit={() =>
                againstOwnSide(shotTarget, 'Fire on it') &&
                withinReachOrConfirmed() &&
                run(() =>
                  api.fire(game, {
                    firerId: activating.id,
                    targetId: shotTarget?.id ?? '',
                    weaponName: shot.weaponName || activating.weapons[0]?.name || '',
                    firepowerDie: shot.firepowerDie,
                    supportWeapons: shot.supportWeapons,
                    distanceInches: shot.distanceInches,
                    cover: shot.cover,
                    inPosition: shot.inPosition,
                  }),
                )
              }
            >
              <FirePanel
                firer={activating}
                targets={targets}
                shot={shot}
                onChange={(patch) => setShot((current) => ({ ...current, ...patch }))}
              />
            </ActionForm>
          ) : null}
        </ActivationScreen>
      ) : null}

      {snapshot.turnNumber >= 1 && !snapshot.concluded ? (
        <GroundTabs
          label="Game"
          active={gameTab}
          onChange={setGameTab}
          tabs={[
            { id: 'roster', label: 'Roster', panel: rosterPanel },
            {
              id: 'numbers',
              label: 'Numbers',
              panel: (
                <>
                  <details className="game-numbers" open>
                    <summary>
                      This game's numbers{starGruntProfileIsEmpty(snapshot.profile) ? ' · range table not entered' : ''}
                    </summary>
                    <p
                      className={
                        starGruntProfileIsEmpty(snapshot.profile) ? 'constraint-line warning' : 'constraint-line'
                      }
                    >
                      Range table: {starGruntProfileSummary(snapshot.profile)}
                    </p>
                  </details>
                  {forceTransferPanel}
                </>
              ),
            },
            {
              id: 'log',
              label: 'Log',
              panel: (
                <section className="card-module" aria-label="StarGrunt log">
                  <span className="label module-title">Log</span>
                  <GroundLog log={snapshot.log} logStart={snapshot.logStart} listClassName="stargrunt-log" />
                </section>
              ),
            },
          ]}
        />
      ) : null}

      {/* Grouped by side, in the order the sides were named, so a table can find its own units; the
          roster was one undifferentiated list (playtest m20). */}

      {snapshot.turnNumber < 1 || snapshot.concluded ? (
        <>
          {rosterPanel}
          {forceTransferPanel}
        </>
      ) : null}

      {snapshot.turnNumber < 1 || snapshot.concluded ? (
        <div className="card-module" aria-label="StarGrunt log">
          <span className="label module-title">Log</span>
          <GroundLog log={snapshot.log} logStart={snapshot.logStart} listClassName="stargrunt-log" />
        </div>
      ) : null}
    </section>
  );
}

function UnitCard({
  unit,
  isActivating,
  waitingOnAnother = false,
  busy,
  onActivate,
  onTest,
  onToggleDisorganised,
  rosterOpen,
  onEdit,
  onRemove,
}: {
  unit: StarGruntUnit;
  isActivating: boolean;
  /** Another unit's activation is open: said once by the next-step line, not on every card. */
  waitingOnAnother?: boolean;
  busy: boolean;
  onActivate: () => void;
  onTest: () => void;
  onToggleDisorganised: () => void;
  rosterOpen: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const wiped = unit.figuresAlive <= 0;
  return (
    <div className={`card-module stargrunt-unit${isActivating ? ' activating' : ''}${wiped ? ' wiped' : ''}`}>
      <span className="label module-title">{unit.name}</span>
      <div className="ship-readouts">
        <div>
          <span className="label">Side</span>
          <strong>{unit.side}</strong>
        </div>
        <div>
          <span className="label">Figures</span>
          <strong>
            {unit.figuresAlive}/{unit.fullStrength}
          </strong>
        </div>
        <div>
          <span className="label">Casualties</span>
          <strong>{unit.figuresWounded}</strong>
        </div>
        <div>
          <span className="label">Suppression</span>
          <strong>{unit.suppressionMarkers}</strong>
        </div>
        <div>
          <span className="label">Confidence</span>
          <strong>{unit.confidence}</strong>
        </div>
        <div>
          <span className="label">Fatigue</span>
          <strong>{unit.fatigue}</strong>
        </div>
        <div>
          <span className="label">Quality</span>
          <strong>D{unit.qualityDie}</strong>
        </div>
      </div>
      <p className="constraint-line">
        {wiped
          ? 'Wiped out.'
          : isActivating
            ? 'Activated.'
            : unit.canActivate
              ? 'Ready to activate.'
              : waitingOnAnother
                ? ''
                : (unit.activationBlocker ?? 'Not now.')}
        {unit.isInCover ? ' In cover.' : ''}
        {unit.isDisorganised ? ' Disorganised.' : ''}
        {unit.isLeaderDown ? ' Leader down.' : ''}
        {unit.nextMoveLeavesCover ? (unit.reactionTestCleared ? ' Ready to go.' : ' Next move leaves cover.') : ''}
      </p>
      <div className="quick-actions">
        {rosterOpen ? (
          <>
            <button className="ghost" type="button" disabled={busy} aria-label={`Edit ${unit.name}`} onClick={onEdit}>
              Edit
            </button>
            <button
              className="ghost"
              type="button"
              disabled={busy}
              aria-label={`Remove ${unit.name}`}
              onClick={onRemove}
            >
              Remove
            </button>
          </>
        ) : null}
        {/* Named for the unit: every card carries the same three buttons, and a name heard once per
            unit says nothing about which unit it is. */}
        <button
          type="button"
          disabled={busy || !unit.canActivate}
          aria-label={`Activate ${unit.name}`}
          onClick={onActivate}
        >
          Activate
        </button>
        <button
          className="ghost"
          type="button"
          disabled={busy}
          aria-label={`Confidence test for ${unit.name}`}
          onClick={onTest}
        >
          Confidence Test
        </button>
        <button
          className="ghost"
          type="button"
          disabled={busy}
          // One word for one state (playtest m7): the card said Scattered, the status Disorganised and
          // the activation Reorganise. Disorganised is the game's, and Reorganise its way back.
          aria-label={unit.isDisorganised ? `Mark ${unit.name} back in order` : `Mark ${unit.name} disorganised`}
          onClick={onToggleDisorganised}
        >
          {unit.isDisorganised ? 'Mark Back in Order' : 'Mark Disorganised'}
        </button>
      </div>
    </div>
  );
}

/** A target as an option reads: whose it is, and a plain warning when it is the firer's own side. */
function targetLabel(target: StarGruntUnit, firer: StarGruntUnit | undefined) {
  const own = firer && target.side === firer.side ? ' · own side' : '';
  return `${target.name} (${target.side})${own} · ${target.figuresAlive} figures`;
}

function FirePanel({
  firer,
  targets,
  shot,
  onChange,
}: {
  firer: StarGruntUnit;
  targets: StarGruntUnit[];
  shot: ShotForm;
  onChange: (patch: Partial<ShotForm>) => void;
}) {
  const weaponName = shot.weaponName || firer.weapons[0]?.name || '';
  const legality = firer.weaponLegality.find((weapon) => weapon.name === weaponName);
  const hasTarget = targets.length > 0;

  return (
    <div className="firing-console card-module" aria-label={`${firer.name} fire`}>
      <span className="label module-title">Fire</span>
      <p className="constraint-line">
        {!hasTarget ? 'Nothing to shoot at.' : legality?.canFire ? 'Ready.' : (legality?.blocker ?? 'Pick a weapon.')}
      </p>
      <label>
        Target
        <select
          value={(targets.find((target) => target.id === shot.targetId) ?? targets[0])?.id ?? ''}
          onChange={(event) => onChange({ targetId: event.target.value })}
        >
          {targets.map((target) => (
            <option key={target.id} value={target.id}>
              {targetLabel(target, firer)}
            </option>
          ))}
        </select>
      </label>
      <label>
        Weapon
        <select value={weaponName} onChange={(event) => onChange({ weaponName: event.target.value })}>
          {firer.weapons.map((weapon) => {
            const spent = firer.weaponLegality.find((entry) => entry.name === weapon.name);
            return (
              <option key={weapon.name} value={weapon.name}>
                {weapon.name} · D{weapon.impactDie}
                {spent?.canFire ? '' : ' · spent'}
              </option>
            );
          })}
        </select>
      </label>
      <label title="From your own rules, off how many figures are actually shooting. The app ships no firepower table.">
        Firepower
        <select value={shot.firepowerDie} onChange={(event) => onChange({ firepowerDie: Number(event.target.value) })}>
          <option value={unentered}>Not entered</option>
          {ladder.map((die) => (
            <option key={die} value={die}>
              D{die}
            </option>
          ))}
        </select>
      </label>
      {firer.weapons
        .filter((weapon) => weapon.isSupport && !weapon.neverJoinsSquadFire)
        .map((weapon) => (
          <label
            key={`support-${weapon.name}`}
            title="Adds its die to the volley. It cannot also fire on its own this activation."
          >
            Add {weapon.name}
            <input
              type="checkbox"
              checked={shot.supportWeapons.includes(weapon.name)}
              onChange={(event) =>
                onChange({
                  supportWeapons: event.target.checked
                    ? [...shot.supportWeapons, weapon.name]
                    : shot.supportWeapons.filter((name) => name !== weapon.name),
                })
              }
            />
          </label>
        ))}
      <label>
        Range
        <input
          type="number"
          min="0"
          value={shot.distanceInches}
          onChange={(event) => onChange({ distanceInches: wholeNumberFrom(event.target.value, 0, 0, 999) })}
        />
      </label>
      <label>
        Cover
        <select value={shot.cover} onChange={(event) => onChange({ cover: event.target.value })}>
          {covers.map((cover) => (
            <option key={cover} value={cover}>
              {cover}
            </option>
          ))}
        </select>
      </label>
      <label>
        In position
        <input
          type="checkbox"
          checked={shot.inPosition}
          onChange={(event) => onChange({ inPosition: event.target.checked })}
        />
      </label>
    </div>
  );
}

function AddUnitPanel({
  form,
  busy,
  profile,
  onChange,
  onAdd,
  editing,
  onCancelEdit,
}: {
  form: UnitForm;
  busy: boolean;
  /** This game's rules profile, which is where the Leadership Values live. */
  profile: StarGruntRulesProfile | null | undefined;
  onChange: (patch: Partial<UnitForm>) => void;
  onAdd: () => void;
  editing: boolean;
  onCancelEdit: () => void;
}) {
  const leadershipValues = leadershipValuesOf(profile);
  return (
    <div className="card-module" aria-label="Add a unit">
      <span className="label module-title">Add a squad</span>
      <p className="constraint-line">Transcribed off your own record card. No stats are supplied here.</p>
      <label>
        Name
        <input value={form.name} onChange={(event) => onChange({ name: event.target.value })} />
      </label>
      <label>
        Side
        <input value={form.side} onChange={(event) => onChange({ side: event.target.value })} />
      </label>
      <label>
        Quality
        <select value={form.qualityDie} onChange={(event) => onChange({ qualityDie: Number(event.target.value) })}>
          <option value={unentered}>Not entered</option>
          {ladder.map((die) => (
            <option key={die} value={die}>
              D{die}
            </option>
          ))}
        </select>
      </label>
      {/*
        The numbers this game's own profile says are Leadership Values, and no others. This offered
        1, 2 and 3 with "(best)" beside the first and a tooltip that spelled the bound out - three
        numbers and an ordering, all read off a page this app does not have. Which numbers they are
        is the table's entry now; which end is the good one is the engine's procedure and is not
        stated here at all, because nothing here reads it.
      */}
      <label title={leadershipValuesSummary(profile)}>
        Leadership
        <select
          value={form.leadershipValue}
          disabled={leadershipValues.length === 0}
          onChange={(event) => onChange({ leadershipValue: Number(event.target.value) })}
        >
          <option value={unentered}>Not entered</option>
          {leadershipValues.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </select>
      </label>
      {leadershipValues.length === 0 ? <p className="constraint-line">{leadershipValuesSummary(profile)}</p> : null}
      <label>
        Figures
        <input
          type="number"
          min="0"
          max="20"
          value={form.figures}
          onChange={(event) => onChange({ figures: wholeNumberFrom(event.target.value, 0, 0, 20) })}
        />
      </label>
      <label>
        Armour
        <select value={form.armourDie} onChange={(event) => onChange({ armourDie: Number(event.target.value) })}>
          <option value={unentered}>Not entered</option>
          {ladder.map((die) => (
            <option key={die} value={die}>
              D{die}
            </option>
          ))}
        </select>
      </label>
      <label title="Rallying comes from above, so a commander needs a level above the units it steadies.">
        Command level
        <select value={form.level} onChange={(event) => onChange({ level: event.target.value })}>
          {commandLadder.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </label>
      <label title="Sets where confidence starts and how far a rally can bring it back.">
        Fatigue
        <select value={form.fatigue} onChange={(event) => onChange({ fatigue: event.target.value })}>
          {['Fresh', 'Tired', 'Exhausted'].map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </select>
      </label>
      <label>
        Weapon
        <input value={form.weaponName} onChange={(event) => onChange({ weaponName: event.target.value })} />
      </label>
      <label>
        Impact
        <select value={form.impactDie} onChange={(event) => onChange({ impactDie: Number(event.target.value) })}>
          <option value={unentered}>Not entered</option>
          {ladder.map((die) => (
            <option key={die} value={die}>
              D{die}
            </option>
          ))}
        </select>
      </label>
      <button type="button" disabled={busy} onClick={onAdd}>
        {editing ? 'Save Unit' : 'Add Squad'}
      </button>
      {editing ? (
        <button className="ghost" type="button" disabled={busy} onClick={onCancelEdit}>
          Cancel Edit
        </button>
      ) : null}
    </div>
  );
}
