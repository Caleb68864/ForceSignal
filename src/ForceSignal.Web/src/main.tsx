import { lazy, Suspense, useCallback, useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import * as signalR from '@microsoft/signalr';
import './style.css';
import { CourseCompass, DamageControl, DamageControlPanel, DamageMeter, FiringConsole, PreTurnChecklist, ShipEditor, ShipProfileFields } from './components/ShipCard.tsx';
import { PlayMap } from './components/map/PlayMap.tsx';
import { carrierImportRank, fleetPoints, nextShipName, shipsPoints } from './lib/fleetMath.ts';
import { fleetCopyTargets, isOrderLocked } from './lib/orders.ts';
import { captureDamageState, firingDraftFor, focusedFirstShips } from './lib/rules.ts';
import { normalizeMatchSnapshot } from './lib/normalize.ts';
import { matchLogToCsv, matchLogToMarkdown } from './lib/reporting.ts';
import { fleetExportToCsv, normalizeSavedFleets, parseFleetExport, toFleetExport } from './lib/fleetIo.ts';
import { clampDraftForShip, createDraftOrder, draftFor, formatTurnSequence, maxLegalTurn, previewCourse, resetOrderDraft, toOrder, totalTurnSteps, turnManeuversForDraft, turnPatchFromManeuvers, usableThrust } from './lib/movement.ts';
import { activeViewKey, defaultShipForm, displayNameKey, draftsKey, fleetLibraryKey, gameModeKey, officialRulesUrl, sessionKey, snapshotBackupKey } from './constants.ts';
import { describeActivity, downloadText, formatPhase, formatRulesProfile, slugify, stringFrom, wholeNumberFrom } from './lib/format.ts';
import {
  ApiRequestError,
  apiBaseUrl,
  get,
  post,
  readJson,
  readStored,
  showError,
  writeStorage,
} from './lib/api.ts';
import { exportLastDeviceBackup } from './lib/backup.ts';
import { normalizeBattleView, normalizeGameMode, normalizeJoinCode, normalizeSession } from './lib/normalize.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { RoomCode } from './components/RoomCode.tsx';
// The ground screens open only when a table picks that engine, so a Full Thrust table never downloads them.
const StarGruntView = lazy(() => import('./components/ground/StarGruntView.tsx').then((module) => ({ default: module.StarGruntView })));
const DirtsideView = lazy(() => import('./components/ground/DirtsideView.tsx').then((module) => ({ default: module.DirtsideView })));
import { readFeatures } from './lib/starGruntApi.ts';
import type {
  BattleView,
  DamageState,
  DraftOrder,
  RulesProfile,
  FeatureFlags,
  FiringDraft,
  FiringSolution as FiringSolutionType,
  FleetExport,
  GameMode,
  MatchIdentity,
  MatchRestored,
  MatchSeat,
  MatchSnapshot,
  OrdnanceMarker,
  OrderPreview,
  PendingRestore,
  RepairJob,
  SavedFleet,
  Session,
  Ship,
  ShipForm,
  TurnDirection,
  } from './types.ts';
import { blankRulesProfile } from './types.ts';
import { RulesProfileEditor } from './components/RulesProfileEditor.tsx';
import { helpStepFor } from './lib/helpStep.ts';
import { changedSinceLock, editLockedDraft, markLocked, needsLock, orderToReveal } from './lib/orderLock.ts';
// Loaded when a player opens How to Play: the guide's text and pictures are not needed for anything else.
const HelpGuide = lazy(() => import('./components/HelpGuide.tsx').then((module) => ({ default: module.HelpGuide })));
import { NextStepBanner, type BannerAction, type Notice, type NoticeTone } from './components/NextStepBanner.tsx';
import { matchCommands, nextStep, type CommandState, type MatchCommands } from './lib/nextStep.ts';
import { BattleOverPanel } from './components/BattleOverPanel.tsx';
// Loaded when first shown rather than with the page: the log is its own tab and the fleet orders
// table is an order-entry aid, and both together are what took the entry chunk over its budget.
const BattleLog = lazy(() => import('./components/BattleLog.tsx').then((module) => ({ default: module.BattleLog })));
const FleetOrdersTable = lazy(() => import('./components/FleetOrdersTable.tsx').then((module) => ({ default: module.FleetOrdersTable })));
import { possessive } from './lib/possessive.ts';
import { gapsIn } from './lib/rulesProfile.ts';
import { removeFleet, removeShip, reopenSetup, setReady, startMatch, updateFleet } from './lib/matchApi.ts';
import { shipProfilesLocked } from './lib/playStarted.ts';

function App() {
  const [displayName, setDisplayName] = useState(() => stringFrom(readJson(displayNameKey), 'Admiral'));
  // An invite link (RoomCode's ?join=) arrives with the room code already in it.
  const [joinCode, setJoinCode] = useState(() => {
    try {
      return (new URLSearchParams(window.location.search).get('join') ?? '').toUpperCase();
    } catch {
      return '';
    }
  });
  const [session, setSession] = useState<Session | null>(() => readStored(sessionKey, normalizeSession));
  const [snapshot, setSnapshotState] = useState<MatchSnapshot | null>(null);
  const [drafts, setDrafts] = useState<Record<string, DraftOrder>>(() => readStored(draftsKey, readDrafts) ?? {});
  const autoRevealedFor = useRef<string | null>(null);
  const [firingDrafts, setFiringDrafts] = useState<Record<string, FiringDraft>>({});
  const [shipForm, setShipForm] = useState<ShipForm>(defaultShipForm);
  const [tableForm, setTableForm] = useState({ width: 72, depth: 48 });
  const [editingShipId, setEditingShipId] = useState<string | null>(null);
  const [activeFleetId, setActiveFleetId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<BattleView>(() => readStored(activeViewKey, normalizeBattleView) ?? 'ships');
  const [mapFocusShipId, setMapFocusShipId] = useState<string | null>(null);
  const [shipCardMode, setShipCardMode] = useState<'helm' | 'fire' | 'damage'>('helm');
  const [publicMode, setPublicMode] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  // Which game this device is running. StarGrunt is a separate game rather than a view of a match -
  // no room code, no seats - so it is a mode, not a tab. Offered only when the server has it on.
  // Read back from storage so a refresh mid-game lands on the same engine.
  const [gameMode, setGameMode] = useState<GameMode>(() => readStored(gameModeKey, normalizeGameMode) ?? 'fullthrust');
  const [features, setFeatures] = useState<FeatureFlags>({ starGrunt: false, dirtside: false });
  // Whether the last read of the server's optional engines failed. A failure used to be folded into
  // "StarGrunt and Dirtside are off" without a word, which reported a configuration the server does
  // not have - a server that was merely down at page load hid both engines for the life of the tab.
  // The ref is what the realtime link reads, since its callbacks close over the first render.
  const [featuresUnread, setFeaturesUnread] = useState(false);
  const featuresUnreadRef = useRef(false);
  const [damageUndo, setDamageUndo] = useState<{ shipId: string; shipName: string; before: DamageState } | null>(null);
  // What the app last told this player, and whether it was a refusal. Shown in the sticky
  // next-step banner so it lands where the player is looking, not at the top of a long page.
  // Empty until there is something to say: a standing "Ready." told nobody anything and took a row of
  // the banner (playtest p3, m18).
  const [notice, setNotice] = useState<Notice>({ text: '', tone: 'info', key: 0, at: 0 });
  const message = notice.text;
  const setMessage = useCallback((text: string, tone: NoticeTone = 'success') => {
    setNotice((current) => ({ text, tone, key: current.key + 1, at: Date.now() }));
  }, []);
  const reportError = useCallback((error: unknown) => showError((text) => setMessage(text, 'error'))(error), [setMessage]);
  const dismissNotice = useCallback(() => setNotice((current) => ({ ...current, text: '' })), []);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  // What the other player is doing, kept apart from what the app is telling *you*. Background
  // traffic used to share one line with error messages and simply overwrote them.
  const [activity, setActivity] = useState('');
  // True while an action that changes the game is in flight. Buttons were freely double-tappable,
  // and on a slow link a player who saw nothing happen would tap again - firing the same weapon
  // twice, or skipping a phase with two taps of Advance Turn. The guards that would have caught it
  // are computed from a snapshot that has not come back yet, so the UI did not even grey out.
  //
  // Every handler that changes the game goes through this, including the setup ones: a second tap
  // of Create Fleet is a second fleet, of Duplicate a second ship, of Bring a second copy of the
  // library fleet, and of Repair a second roll of the damage-control dice - which is the one that
  // cannot be undone by deleting anything.
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);

  /**
   * Runs one game-changing action, refusing to start a second while the first is still going.
   * The ref is what actually enforces it: two taps in the same frame both read the old state.
   */
  function run(work: () => Promise<unknown>) {
    if (busyRef.current) {
      return;
    }

    busyRef.current = true;
    setBusy(true);
    work()
      .catch(reportError)
      .finally(() => {
        busyRef.current = false;
        setBusy(false);
      });
  }
  const [connectionState, setConnectionState] = useState<'live' | 'reconnecting' | 'offline'>('offline');
  const [pendingRestore, setPendingRestore] = useState<PendingRestore | null>(null);
  const [fleetLibrary, setFleetLibrary] = useState<SavedFleet[]>(() => normalizeSavedFleets(readJson(fleetLibraryKey), defaultShipForm));
  // Set by Print Cards and consumed once the ship grid is the view on screen. Printing straight
  // after switching the view raced the render and could print the previous tab.
  const [printRequested, setPrintRequested] = useState(false);
  const [pointsLimitForm, setPointsLimitForm] = useState('0');
  const [newFleetForm, setNewFleetForm] = useState<{ name: string; faction: string; fleetColor: string } | null>(null);
  const [renameFleetForm, setRenameFleetForm] = useState<{ name: string; faction: string } | null>(null);
  const fleetImportInputRef = useRef<HTMLInputElement | null>(null);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);
  const spentDraftTurnRef = useRef<string | null>(null);
  /**
   * The newest slice of the battle log, newest first.
   *
   * The log runs to thousands of entries in a long game, and this used to reverse the whole array
   * and render every entry on every render of the app - which includes every keystroke and every
   * plot on the map, not just log changes. On a tablet that is a guaranteed stutter. The reversal
   * is now memoized on the log itself, and only the recent tail is put in the DOM; the export
   * still writes the whole thing, which is what an after-action record is for.
   */
  const logPageSize = 300;
  const recentLog = useMemo(
    () => (snapshot?.matchLog ?? []).slice(-logPageSize).reverse(),
    [snapshot?.matchLog]);
  const logHiddenCount = Math.max(0, (snapshot?.matchLog ?? []).length - recentLog.length);


  const snapshotVersionRef = useRef(-1);
  // The newest log line this device has shown, so a push can say what happened since.
  const lastLogSequence = useRef(0);
  useLayoutEffect(() => {
    lastLogSequence.current = snapshot?.matchLog?.at(-1)?.sequence ?? 0;
  }, [snapshot]);

  /**
   * The only way a snapshot reaches the board.
   *
   * Two players acting inside the same second produce overlapping work: every mutation returns the
   * state it produced, and every realtime notification starts a fresh fetch. Nothing ordered them,
   * so a reply that left the server first could land last and put the board back to a state that
   * had already been superseded. Damage appeared to un-apply, and the checklist and firing guards
   * were computed from it. It corrected itself on the next push - unless that was the turn's last
   * event, in which case the table resolved the turn against a board that was quietly out of date.
   *
   * The server stamps every snapshot with a version that only ever increases, so an older one is
   * simply dropped. This is also the one place normalization happens: before this, only the
   * explicit refetch normalized, and the twenty-odd mutation replies went in raw.
   */
  function applySnapshot(next: MatchSnapshot | null) {
    if (next === null) {
      snapshotVersionRef.current = -1;
      setSnapshotState(null);
      return;
    }

    if (next.version <= snapshotVersionRef.current) {
      return;
    }

    snapshotVersionRef.current = next.version;
    setSnapshotState(normalizeMatchSnapshot(next));
  }

  /**
   * Asks the server which optional engines it has on. A server with the engine off has no StarGrunt
   * routes at all, so this is the only way to know whether to offer it.
   *
   * A failure still means no optional engines, which is the safe answer, but it is said as what it
   * is - the server did not answer - and the read is tried again: by hand from the note, and on its
   * own once the realtime link comes up, which is the first sign the server is back. Uses only
   * setters and a ref, so a callback that closed over an old render can still call it.
   */
  function loadFeatures() {
    readFeatures()
      .then((flags) => {
        featuresUnreadRef.current = false;
        setFeaturesUnread(false);
        setFeatures(flags);
        // A stored ground mode whose engine this server has switched off would render a screen
        // with no way back, because the toggle that leaves it is only offered with the flag.
        setGameMode((current) =>
          (current === 'stargrunt' && !flags.starGrunt) || (current === 'dirtside' && !flags.dirtside)
            ? 'fullthrust'
            : current);
      })
      .catch((error: unknown) => {
        console.warn('[ForceSignal] could not read the server\'s optional engines', error);
        featuresUnreadRef.current = true;
        setFeaturesUnread(true);
        setFeatures({ starGrunt: false, dirtside: false });
      });
  }

  /** Reads the engines again if the last read failed; a read that worked is not repeated. */
  function rereadFeaturesIfUnread() {
    if (featuresUnreadRef.current) {
      loadFeatures();
    }
  }

  useEffect(() => {
    // Once, at mount; later reads are the retries above.
    loadFeatures();
  }, []);

  useEffect(() => {
    writeStorage(displayNameKey, displayName);
  }, [displayName]);
  useEffect(() => {
    writeStorage(gameModeKey, gameMode);
  }, [gameMode]);
  useEffect(() => {
    writeStorage(activeViewKey, activeView);
  }, [activeView]);

  // The drafts hold the salts that make a locked order revealable, so this is the one write in the
  // app that must not be quietly lost. It is also written first, before the much larger snapshot
  // backup below, so a store that is filling up sheds the backup rather than the salts.
  useEffect(() => {
    if (!writeStorage(draftsKey, drafts) && Object.keys(drafts).length > 0) {
      localStorage.removeItem(snapshotBackupKey);
      if (!writeStorage(draftsKey, drafts)) {
        setStorageWarning(
          'This browser will not store your order keys. Do not close the tab before revealing, and export your order keys to be safe.');
        return;
      }
    }

    setStorageWarning(null);
  }, [drafts]);

  useEffect(() => {
    writeStorage(fleetLibraryKey, fleetLibrary);
  }, [fleetLibrary]);

  // Keyed on the limit alone: re-seeding on every snapshot would overwrite what the player is
  // part-way through typing into the box.
  const pointsLimit = snapshot?.pointsLimit;
  useEffect(() => {
    if (pointsLimit !== undefined) {
      setPointsLimitForm(String(pointsLimit));
    }
  }, [pointsLimit]);

  // The local backup is a convenience, not a guarantee - an explicit snapshot export is the real
  // recovery path - so it is written without the battle log. The log is the bulk of a long match's
  // state and is what pushes this store over its quota; the export keeps the whole thing.
  useEffect(() => {
    if (!snapshot) {
      return;
    }

    const stored = { savedAt: new Date().toISOString(), snapshot: { ...snapshot, matchLog: [] } };
    if (!writeStorage(snapshotBackupKey, stored)) {
      localStorage.removeItem(snapshotBackupKey);
    }
  }, [snapshot]);

  // An order is spent once movement resolves. Drop the local drafts then, so the next turn starts
  // from a clean plot instead of previewing - or silently re-locking - last turn's helm.
  //
  // A draft holds the salt without which a locked order can never be revealed, and the salt exists
  // nowhere else. So a draft whose order is still sealed is kept even though the phase has moved
  // on: this used to clear everything the moment any snapshot arrived in the firing phase, which
  // meant the opponent advancing the turn while one of your ships was locked-but-unrevealed
  // destroyed the only copy of that salt, permanently and with no warning.
  //
  // The stale firing drafts go at the same moment. Ships move every turn, so a range typed last
  // turn describes a distance that no longer exists, and the console would happily have resolved a
  // close-range volley the map disagreed with.
  useEffect(() => {
    if (!snapshot || snapshot.phase !== 'Firing') {
      return;
    }

    const turnKey = `${snapshot.matchId}:${snapshot.turnNumber}`;
    if (spentDraftTurnRef.current === turnKey) {
      return;
    }

    spentDraftTurnRef.current = turnKey;
    setFiringDrafts({});
    setDrafts((current) => {
      const unresolved: Record<string, DraftOrder> = {};
      for (const [shipId, draft] of Object.entries(current)) {
        const status = snapshot.orderStatuses.find((entry) => entry.shipId === shipId);
        if (status?.isCommitted && !status.isRevealed) {
          unresolved[shipId] = draft;
        }
      }

      return unresolved;
    });
  }, [snapshot]);

  useEffect(() => {
    if (session) {
      writeStorage(sessionKey, session);
    }
  }, [session]);

  useEffect(() => {
    if (!session) {
      return;
    }

    loadSnapshot(session.matchId).catch(handleSessionError);

    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${apiBaseUrl}/hubs/match`)
      // The default policy tries four times over thirty seconds and then stops for good. A venue
      // wifi drop lasting longer than that left the client permanently deaf to notifications while
      // still feeling alive, because REST calls kept working - so the board quietly diverged from
      // the table for the rest of the game. This one keeps trying, backing off to half a minute.
      .withAutomaticReconnect({
        nextRetryDelayInMilliseconds: (context) =>
          Math.min(30_000, 1_000 * 2 ** Math.min(context.previousRetryCount, 5)),
      })
      .build();

    connection.on('MatchSnapshotChanged', (matchId: string, _version: number, reason: string) => {
      if (matchId === session.matchId) {
        // Background traffic goes to the activity line, never to the message line. Writing it to
        // the message line overwrote whatever error the player was reading, so a failed action
        // vanished a fraction of a second later and left no evidence it had happened at all.
        setActivity(describeActivity(reason));
        // Then what actually happened, once the match has been read: "A weapon fired." said nothing
        // about whose, at what, or what it did (playtest p4). The newest log line written since the
        // last read says that, skipping the per-ship state rows a phase change writes.
        const seenUpTo = lastLogSequence.current;
        loadSnapshot(session.matchId)
          .then((next) => {
            const newest = [...(next.matchLog ?? [])].reverse()
              .find((entry) => entry.sequence > seenUpTo && entry.category !== 'Snapshot' && entry.category !== 'Summary');
            if (newest) {
              setActivity(newest.message);
            }
          })
          .catch((error: unknown) => handleSessionError(error, true));
      }
    });

    const joinGroup = () => connection.invoke('JoinMatchGroup', session.matchId, session.participantToken);

    // The console lines below are the client's half of a two-device game: each one carries the
    // connection id the server logs against, so the two can be lined up after the fact.
    connection.onreconnecting((error) => {
      console.warn('[ForceSignal] realtime link reconnecting', connection.connectionId, error);
      setConnectionState('reconnecting');
    });
    connection.onclose((error) => {
      console.warn('[ForceSignal] realtime link closed', error);
      setConnectionState('offline');
    });

    // Automatic reconnect creates a new connection id, so group membership has to be re-established
    // or the client silently stops receiving snapshot notifications after any network blip.
    connection.onreconnected((connectionId) => {
      // "Link live" waits for the rejoin. Saying it as soon as the transport came back said the
      // board was following the match while the server had not yet put this connection in the
      // match's group - and if the rejoin failed, the chip said live for a link that would never
      // deliver another push.
      setConnectionState('reconnecting');
      // Background, both of them: nobody asked for this reconnect, so a failure here reports beside
      // the connection chip rather than over whatever the player is reading. The expired-session
      // case still takes the message line, because that is the session ending rather than a report.
      joinGroup()
        .then(() => {
          console.info('[ForceSignal] realtime link rejoined', connectionId);
          setConnectionState('live');
          rereadFeaturesIfUnread();
        })
        .catch((error: unknown) => {
          console.warn('[ForceSignal] could not rejoin the live feed', connectionId, error);
          setConnectionState('offline');
          setActivity(`Could not rejoin the live feed: ${error instanceof Error ? error.message : String(error)}`);
        });
      // Resync independently of the rejoin: if the match is gone (for example the API restarted
      // and dropped in-memory state) this is what surfaces the expired session.
      loadSnapshot(session.matchId).catch((error: unknown) => handleSessionError(error, true));
    });

    const started = connection
      .start()
      // Live once the server has accepted this seat into the match's group, not once the socket
      // opened: a refused join (a stale token, a match the server no longer has) is a link that
      // will never deliver a push.
      .then(() => joinGroup())
      .then(() => {
        console.info('[ForceSignal] realtime link live', connection.connectionId);
        setConnectionState('live');
        rereadFeaturesIfUnread();
      })
      .catch((error) => {
        console.warn('[ForceSignal] realtime link failed to start', error);
        setConnectionState('offline');
        reportError(error);
      });

    return () => {
      setConnectionState('offline');
      // Stopping while start() is still in flight throws and can leave the connection
      // running, so wait for the handshake to settle before tearing it down.
      started.finally(() => connection.stop().catch(() => undefined));
    };
    // The connection lives exactly as long as this device's seat at this match, which the two keys
    // identify; the callbacks it uses close over that same session. Listing them would tear the
    // link down and rebuild it on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.matchId, session?.participantToken]);

  const me = snapshot?.participants.find((participant) => participant.id === session?.participantId);
  const isHost = me?.role === 'Owner';
  const commands: MatchCommands = snapshot && session
    ? matchCommands(snapshot, session.participantId)
    : { ready: null, unready: null, start: null, startBlocker: null, startSummary: null, lock: null, reveal: null, advance: null, advanceWarning: null, readyBlocker: null, endBattle: false, reopenSetup: false };
  // Keyed on the two dimensions alone, so a snapshot that changes nothing about the table does not
  // overwrite a width the player is typing.
  const tableWidth = snapshot?.tableWidth;
  const tableDepth = snapshot?.tableDepth;
  useEffect(() => {
    if (tableWidth !== undefined && tableDepth !== undefined) {
      setTableForm({ width: tableWidth, depth: tableDepth });
    }
  }, [tableWidth, tableDepth]);

  useEffect(() => {
    if (printRequested && activeView === 'ships') {
      setPrintRequested(false);
      window.print();
    }
  }, [printRequested, activeView]);
  const ownedFleets = useMemo(
    () => snapshot?.fleets.filter((fleet) => fleet.ownerParticipantId === session?.participantId) ?? [],
    [snapshot?.fleets, session?.participantId],
  );
  const ownedShips = useMemo(
    () => snapshot?.ships.filter((ship) => ownedFleets.some((fleet) => fleet.id === ship.fleetId)) ?? [],
    [snapshot?.ships, ownedFleets],
  );
  const autoRevealOrders = useEffectEvent(() => {
    if (!session || !snapshot || gameMode !== 'fullthrust' || publicMode || snapshot.battleOver
      || !['OrdersLocked', 'Reveal'].includes(snapshot.phase)) {
      return;
    }

    const turnKey = `${session.matchId}:${snapshot.turnNumber}`;
    if (autoRevealedFor.current === turnKey) {
      return;
    }

    const revealableShips = ownedShips.filter((ship) => {
      const status = snapshot.orderStatuses.find((item) => item.shipId === ship.id);
      return status?.isCommitted && !status.isRevealed;
    });
    if (revealableShips.length === 0 || revealableShips.some((ship) => !drafts[ship.id])) {
      return;
    }

    autoRevealedFor.current = turnKey;
    run(revealOwnedOrders);
  });
  useEffect(() => {
    autoRevealOrders();
  }, [drafts, gameMode, ownedShips, publicMode, session, snapshot]);
  const cardPhaseKey = snapshot && me
    ? `${snapshot.matchId}:${snapshot.turnNumber}:${snapshot.phase}:${snapshot.phase === 'Firing' && snapshot.firingParticipantId === me.id ? 'mine' : 'other'}`
    : null;
  const applyCardPhase = useEffectEvent(() => {
    if (!snapshot || !me || !cardPhaseKey) {
      return;
    }

    if (snapshot.phase === 'Firing' && snapshot.firingParticipantId === me.id) {
      setShipCardMode('fire');
      const openShip = ownedShips.find((ship) => ship.id === snapshot.firingShipId);
      const activated = new Set(snapshot.activatedShipIds ?? []);
      const focusShip = openShip
        ?? ownedShips.find((ship) => !ship.isDestroyed && !activated.has(ship.id) && ship.hasTargetOnMap !== false)
        ?? ownedShips.find((ship) => !activated.has(ship.id));
      if (focusShip) {
        setMapFocusShipId(focusShip.id);
      }
    } else if (snapshot.phase === 'OrderEntry') {
      setShipCardMode('helm');
    }
  });
  useEffect(() => {
    applyCardPhase();
  }, [cardPhaseKey]);
  const activeFleet = ownedFleets.find((fleet) => fleet.id === activeFleetId) ?? ownedFleets[0];
  const activeFleetShipCount = ownedShips.filter((ship) => ship.fleetId === activeFleet?.id).length;
  const activeFleetPoints = shipsPoints(ownedShips.filter((ship) => ship.fleetId === activeFleet?.id));
  const ownedShipIds = useMemo(() => new Set(ownedShips.map((ship) => ship.id)), [ownedShips]);
  const visibleOwnedShipIds = useMemo(() => (publicMode ? new Set<string>() : ownedShipIds), [publicMode, ownedShipIds]);

  async function createMatch() {
    // The old state is cleared only once the new room exists. Clearing first threw away the order
    // keys of the match already in progress whenever the request failed - a typo'd code, or now a
    // rate-limited attempt that never reached the match logic at all.
    const response = await post<Session & { matchId: string; joinCode: string }>('/api/matches', {
      displayName,
      matchName: `${possessive(displayName)} Match`,
    });
    clearLocalMatchState();
    setSession(response);
    setMessage(`Created room ${response.joinCode}.`);
  }

  async function joinMatch() {
    // Spaces or dots between the words mean the dash (playtest M7); the server reads it so too.
    const code = normalizeJoinCode(joinCode);
    try {
      const identity = await get<MatchIdentity>(`/api/matches/by-code/${encodeURIComponent(code)}`);
      if (identity.hasUnclaimedSeats || identity.hasOfflineSeats) {
        const offline = identity.hasOfflineSeats === true;
        setPendingRestore({
          matchId: identity.matchId,
          joinCode: identity.joinCode,
          seats: await get<MatchSeat[]>(`/api/matches/${identity.matchId}/seats?joinCode=${encodeURIComponent(identity.joinCode)}`),
          note: offline ? 'Pick the admiral you were playing, or join as a new player.' : 'This room was restored from a backup.',
        });
        setMessage(offline ? 'Take your seat back, or join as a new player.' : 'Claim the seat you were playing.');
        return;
      }
      await joinOrdinaryMatch(code);
    } catch (error) {
      // Keep the room-code guidance for an unknown room, whether lookup or join found it.
      if (error instanceof ApiRequestError && error.status === 404) {
        throw new Error(`There is no room ${code || 'with that code'}. Check the room code with the host: it is four words, like PIVOT-VIOLET-SEVEN-INDIGO.`, { cause: error });
      }
      throw error;
    }
  }

  async function joinOrdinaryMatch(code: string) {
    try {
      const response = await post<Session & { matchId: string; joinCode: string }>('/api/matches/join', {
        displayName,
        joinCode: code,
      });
      clearLocalMatchState();
      setSession(response);
      setMessage(`Joined room ${response.joinCode}.`);
      // The invite has been used; a refresh should not offer to join again.
      if (window.location.search.includes('join=')) {
        window.history.replaceState(null, '', window.location.pathname);
      }
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 400 && error.message.toLowerCase().includes('battle has started')) {
        setMessage(error.message, 'error');
        return;
      }
      throw error;
    }
  }

  async function restoreFromBackupFile(file: File) {
    clearLocalMatchState();
    let backup: unknown;
    try {
      backup = JSON.parse(await file.text());
    } catch {
      throw new Error(`${file.name} is not readable as JSON. Pick a snapshot exported by ForceSignal.`);
    }

    const restored = await post<MatchRestored>('/api/matches/restore', backup);
    const codeNote = restored.reusedJoinCode ? '' : ' The old room code was taken, so this room has a new one.';
    setPendingRestore({
      matchId: restored.matchId,
      joinCode: restored.joinCode,
      seats: restored.seats,
      note: restored.lockedOrdersDropped
        ? `Restored at ${formatPhase(restored.restoredPhase)}. Locked orders could not be recovered - re-lock to continue.${codeNote}`
        : `Restored at ${formatPhase(restored.restoredPhase)}.${codeNote}`,
    });
    setMessage(`Restored into room ${restored.joinCode}. Claim your seat to take command.`);
  }

  async function claimSeat(restored: PendingRestore, seat: MatchSeat) {
    let claimed: Session;
    try {
      claimed = await post<Session>(`/api/matches/${restored.matchId}/seats/${seat.participantId}/claim`, {
        displayName: seat.displayName,
        joinCode: restored.joinCode,
      });
    } catch (error) {
      if (error instanceof ApiRequestError && error.message.toLowerCase().includes('already holds a seat')) {
        setMessage(error.message, 'error');
        return;
      }
      throw error;
    }
    setPendingRestore(null);
    setSession(claimed);
    setMessage(`Took command as ${seat.displayName}.`);
  }

  async function loadSnapshot(matchId: string) {
    // The snapshot is the whole game, so it is only for the people at the table. The token proves
    // this device is one of them; the match id proves nothing, since it is handed out by the
    // room-code lookup and echoed in every notification.
    const next = await get<MatchSnapshot>(`/api/matches/${matchId}/snapshot`, session?.participantToken);
    applySnapshot(next);
    return next;
  }

  async function createShipFromForm() {
    if (!session) {
      return;
    }

    const fleet = activeFleet ?? (await post<MatchSnapshot>(`/api/matches/${session.matchId}/fleets`, {
      participantToken: session.participantToken,
      name: shipForm.fleetName,
      faction: shipForm.faction,
      fleetColor: shipForm.fleetColor,
    })).fleets.find((item) => item.ownerParticipantId === session.participantId);
    if (!fleet) {
      throw new Error('Fleet was not returned.');
    }

    setActiveFleetId(fleet.id);
    const created = await post<MatchSnapshot>(`/api/fleets/${fleet.id}/ships`, {
      participantToken: session.participantToken,
      name: shipForm.name,
      className: shipForm.className,
      thrustRating: shipForm.thrustRating,
      initialVelocity: shipForm.currentVelocity,
      initialCourse: shipForm.currentCourse,
      startX: shipForm.positionX,
      startY: shipForm.positionY,
      hullMax: shipForm.hullMax,
      armorMax: shipForm.armorMax,
      screenRating: shipForm.screenRating,
      fireControlMax: shipForm.fireControlMax,
      pointDefenseSystems: shipForm.pointDefenseSystems,
      fighterBays: shipForm.fighterBays,
      damageControlParties: shipForm.damageControlParties,
      weapons: shipForm.weapons,
      iconKey: shipForm.iconKey,
      fighterEnduranceMax: shipForm.fighterEnduranceMax,
      fighterEnduranceUsed: shipForm.fighterEnduranceUsed,
      fighterMaxRange: shipForm.fighterMaxRange,
      fighterStatus: shipForm.fighterStatus,
      homeCarrierShipId: shipForm.homeCarrierShipId || null,
      pointsValue: shipForm.pointsValue,
    });
    applySnapshot(created);
    setShipForm((current) => ({
      ...current,
      name: nextShipName(current.name),
    }));
    // Accepted as entered, but said: a ship with no thrust and no mounts is usually a form left at
    // its blanks, and it showed as Operational with a turn cap of 12 (playtest m4).
    setMessage(shipForm.thrustRating === 0 && shipForm.weapons.length === 0
      ? `${shipForm.name} was added with no thrust and no weapons. If that is not what its record card says, open Edit Stats.`
      : 'Ship added to fleet.', shipForm.thrustRating === 0 && shipForm.weapons.length === 0 ? 'info' : undefined);
  }

  function exportOwnedFleet(format: 'json' | 'csv') {
    const fleet = activeFleet;
    if (!fleet) {
      setMessage('Create a fleet before exporting.', 'error');
      return;
    }

    const exportData = toFleetExport(fleet, ownedShips.filter((ship) => ship.fleetId === fleet.id));
    if (exportData.ships.length === 0) {
      setMessage('Add at least one ship before exporting.', 'error');
      return;
    }

    const slug = slugify(exportData.name);
    if (format === 'json') {
      downloadText(`${slug}.forcesignal-fleet.json`, 'application/json', `${JSON.stringify(exportData, null, 2)}\n`);
    } else {
      downloadText(`${slug}.forcesignal-fleet.csv`, 'text/csv', fleetExportToCsv(exportData));
    }

    setMessage(`Exported ${exportData.name} as ${format.toUpperCase()}.`);
  }

  async function importFleetFile(file: File) {
    if (!session) {
      return;
    }

    const text = await file.text();
    // The table's own screen ceiling, so a file recording more levels than this app used to allow
    // is not quietly trimmed on the way in. Zero when no profile has landed, which means no ceiling
    // of ours: the server clamps against the profile, and it is the only place that limit is known.
    const exportData = parseFleetExport(text, file.name, shipForm, snapshot?.rules?.maxScreenLevel ?? 0);
    await createFleetFromExport(exportData);
  }

  async function createFleetFromExport(exportData: FleetExport) {
    if (!session) {
      return;
    }

    if (exportData.ships.length === 0) {
      throw new Error('That fleet does not contain any ships.');
    }

    const knownFleetIds = new Set(snapshot?.fleets.map((fleet) => fleet.id) ?? []);
    const fleetSnapshot = await post<MatchSnapshot>(`/api/matches/${session.matchId}/fleets`, {
      participantToken: session.participantToken,
      name: exportData.name,
      faction: exportData.faction,
      fleetColor: exportData.fleetColor,
    });
    const fleet = fleetSnapshot.fleets.find((item) => !knownFleetIds.has(item.id) && item.ownerParticipantId === session.participantId);
    if (!fleet) {
      throw new Error('Imported fleet was not returned.');
    }

    let importedSnapshot = fleetSnapshot;
    const knownShipIds = new Set(snapshot?.ships.map((item) => item.id) ?? []);
    const importedIdsByName = new Map<string, string>();
    // Carriers first so fighter groups can be re-linked to the carrier created in this import.
    const orderedShips = [...exportData.ships].sort((left, right) => carrierImportRank(left) - carrierImportRank(right));
    for (const ship of orderedShips) {
      const carrierKey = (ship.homeCarrierName ?? '').trim().toLowerCase();
      importedSnapshot = await post<MatchSnapshot>(`/api/fleets/${fleet.id}/ships`, {
        participantToken: session.participantToken,
        name: ship.name,
        className: ship.className,
        thrustRating: ship.thrustRating,
        initialVelocity: ship.initialVelocity,
        initialCourse: ship.initialCourse,
        startX: ship.startX,
        startY: ship.startY,
        hullMax: ship.hullMax,
        armorMax: ship.armorMax,
        screenRating: ship.screenRating,
        fireControlMax: ship.fireControlMax ?? 1,
        pointDefenseSystems: ship.pointDefenseSystems ?? 0,
        fighterBays: ship.fighterBays ?? 0,
        damageControlParties: ship.damageControlParties ?? 0,
        weapons: ship.weapons,
        iconKey: ship.iconKey,
        fighterEnduranceMax: ship.fighterEnduranceMax,
        fighterEnduranceUsed: ship.fighterEnduranceUsed,
        fighterMaxRange: ship.fighterMaxRange,
        fighterStatus: ship.fighterStatus,
        homeCarrierShipId: (carrierKey ? importedIdsByName.get(carrierKey) : null) ?? null,
        pointsValue: ship.pointsValue,
      });
      for (const created of importedSnapshot.ships) {
        if (!knownShipIds.has(created.id)) {
          knownShipIds.add(created.id);
          importedIdsByName.set(created.name.trim().toLowerCase(), created.id);
        }
      }
    }

    applySnapshot(importedSnapshot);
    setActiveFleetId(fleet.id);
    setMessage(`Brought ${exportData.ships.length} ship${exportData.ships.length === 1 ? '' : 's'} (${fleetPoints(exportData)} pts) into ${exportData.name}.`);
  }

  async function setReadyState(isReady: boolean) {
    if (!session) {
      return;
    }

    applySnapshot(await setReady(session.matchId, session.participantToken, isReady));
  }

  async function startBattle() {
    if (!session) {
      return;
    }

    applySnapshot(await startMatch(session.matchId, session.participantToken));
    setMessage('Battle started. Plot your first orders.');
  }

  async function commit(ship: Ship) {
    if (!session) {
      return;
    }

    const draft = drafts[ship.id] ?? createDraftOrder();
    if (!drafts[ship.id]) {
      setDrafts((current) => ({ ...current, [ship.id]: draft }));
    }
    applySnapshot(await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/commit`, {
      participantToken: session.participantToken,
      shipId: ship.id,
      order: toOrder(draft),
      salt: draft.salt,
    }));
    setDrafts((current) => ({ ...current, [ship.id]: markLocked(draft) }));
  }

  /**
   * Asks the server where a draft would put a ship. Read-only: it locks nothing, logs nothing, and
   * deliberately does not touch the snapshot, so plotting does not wake the rest of the table.
   */
  async function previewOrder(ship: Ship, draft: DraftOrder) {
    if (!session) {
      throw new Error('A session is required to preview an order.');
    }

    return post<OrderPreview>(`/api/matches/${session.matchId}/turns/current/orders/preview`, {
      participantToken: session.participantToken,
      shipId: ship.id,
      order: toOrder(draft),
    });
  }

  /**
   * Asks whether a shot could be taken. Read-only, and held to the same checks firing is, so the
   * console shows the server's reason rather than a second opinion about it.
   */
  async function firingSolution(ship: Ship, targetShipId?: string, weaponId?: string, range = 0) {
    if (!session) {
      throw new Error('A session is required to check a firing solution.');
    }

    return post<FiringSolutionType>(`/api/matches/${session.matchId}/turns/current/firing-solution`, {
      participantToken: session.participantToken,
      attackerShipId: ship.id,
      targetShipId: targetShipId ?? null,
      weaponId: weaponId ?? null,
      range,
    });
  }

  async function reveal(ship: Ship) {
    if (!session) {
      return;
    }

    const draft = drafts[ship.id];
    if (!draft) {
      setMessage(`${ship.name} has no local order draft to reveal. Re-lock its order from this device first.`, 'error');
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/reveal`, {
      participantToken: session.participantToken,
      shipId: ship.id,
      order: toOrder(orderToReveal(draft)),
      salt: orderToReveal(draft).salt,
    }));
  }

  /**
   * Locks the fleet's orders, asking first when most ships have nothing plotted: an unplotted ship
   * holds course and speed, which is legal, but locking a fleet that has barely been touched is
   * usually a tap too early (playtest p8).
   */
  function lockIfMeant() {
    if (!snapshot) {
      return;
    }

    const open = ownedShips.filter((ship) => !ship.isDestroyed
      && !snapshot.orderStatuses.find((status) => status.shipId === ship.id)?.isCommitted);
    const unplotted = open.filter((ship) => !drafts[ship.id]);
    if (open.length > 1 && unplotted.length * 2 > open.length
      && !window.confirm(`${unplotted.length} of your ${open.length} ships have no order plotted and will hold course and speed. Lock the fleet's orders anyway?`)) {
      return;
    }

    run(lockOwnedOrders);
  }

  async function lockOwnedOrders() {
    if (!session || !snapshot) {
      return;
    }

    let latest = snapshot;
    const draftsToStore: Record<string, DraftOrder> = {};
    const shipsToLock = ownedShips.filter((ship) => (
      !ship.isDestroyed
      // A ship the player never plotted needs no order: it holds course and speed.
      && needsLock(drafts[ship.id], Boolean(latest.orderStatuses.find((status) => status.shipId === ship.id)?.isCommitted))
    ));
    for (const ship of shipsToLock) {
      const draft = drafts[ship.id] ?? createDraftOrder();
      draftsToStore[ship.id] = markLocked(draft);
      latest = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/commit`, {
        participantToken: session.participantToken,
        shipId: ship.id,
        order: toOrder(draft),
        salt: draft.salt,
      });
    }

    if (Object.keys(draftsToStore).length > 0) {
      setDrafts((current) => ({ ...current, ...draftsToStore }));
    }

    // Saying "that is my plotting done" is what closes order entry. Ships without an order hold
    // their course and speed rather than blocking the turn.
    latest = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/complete`, {
      participantToken: session.participantToken,
    });
    applySnapshot(latest);
    const holding = ownedShips.filter((ship) => (
      !ship.isDestroyed && !latest.orderStatuses.find((status) => status.shipId === ship.id)?.isCommitted
    )).length;
    const lockedNote = shipsToLock.length === 0 ? 'No new orders to lock' : `Locked ${shipsToLock.length} order${shipsToLock.length === 1 ? '' : 's'}`;
    setMessage(holding === 0
      ? `${lockedNote}. Plotting closed.`
      : `${lockedNote}. Plotting closed; ${holding} ship${holding === 1 ? ' holds' : 's hold'} course and speed.`);
  }

  /**
   * Takes back "that is my plotting done", so the ships still holding course can be given an order.
   *
   * Locking a fleet declares the plotting closed in the same tap, which is right nearly always and
   * wrong exactly once: when the tap came before the orders did. The orders already committed stay
   * committed - a lock is a promise - but the turn stops waiting to be advanced, and anything that
   * was going to drift can still be plotted.
   */
  async function resumePlotting() {
    if (!session) {
      return;
    }

    const reopened = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/complete`, {
      participantToken: session.participantToken,
      complete: false,
    });
    applySnapshot(reopened);
    setMessage('Plotting reopened. Change any order and lock again.');
  }

  async function revealOwnedOrders() {
    if (!session || !snapshot) {
      return;
    }

    let latest = snapshot;
    const revealableShips = ownedShips.filter((ship) => {
      const status = latest.orderStatuses.find((item) => item.shipId === ship.id);
      return status?.isCommitted && !status.isRevealed && drafts[ship.id];
    });
    const missingDraftShips = ownedShips.filter((ship) => {
      const status = latest.orderStatuses.find((item) => item.shipId === ship.id);
      return status?.isCommitted && !status.isRevealed && !drafts[ship.id];
    });

    try {
      for (const ship of revealableShips) {
        const draft = drafts[ship.id];
        latest = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/orders/reveal`, {
          participantToken: session.participantToken,
          shipId: ship.id,
          order: toOrder(orderToReveal(draft)),
          salt: orderToReveal(draft).salt,
        });
      }
    } catch (error) {
      applySnapshot(latest);
      throw error;
    }

    applySnapshot(latest);
    setMessage(missingDraftShips.length > 0
      ? `${missingDraftShips.length} locked friendly order${missingDraftShips.length === 1 ? '' : 's'} need the original local draft before reveal.`
      : revealableShips.length === 0 ? 'No friendly locked orders need reveal.' : `Revealed ${revealableShips.length} friendly ${revealableShips.length === 1 ? 'order' : 'orders'}.`);
  }

  async function updateDamage(ship: Ship, patch: Partial<DamageState>, trackUndo = true) {
    if (!session) {
      return;
    }

    if (trackUndo) {
      setDamageUndo({ shipId: ship.id, shipName: ship.name, before: captureDamageState(ship) });
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ships/${ship.id}/damage`, {
      participantToken: session.participantToken,
      hullDamage: ship.hullDamage,
      armorDamage: ship.armorDamage,
      fireControlDamage: ship.fireControlDamage,
      driveDamage: ship.driveDamage,
      weaponDamage: ship.weaponDamage,
      ...patch,
    }));
  }

  async function undoLastDamage() {
    if (!damageUndo || !snapshot) {
      setMessage('No damage change to undo.', 'error');
      return;
    }

    const ship = snapshot.ships.find((item) => item.id === damageUndo.shipId);
    if (!ship) {
      setDamageUndo(null);
      setMessage('Undo target is no longer available.', 'error');
      return;
    }

    await updateDamage(ship, damageUndo.before, false);
    setMessage(`Restored ${damageUndo.shipName} damage record.`);
    setDamageUndo(null);
  }

  async function updateProfile(ship: Ship, form: ShipForm) {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ships/${ship.id}/profile`, {
      participantToken: session.participantToken,
      name: form.name,
      className: form.className,
      thrustRating: form.thrustRating,
      currentVelocity: form.currentVelocity,
      currentCourse: form.currentCourse,
      hullMax: form.hullMax,
      armorMax: form.armorMax,
      positionX: form.positionX,
      positionY: form.positionY,
      screenRating: form.screenRating,
      fireControlMax: form.fireControlMax,
      pointDefenseSystems: form.pointDefenseSystems,
      fighterBays: form.fighterBays,
      damageControlParties: form.damageControlParties,
      weapons: form.weapons,
      iconKey: form.iconKey,
      fighterEnduranceMax: form.fighterEnduranceMax,
      fighterEnduranceUsed: form.fighterEnduranceUsed,
      fighterMaxRange: form.fighterMaxRange,
      fighterStatus: form.fighterStatus,
      homeCarrierShipId: form.homeCarrierShipId || null,
      pointsValue: form.pointsValue,
    }));
    setEditingShipId(null);
    setMessage(`${form.name} updated.`);
  }

  async function duplicateShip(ship: Ship) {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ships/${ship.id}/duplicate`, {
      participantToken: session.participantToken,
      name: nextShipName(ship.name),
    }));
    setMessage(`${ship.name} duplicated.`);
  }

  async function removeOwnedShip(ship: Ship) {
    if (!session) return;
    applySnapshot(await removeShip(session.participantToken, ship.id));
    if (mapFocusShipId === ship.id) setMapFocusShipId(null);
    if (editingShipId === ship.id) setEditingShipId(null);
    setMessage(`${ship.name} removed.`);
  }

  async function removeOwnedFleet(fleet: (typeof ownedFleets)[number]) {
    if (!session) return;
    applySnapshot(await removeFleet(session.participantToken, fleet.id));
    if (activeFleetId === fleet.id) setActiveFleetId(null);
    setMessage(`${fleet.name} removed.`);
  }

  async function renameOwnedFleet(fleet: (typeof ownedFleets)[number]) {
    if (!session || !renameFleetForm) return;
    applySnapshot(await updateFleet(session.participantToken, fleet.id, {
      name: renameFleetForm.name,
      faction: renameFleetForm.faction,
      fleetColor: null,
    }));
    setRenameFleetForm(null);
    setMessage('Fleet renamed.');
  }

  async function repairAll(ship: Ship) {
    await updateDamage(ship, {
      hullDamage: 0,
      armorDamage: 0,
      fireControlDamage: 0,
      driveDamage: 0,
      weaponDamage: 0,
    });
  }

  async function updateFighterOperations(ship: Ship, patch: Partial<Pick<Ship, 'fighterStatus' | 'fighterEnduranceUsed' | 'fighterEnduranceMax' | 'fighterMaxRange' | 'homeCarrierShipId'>>) {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ships/${ship.id}/fighter-ops`, {
      participantToken: session.participantToken,
      fighterStatus: patch.fighterStatus ?? ship.fighterStatus,
      fighterEnduranceUsed: patch.fighterEnduranceUsed ?? ship.fighterEnduranceUsed,
      fighterEnduranceMax: patch.fighterEnduranceMax ?? ship.fighterEnduranceMax,
      fighterMaxRange: patch.fighterMaxRange ?? ship.fighterMaxRange,
      homeCarrierShipId: patch.homeCarrierShipId === undefined ? ship.homeCarrierShipId ?? null : patch.homeCarrierShipId || null,
    }));
    setMessage(`${ship.name} fighter ops updated.`);
  }

  async function createOrdnanceMarker(sourceShip: Ship, patch: Partial<OrdnanceMarker>) {
    if (!session || !snapshot) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/matches/${session.matchId}/ordnance`, {
      participantToken: session.participantToken,
      name: patch.name || `${sourceShip.name} Salvo`,
      markerType: patch.markerType || 'Missile',
      sourceShipId: sourceShip.id,
      targetShipId: patch.targetShipId || null,
      positionX: patch.positionX ?? sourceShip.positionX,
      positionY: patch.positionY ?? sourceShip.positionY,
      course: patch.course ?? sourceShip.currentCourse,
      speed: patch.speed ?? Math.max(6, sourceShip.currentVelocity),
      enduranceRemaining: patch.enduranceRemaining ?? 1,
      attackDice: patch.attackDice ?? 2,
      maxRange: patch.maxRange ?? 24,
      status: patch.status ?? 'Active',
    }));
    setMessage(`${sourceShip.name} launched an ordnance marker.`);
  }

  async function updateOrdnanceMarker(marker: OrdnanceMarker, patch: Partial<OrdnanceMarker>) {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ordnance/${marker.id}`, {
      participantToken: session.participantToken,
      name: patch.name ?? marker.name,
      markerType: patch.markerType ?? marker.markerType,
      targetShipId: patch.targetShipId === undefined ? marker.targetShipId ?? null : patch.targetShipId || null,
      positionX: patch.positionX ?? marker.positionX,
      positionY: patch.positionY ?? marker.positionY,
      course: patch.course ?? marker.course,
      speed: patch.speed ?? marker.speed,
      enduranceRemaining: patch.enduranceRemaining ?? marker.enduranceRemaining,
      attackDice: patch.attackDice ?? marker.attackDice,
      maxRange: patch.maxRange ?? marker.maxRange,
      status: patch.status ?? marker.status,
    }));
    setMessage(`${marker.name} marker updated.`);
  }

  async function removeOrdnanceMarker(marker: OrdnanceMarker) {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/ordnance/${marker.id}/remove`, {
      participantToken: session.participantToken,
    }));
    setMessage(`${marker.name} marker removed.`);
  }

  async function fireWeapon(ship: Ship, draft: FiringDraft) {
    if (!session) {
      return;
    }

    const fired = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/fire`, {
      participantToken: session.participantToken,
      attackerShipId: ship.id,
      targetShipId: draft.targetShipId,
      weaponId: draft.weaponId,
      range: draft.range,
      // The arc is left for the server to work out. It recomputes it authoritatively from the two
      // positions either way, and treats anything sent as a cross-check to disagree with - so
      // sending one only creates a second opinion that can be wrong.
      arc: null,
      targetSystem: draft.targetSystem ?? null,
      targetSystemWeaponId: draft.targetSystemWeaponId ?? null,
    });
    applySnapshot(fired);
    const target = fired.ships.find((item) => item.id === draft.targetShipId);
    setMessage(`${ship.name} fired at ${target?.name ?? 'target'} at range ${draft.range}.`);
  }

  async function attemptRepairs(ship: Ship, jobs: RepairJob[]) {
    if (!session || jobs.length === 0) {
      return;
    }

    const repaired = await post<MatchSnapshot>(`/api/ships/${ship.id}/repair`, {
      participantToken: session.participantToken,
      jobs: jobs.map((job) => ({ kind: job.kind, weaponId: job.weaponId ?? null, parties: job.parties })),
    });
    applySnapshot(repaired);
    const note = repaired.matchLog.find((entry) => entry.category === 'Repair');
    setMessage(note?.message ?? `${ship.name} worked its damage control.`);
  }

  async function moveFighterGroup(ship: Ship, x: number, y: number) {
    if (!session) {
      return;
    }

    const flown = await post<MatchSnapshot>(`/api/matches/${session.matchId}/fighters/move`, {
      participantToken: session.participantToken,
      shipId: ship.id,
      positionX: x,
      positionY: y,
    });
    applySnapshot(flown);
    setMessage(`${ship.name} flew to ${x.toFixed(1)}, ${y.toFixed(1)}.`);
  }

  async function ceaseFire(ship: Ship) {
    if (!session) {
      return;
    }

    const closed = await post<MatchSnapshot>(`/api/matches/${session.matchId}/turns/current/cease-fire`, {
      participantToken: session.participantToken,
      shipId: ship.id,
    });
    applySnapshot(closed);
    setMessage(`${ship.name} finished firing. Any threshold checks it earned have been rolled.`);
  }

  async function updateRulesProfile(rules: RulesProfile) {
    if (!session) {
      return;
    }

    const switched = await post<MatchSnapshot>(`/api/matches/${session.matchId}/rules-profile`, {
      participantToken: session.participantToken,
      rules,
    });
    applySnapshot(switched);
    setMessage(switched.matchLog.find((entry) => entry.message.startsWith('Playing against'))?.message
      ?? `Now playing against '${rules.name}'.`);
  }

  async function updatePointsLimit() {
    if (!session) {
      return;
    }

    const limit = Math.max(0, Math.min(99999, Math.round(Number(pointsLimitForm) || 0)));
    applySnapshot(await post<MatchSnapshot>(`/api/matches/${session.matchId}/points-limit`, {
      participantToken: session.participantToken,
      pointsLimit: limit,
    }));
    setMessage(limit === 0 ? 'Points limit cleared.' : `Points limit set to ${limit} per player.`);
  }

  async function createAdditionalFleet() {
    if (!session || !newFleetForm) {
      return;
    }

    const knownFleetIds = new Set(snapshot?.fleets.map((fleet) => fleet.id) ?? []);
    const created = await post<MatchSnapshot>(`/api/matches/${session.matchId}/fleets`, {
      participantToken: session.participantToken,
      name: newFleetForm.name,
      faction: newFleetForm.faction,
      fleetColor: newFleetForm.fleetColor,
    });
    const fleet = created.fleets.find((item) => !knownFleetIds.has(item.id) && item.ownerParticipantId === session.participantId);
    if (!fleet) {
      throw new Error('New fleet was not returned.');
    }

    applySnapshot(created);
    setActiveFleetId(fleet.id);
    setNewFleetForm(null);
    setMessage(`${fleet.name} created. Ships you add now join this fleet.`);
  }

  function saveActiveFleetToLibrary() {
    if (!activeFleet) {
      setMessage('Create a fleet before saving it to the library.', 'error');
      return;
    }

    const exportData = toFleetExport(activeFleet, ownedShips.filter((ship) => ship.fleetId === activeFleet.id));
    if (exportData.ships.length === 0) {
      setMessage('Add at least one ship before saving this fleet.', 'error');
      return;
    }

    setFleetLibrary((current) => [
      { savedAt: new Date().toISOString(), fleet: exportData },
      ...current.filter((entry) => entry.fleet.name.toLowerCase() !== exportData.name.toLowerCase()),
    ]);
    setMessage(`Saved ${exportData.name} (${fleetPoints(exportData)} pts) to this device's library.`);
  }

  async function bringLibraryFleet(entry: SavedFleet) {
    await createFleetFromExport(entry.fleet);
  }

  function removeLibraryFleet(entry: SavedFleet) {
    setFleetLibrary((current) => current.filter((item) => item !== entry));
    setMessage(`Removed ${entry.fleet.name} from the library.`);
  }

  async function updateTable() {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(`/api/matches/${session.matchId}/table`, {
      participantToken: session.participantToken,
      tableWidth: tableForm.width,
      tableDepth: tableForm.depth,
    }));
    setMessage(`Table set to ${tableForm.width} x ${tableForm.depth}.`);
  }

  function exportAfterAction(format: 'json' | 'csv' | 'md') {
    if (!snapshot) {
      return;
    }

    const baseName = `${slugify(snapshot.name)}-turn-${snapshot.turnNumber}-aar`;
    if (format === 'json') {
      downloadText(`${baseName}.json`, 'application/json', `${JSON.stringify(snapshot, null, 2)}\n`);
      setMessage('After-action report exported as JSON.');
      return;
    }

    if (format === 'csv') {
      downloadText(`${baseName}.csv`, 'text/csv', matchLogToCsv(snapshot));
      setMessage('After-action report exported as CSV.');
      return;
    }

    downloadText(`${baseName}.md`, 'text/markdown', matchLogToMarkdown(snapshot));
    setMessage('After-action report exported as Markdown.');
  }

  function exportSnapshotBackup() {
    if (!snapshot) {
      setMessage('No match snapshot to save.', 'error');
      return;
    }

    downloadText(`${slugify(snapshot.name)}-turn-${snapshot.turnNumber}-snapshot.json`, 'application/json', `${JSON.stringify({ savedAt: new Date().toISOString(), snapshot }, null, 2)}\n`);
    setMessage('Local match snapshot exported.');
  }

  function printShipCards() {
    setActiveView('ships');
    setPrintRequested(true);
  }

  function applyOrderToOwnedFleet(sourceShipId: string) {
    const sourceDraft = draftFor(sourceShipId, drafts);
    // Destroyed ships and ships already holding a locked order are both left out, for the reasons
    // set out in `lib/orders.ts`. This reports what it skipped rather than doing it quietly,
    // because one tap would otherwise reach a whole squadron.
    const { eligible, lockedOut } = fleetCopyTargets(ownedShips, snapshot?.orderStatuses);
    const skipped = lockedOut.length;
    if (eligible.length === 0) {
      setMessage(
        skipped > 0
          ? 'Every ship that could take this order has already locked one. Reveal or advance the turn first.'
          : 'No ship is able to take that order.',
      );
      return;
    }

    setDrafts((current) => {
      const next = { ...current };
      for (const ship of eligible) {
        next[ship.id] = {
          ...sourceDraft,
          salt: draftFor(ship.id, current).salt,
        };
      }

      return next;
    });
    setMessage(
      skipped > 0
        ? `Order copied to ${eligible.length} ${eligible.length === 1 ? 'ship' : 'ships'}. ${skipped} already locked ${skipped === 1 ? 'was' : 'were'} left alone.`
        : 'Order copied to your fleet.',
    );
  }

  async function endBattle() {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(
      `/api/matches/${session.matchId}/end`,
      { participantToken: session.participantToken },
      session.participantToken,
    ));
  }

  async function reopenSetupAction() {
    if (!session) return;
    applySnapshot(await reopenSetup(session.matchId, session.participantToken));
    setMessage('Back in fleet setup. Everyone needs to press Ready again.');
  }

  /**
   * Max Accel and Max Decel: all of a ship's thrust on its speed. Turns share the same thrust, so the
   * clamp takes plotted turns away to make room - which it used to do without a word (playtest
   * m12). The order stands as clamped; the notice says what went.
   */
  function plotAtFullThrust(ship: Ship, thrust: number, draft: DraftOrder, velocityDelta: number) {
    const next = clampDraftForShip(thrust, { ...draft, velocityDelta }, ship.currentVelocity);
    updateDraft(ship.id, next);
    const lost = totalTurnSteps(draft) - totalTurnSteps(next);
    if (lost > 0) {
      setMessage(
        `${velocityDelta > 0 ? 'Max Accel' : 'Max Decel'} spends all of ${possessive(ship.name)} thrust on speed, so ${lost} plotted turn step${lost === 1 ? ' was' : 's were'} cleared.`,
        'info',
      );
    }
  }

  async function advanceTurn() {
    if (!session) {
      return;
    }

    applySnapshot(await post<MatchSnapshot>(
      `/api/matches/${session.matchId}/turns/current/advance`,
      {},
      session.participantToken,
    ));
  }

  function clearSession() {
    clearLocalMatchState();
    setSession(null);
  }

  function clearLocalMatchState() {
    localStorage.removeItem(sessionKey);
    localStorage.removeItem(draftsKey);
    setDrafts({});
    setFiringDrafts({});
    setEditingShipId(null);
    setActiveFleetId(null);
    // The board goes with the rest of it, and this is the load-bearing half. Version numbers are
    // per match and start again from one, so a device leaving a long game and joining a fresh room
    // carried a high water mark into it: applySnapshot drops anything at or below the version it
    // last saw, and the new room's first snapshot is version 1. The join succeeded, the request
    // returned the right board, and the screen went on showing the previous match's room code and
    // fleet - until that room happened to out-number the one before it.
    applySnapshot(null);
  }

  // Called for the snapshot loads that keep a stored session alive. A 404 means the match is gone;
  // a 403 means this device's token no longer opens it, which for a session read back out of
  // storage comes to the same thing - nothing this screen can do will make it work again, so the
  // only useful answer is to let go and offer the join form.
  //
  // `background` says whether the player asked for this. The success path of background traffic was
  // already routed to the activity line, with the reason written beside it: writing it to the
  // message line overwrote whatever the player was reading. The failure path was not, so the shape
  // it was fixed for came straight back through it - your shot is refused with a specific reason,
  // the opponent moves a ship half a second later, that push-triggered GET times out on venue wifi,
  // and the reason your shot failed is replaced by "The ForceSignal server did not answer within 15
  // seconds". The refusal was the only copy of that information and it is gone.
  //
  // The session-expired branch is deliberately not background-aware. It is not a report about
  // traffic, it is the session ending underneath the player, and every control on the screen has
  // just stopped working - so it takes the message line whoever asked.
  function handleSessionError(error: unknown, background = false) {
    if (error instanceof ApiRequestError && (error.status === 404 || error.status === 403)) {
      clearSession();
      setMessage('Match session expired. Create or join a room again.', 'error');
      return;
    }

    if (background) {
      setActivity(`Could not refresh: ${error instanceof Error ? error.message : String(error)}`);
      return;
    }

    reportError(error);
  }

  // On a phone the tabs sit well above the map, and switching to it left the table below the fold
  // under the banner. Bring the map up to the top of the screen when it is chosen.
  const previousViewRef = useRef(activeView);
  useEffect(() => {
    if (previousViewRef.current !== activeView && activeView === 'map' && window.matchMedia?.('(max-width: 720px)').matches) {
      document.querySelector('.play-map-view')?.scrollIntoView?.({ block: 'start' });
    }

    previousViewRef.current = activeView;
  }, [activeView]);

  // The primary match command, repeated in the banner. On a phone the sidebar that holds the
  // commands is thousands of pixels down the page; the banner is always on screen.
  const bannerAction: BannerAction | null = commands.ready === 'primary'
    ? { label: 'Ready', onClick: () => run(() => setReadyState(true)), disabled: busy }
    : commands.start === 'primary'
      ? { label: 'Start battle', onClick: () => { if (commands.startSummary && window.confirm(commands.startSummary)) run(startBattle); }, disabled: busy }
      : commands.lock === 'primary'
      ? { label: 'Lock Fleet Orders', onClick: () => lockIfMeant(), disabled: busy }
      : commands.reveal === 'primary'
        ? { label: 'Reveal Fleet Orders', onClick: () => run(revealOwnedOrders), disabled: busy }
        : commands.advance === 'primary'
          ? { label: 'Advance Turn', onClick: () => run(advanceTurn), disabled: busy }
          : null;

  // A message is about the phase it was said in. Once the match moves on it is old news, and a
  // "Ship added to fleet." still showing in the firing phase reads as something that just happened.
  // The exception is the message from the action that moved the phase on - "Locked 2 orders" lands
  // in the same moment as the phase it caused - so only one said before the change is cleared.
  const phaseKey = snapshot ? `${snapshot.matchId}:${snapshot.turnNumber}:${snapshot.phase}` : '';
  const shownPhaseRef = useRef(phaseKey);
  const noticeAtRef = useRef(notice.at);
  noticeAtRef.current = notice.at;
  useEffect(() => {
    if (shownPhaseRef.current && phaseKey && shownPhaseRef.current !== phaseKey && Date.now() - noticeAtRef.current > 1500) {
      dismissNotice();
    }

    shownPhaseRef.current = phaseKey;
  }, [phaseKey, dismissNotice]);

  return (
    <main className={publicMode ? 'shell public-mode' : 'shell'}>
      {helpOpen ? (
        <Suspense fallback={null}>
          <HelpGuide
            currentStepId={helpStepFor(gameMode === 'fullthrust' && snapshot ? {
              phase: snapshot.phase,
              rulesPlayable: gapsIn(snapshot.rules ?? blankRulesProfile).length === 0,
              shipCount: snapshot.ships.length,
            } : null)}
            onClose={() => setHelpOpen(false)}
          />
        </Suspense>
      ) : null}
      <section className="topbar">
        <div>
          <h1>ForceSignal</h1>
          <p>Space fleet tabletop companion for synchronized orders and battle records.</p>
        </div>
        <div className="topbar-status">
          {!publicMode ? (
            <button className="ghost help-open" type="button" aria-haspopup="dialog" onClick={() => setHelpOpen(true)}>How to play</button>
          ) : null}
          {/* The phase and the link chip describe the Full Thrust match; under a ground engine they
              would be describing a screen that is not showing. */}
          <strong>
            {gameMode === 'stargrunt'
              ? 'StarGrunt II'
              : gameMode === 'dirtside'
                ? 'Dirtside II'
                : snapshot
                  ? `${formatPhase(snapshot.phase)} · Turn ${snapshot.turnNumber}${snapshot.tableWidth ? ` · ${snapshot.tableWidth}x${snapshot.tableDepth}` : ''}`
                  : 'No match'}
          </strong>
          {session && gameMode === 'fullthrust' && !publicMode ? (
            // The room code lives at the foot of the sidebar, which on a phone is the foot of a very
            // long page. This keeps it one tap from anywhere.
            <button
              className="ghost room-chip"
              type="button"
              aria-label={`Room ${snapshot?.joinCode ?? session.joinCode}: show the code and invite link`}
              onClick={() => document.querySelector('.room-code')?.scrollIntoView({ block: 'center' })}
            >Room {snapshot?.joinCode ?? session.joinCode}</button>
          ) : null}
          {session && gameMode === 'fullthrust' ? (
            <span className={`link-state ${connectionState}`} title={`Realtime link ${connectionState}`}>
              {connectionState === 'live' ? 'Link live' : connectionState === 'reconnecting' ? 'Reconnecting' : 'Link lost'}
            </span>
          ) : null}
          {publicMode ? (
            // The side panel that owns the toggle is hidden in public mode, so the exit lives here.
            <button className="ghost" type="button" onClick={() => setPublicMode(false)}>Exit Public Display</button>
          ) : null}
          {featuresUnread && !publicMode ? (
            <span className="features-note" role="status">
              The server did not say which other games it offers, so StarGrunt and Dirtside are hidden for now.
              {' '}
              <button className="ghost" type="button" onClick={loadFeatures}>Check Again</button>
            </span>
          ) : null}
          {features.starGrunt && !publicMode ? (
            <button
              className="ghost"
              type="button"
              onClick={() => setGameMode((current) => (current === 'stargrunt' ? 'fullthrust' : 'stargrunt'))}
            >
              {gameMode === 'stargrunt' ? 'Back to Full Thrust' : 'StarGrunt II'}
            </button>
          ) : null}
          {features.dirtside && !publicMode ? (
            <button
              className="ghost"
              type="button"
              onClick={() => setGameMode((current) => (current === 'dirtside' ? 'fullthrust' : 'dirtside'))}
            >
              {gameMode === 'dirtside' ? 'Back to Full Thrust' : 'Dirtside II'}
            </button>
          ) : null}
        </div>
      </section>
      {gameMode === 'fullthrust' && session && !publicMode ? (
        <NextStepBanner
          step={snapshot ? nextStep(snapshot, session.participantId) : null}
          notice={notice}
          onDismiss={dismissNotice}
          action={bannerAction}
          secondary={commands.unready ? { label: 'Not ready', onClick: () => run(() => setReadyState(false)), disabled: busy } : null}
        />
      ) : null}

      <section className="legal-notice" aria-label="Unofficial companion notice">
        <div>
          <strong>Unofficial companion</strong>
          <p>ForceSignal is an unofficial tabletop companion. It is not affiliated with, endorsed by, or sponsored by Ground Zero Games.</p>
          <p>Full Thrust and Ground Zero Games are trademarks/property of their respective owners. Use your own legally obtained rules and fleet data.</p>
          {/* Creative Commons Attribution requires the artists to be credited wherever the work is
              distributed, and this project distributes the sheet in its source tree - so the credit
              stays whether or not a screen draws one. What changed is the claim: this used to read
              as though the app used the icons, and no screen does. `UnitIcon.tsx` is imported by
              nothing but its own test, so the set never reaches the bundle. Crediting artwork the
              app does not show is over-generous rather than false; saying it shows it would have
              been false. `unitIconCreditIsTrue` in UnitIcon.test.ts fails if either half of that
              stops being so - including on the day somebody wires the icons up and the sentence
              needs to go back to the stronger one. */}
          {/* The marker, not the prose, is what UnitIcon.test.ts reads. The first version of that
              guard matched on the sentence and was vacuous: JSX reflows, "no screen draws one yet"
              was split across two source lines, and both branches of the check passed against a
              string that appears nowhere. An attribute cannot be line-wrapped, so this says the
              same thing in a form a guard can actually see. Change it to "shipped-and-shown" on
              the day a screen renders one, and rewrite the sentence below to match. */}
          <p className="icon-credit" data-icon-status="shipped-not-shown">
            Ground unit artwork by Lorc, Delapouite, Skoll and sbed, from{' '}
            <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>
            {' '}under{' '}
            <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.
            The set ships with this project and is credited as that licence requires; no screen draws
            one yet. Ship icons are original to ForceSignal.
          </p>
        </div>
        <a href={officialRulesUrl} target="_blank" rel="noreferrer">Rules</a>
      </section>

      {gameMode === 'stargrunt' ? <Suspense fallback={<p className="constraint-line">Loading StarGrunt…</p>}><StarGruntView /></Suspense> : null}

      {gameMode === 'dirtside' ? <Suspense fallback={<p className="constraint-line">Loading Dirtside…</p>}><DirtsideView /></Suspense> : null}

      {gameMode === 'fullthrust' && !session && pendingRestore ? (
        <section className="panel seat-picker" aria-label="Claim a seat">
          <div>
            <span className="label">Restored room</span>
            <h2>{pendingRestore.joinCode}</h2>
            <p className="privacy">{pendingRestore.note}{pendingRestore.note === 'This room was restored from a backup.' ? ' Pick the admiral you were playing - fleets follow the seat.' : ''}</p>
          </div>
          <p className="auth-status" role={notice.tone === 'error' ? 'alert' : 'status'}>{message}</p>
          {pendingRestore.seats.map((seat) => (
            <button
              key={seat.participantId}
              type="button"
              className={seat.isClaimed && seat.isOnline !== false ? 'ghost' : undefined}
              disabled={(seat.isClaimed && seat.isOnline !== false) || busy}
              onClick={() => run(() => claimSeat(pendingRestore, seat))}
            >
              {seat.displayName} · {seat.role} · {seat.fleetCount} fleet{seat.fleetCount === 1 ? '' : 's'}, {seat.shipCount} ship{seat.shipCount === 1 ? '' : 's'}{seat.isClaimed && seat.isOnline === false ? ' · take this seat back' : seat.isClaimed ? ' · online' : ''}
            </button>
          ))}
          {pendingRestore.note === 'Pick the admiral you were playing, or join as a new player.' ? (
            <button className="ghost" type="button" disabled={busy} onClick={() => run(() => joinOrdinaryMatch(pendingRestore.joinCode))}>Join as a new player</button>
          ) : null}
          <button className="ghost" type="button" onClick={() => setPendingRestore(null)}>Cancel</button>
        </section>
      ) : gameMode !== 'fullthrust' ? null : !session ? (
        <section className="panel auth-grid" aria-label="Create or join match">
          {/* Forms, so Enter in either field does what its button does (playtest m9). Laid out as if
              the forms were not there (display: contents), so the grid is unchanged. */}
          <form className="auth-form" onSubmit={(event) => { event.preventDefault(); run(createMatch); }}>
            <label>
              Display name
              <input value={displayName} onChange={(event) => setDisplayName(event.target.value)} />
            </label>
            <button type="submit" disabled={busy}>Create Match</button>
          </form>
          <form className="auth-form" onSubmit={(event) => { event.preventDefault(); run(joinMatch); }}>
            <label>
              Room code
              <input value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} />
            </label>
            <button type="submit" disabled={busy}>Join Match</button>
          </form>
          <p className="privacy auth-wide">
            One player creates a match and reads out the room code; the other joins with it.{' '}
            <button className="link-button" type="button" onClick={() => setHelpOpen(true)}>New here? How to play</button>
          </p>
          <p className={`auth-status auth-wide ${notice.tone}`} role={notice.tone === 'error' ? 'alert' : 'status'}>{message}</p>
          <button className="ghost auth-wide" type="button" onClick={() => setMessage(exportLastDeviceBackup())}>Export Last Device Backup</button>
          <button className="ghost auth-wide" type="button" onClick={() => restoreInputRef.current?.click()}>Restore Match From Backup</button>
          <input
            ref={restoreInputRef}
            className="file-input"
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) {
                run(() => restoreFromBackupFile(file));
              }
            }}
          />
        </section>
      ) : (
        <div className="workspace">
          <aside className="panel side">
            <div>
              <span className="label">Room</span>
              <RoomCode code={snapshot?.joinCode ?? session.joinCode} />
            </div>
            <div>
              <span className="label">You</span>
              <p>{me?.displayName ?? displayName} · {me?.role ?? 'Player'}</p>
            </div>
            {/* Table, rules and points are settled in fleet setup. After that they are a long way
                to scroll past on a phone to reach the commands, so they fold away - still there to
                read, and open again on a tap. Keyed on the phase so it opens itself for setup. */}
            <details className="setup-details" key={snapshot?.phase === 'FleetSetup' ? 'setup' : 'play'} open={snapshot?.phase === 'FleetSetup'}>
              <summary>Table, rules and points</summary>
              <div className="table-setup">
                <span className="label">Table</span>
                <div className="table-fields">
                  <label>
                    Width
                    <input type="number" min="24" max="144" disabled={!isHost} value={tableForm.width} onChange={(event) => setTableForm({ ...tableForm, width: wholeNumberFrom(event.target.value, 24, 24, 144) })} />
                  </label>
                  <label>
                    Depth
                    <input type="number" min="24" max="96" disabled={!isHost} value={tableForm.depth} onChange={(event) => setTableForm({ ...tableForm, depth: wholeNumberFrom(event.target.value, 24, 24, 96) })} />
                  </label>
                </div>
                {/* Host only, as the server has it: a guest saw live controls the server then refused
                    (playtest m13). */}
                {isHost
                  ? <button className="ghost" disabled={busy} onClick={() => run(updateTable)}>Set Table</button>
                  : <p className="privacy">The host sets the table.</p>}
              </div>
              <RulesProfileEditor
                value={snapshot?.rules ?? blankRulesProfile}
                editable={snapshot?.phase === 'FleetSetup' && isHost}
                lockedReason={snapshot?.phase === 'FleetSetup' && !isHost ? 'The host sets the rules profile for this match.' : undefined}
                onApply={(rules) => {
                  if (snapshot?.phase === 'FleetSetup') {
                    run(() => updateRulesProfile(rules));
                  }
                }}
              />
              <div className="table-setup">
                <span className="label">Points per player</span>
                <div className="table-fields">
                  <label>
                    Limit
                    <input
                      type="number"
                      min="0"
                      max="99999"
                      disabled={!isHost}
                      value={pointsLimitForm}
                      onChange={(event) => setPointsLimitForm(event.target.value)}
                    />
                  </label>
                  <div className="points-readout">
                    <strong>{shipsPoints(ownedShips)}</strong>
                    <small>{(snapshot?.pointsLimit ?? 0) > 0 ? `of ${snapshot?.pointsLimit}` : 'no limit'}</small>
                  </div>
                </div>
                {isHost ? <button className="ghost" disabled={busy} onClick={() => run(updatePointsLimit)}>Set Limit</button> : null}
                <p className="privacy">0 means unlimited. Only the owner can change it, which is how both sides agree to a mismatch.</p>
              </div>
            </details>
            <div className="side-actions">
              <span className="label">Match commands</span>
              {/* Only what this phase and this seat allow, with the one thing to press now as the
                  primary button. Every command used to show in every phase - Lock and Reveal during
                  setup, Advance Turn on a guest's screen where the server refuses it. */}
              {commands.ready === 'done' ? (
                <>
                  <button className="ghost" disabled>Ready ✓</button>
                  {commands.unready ? <button className="ghost" onClick={() => run(() => setReadyState(false))} disabled={busy}>Not ready</button> : null}
                </>
              ) : commands.ready ? (
                <>
                  <button className={commandClass(commands.ready)} onClick={() => run(() => setReadyState(true))} disabled={busy || Boolean(commands.readyBlocker)}>Ready</button>
                  {commands.readyBlocker ? <small className="command-blocker">{commands.readyBlocker}</small> : null}
                </>
              ) : null}
              {commands.start ? (
                <>
                  <button className={commandClass(commands.start)} onClick={() => { if (commands.startSummary && window.confirm(commands.startSummary)) run(startBattle); }} disabled={busy || commands.start === 'secondary'}>Start battle</button>
                  {commands.startBlocker ? <small className="command-blocker">{commands.startBlocker}</small> : null}
                </>
              ) : null}
              {commands.lock === 'primary' ? (
                <button className={commandClass(commands.lock)} onClick={() => lockIfMeant()} disabled={busy}>Lock Fleet Orders</button>
              ) : null}
              {/* Only while the declaration still means nothing - once everyone has closed out,
                  the phase has turned over and reopening the turn is not one player's to do. */}
              {me?.ordersComplete && snapshot?.phase === 'OrderEntry' ? (
                <button className="ghost" onClick={() => run(resumePlotting)} disabled={busy}>Resume Plotting</button>
              ) : null}
              {commands.reveal === 'primary' ? (
                <button className={commandClass(commands.reveal)} onClick={() => run(revealOwnedOrders)} disabled={busy}>Reveal Fleet Orders</button>
              ) : null}
              {commands.advance ? (
                <button
                  className={commandClass(commands.advance)}
                  onClick={() => {
                    // Ending firing early takes the shot from every ship still waiting. That is
                    // sometimes right - a player who has walked away - but never by accident.
                    if (commands.advanceWarning && !window.confirm(commands.advanceWarning)) {
                      return;
                    }

                    run(advanceTurn);
                  }}
                  disabled={busy}
                >Advance Turn</button>
              ) : null}
              {commands.endBattle ? (
                <button
                  className="ghost"
                  disabled={busy}
                  onClick={() => {
                    // For both devices and for good: the server refuses further turns once it is
                    // over, so this asks first. A snapshot saved before it can be restored to play on.
                    if (window.confirm('End the battle for everyone? No more turns can be played in this match. Save a snapshot first if you might want to play on.')) {
                      run(endBattle);
                    }
                  }}
                >End Battle</button>
              ) : null}
              {commands.reopenSetup ? (
                <button
                  className="ghost"
                  disabled={busy}
                  onClick={() => {
                    if (window.confirm('Send everyone back to fleet setup? Everyone will need to press Ready again, and the host presses Start battle. You can do this until the first order is locked.')) {
                      run(reopenSetupAction);
                    }
                  }}
                >Back to Setup</button>
              ) : null}
              <button className={publicMode ? 'ghost active' : 'ghost'} onClick={() => {
                setPublicMode((current) => !current);
                setActiveView('map');
              }}>Public Display</button>
              <button className="ghost" onClick={printShipCards}>Print Cards</button>
              <button className="ghost" onClick={exportSnapshotBackup}>Save Snapshot</button>
              <button
                className="ghost"
                onClick={() => {
                  // Directly beneath Save Snapshot, and it drops the seat this device is holding.
                  if (window.confirm(`Leave this match on this device? Your seat and ships stay in the match. You can take the seat back with the room code ${session.joinCode} while the battle is on, from this or another device. Save a snapshot first if you want to keep the match after everyone leaves.`)) {
                    clearSession();
                  }
                }}
              >Leave Device Session</button>
            </div>
          </aside>

          <section className="panel board" aria-label="Match console">
            <div className="section-head">
              <div>
                <span className="label">Profile</span>
                <h2>{formatRulesProfile(snapshot?.rules)}</h2>
                <small className="profile-note">Bring your own legally obtained rules. No official rules text or fleet lists are bundled.</small>
              </div>
              {snapshot ? (
                <div className="match-counters" aria-label="Match counters">
                  <span>{snapshot.ships.length} {snapshot.ships.length === 1 ? 'ship' : 'ships'}</span>
                  <span>{snapshot.orderStatuses.filter((status) => status.isCommitted).length}/{snapshot.ships.length} locked</span>
                  <span>{snapshot.movementResults.length} resolved</span>
                </div>
              ) : null}
              {activity ? <p className="activity-line" aria-live="polite">{activity}</p> : null}
              {storageWarning ? (
                // Losing the order keys means a locked order can never be revealed, which stops the
                // turn dead. That is worth interrupting someone over rather than logging quietly.
                <p className="storage-warning" role="alert">{storageWarning}</p>
              ) : null}
            </div>

            {snapshot?.battleOver ? (
              <BattleOverPanel
                snapshot={snapshot}
                onExportLog={() => exportAfterAction('md')}
                onSaveSnapshot={exportSnapshotBackup}
              />
            ) : null}

            {snapshot?.phase === 'FleetSetup' && activeView === 'ships' ? (
              <section className="setup-workflow" aria-label="Fleet setup workflow">
                <div className="setup-title">
                  <div>
                    <span className="label">Fleet setup</span>
                    <h3>{activeFleet?.name ?? shipForm.fleetName}</h3>
                  </div>
                  <p>Add ships, tune stats, and move fleet files before marking ready.</p>
                  <div className="setup-fleet-controls">
                    {ownedFleets.length > 1 ? (
                      <label className="active-fleet-select">
                        Active fleet
                        <select value={activeFleet?.id ?? ''} onChange={(event) => setActiveFleetId(event.target.value || null)}>
                          {ownedFleets.map((fleet) => <option key={fleet.id} value={fleet.id}>{fleet.name}</option>)}
                        </select>
                      </label>
                    ) : null}
                    {ownedFleets.length > 0 ? (
                      <button
                        className="ghost"
                        type="button"
                        onClick={() => setNewFleetForm(newFleetForm
                          ? null
                          : { name: `Fleet ${ownedFleets.length + 1}`, faction: shipForm.faction, fleetColor: shipForm.fleetColor })}
                      >
                        {newFleetForm ? 'Cancel New Fleet' : 'New Fleet'}
                      </button>
                    ) : null}
                    {activeFleet && activeFleet.ownerParticipantId === session?.participantId ? (
                      <>
                        <button className="ghost" type="button" onClick={() => setRenameFleetForm(renameFleetForm ? null : { name: activeFleet.name, faction: activeFleet.faction ?? '' })}>
                          {renameFleetForm ? 'Cancel Rename' : 'Rename Fleet'}
                        </button>
                        <button className="ghost" type="button" disabled={busy} onClick={() => {
                          const count = ownedShips.filter((ship) => ship.fleetId === activeFleet.id).length;
                          if (window.confirm(`Remove ${activeFleet.name} and its ${count} ${count === 1 ? 'ship' : 'ships'}? This cannot be undone.`)) run(() => removeOwnedFleet(activeFleet));
                        }}>Remove Fleet</button>
                      </>
                    ) : null}
                  </div>
                </div>
                {renameFleetForm && activeFleet ? (
                  <div className="fleet-identity new-fleet">
                    <label>Fleet name<input value={renameFleetForm.name} onChange={(event) => setRenameFleetForm({ ...renameFleetForm, name: event.target.value })} /></label>
                    <label>Faction<input value={renameFleetForm.faction} onChange={(event) => setRenameFleetForm({ ...renameFleetForm, faction: event.target.value })} /></label>
                    <button type="button" disabled={busy} onClick={() => run(() => renameOwnedFleet(activeFleet))}>Save Name</button>
                  </div>
                ) : null}
                {newFleetForm ? (
                  <div className="fleet-identity new-fleet">
                    <label>
                      Fleet name
                      <input value={newFleetForm.name} onChange={(event) => setNewFleetForm({ ...newFleetForm, name: event.target.value })} />
                    </label>
                    <label>
                      Faction
                      <input value={newFleetForm.faction} onChange={(event) => setNewFleetForm({ ...newFleetForm, faction: event.target.value })} />
                    </label>
                    <label>
                      Fleet color
                      <input type="color" value={newFleetForm.fleetColor} onChange={(event) => setNewFleetForm({ ...newFleetForm, fleetColor: event.target.value })} />
                    </label>
                    <button type="button" disabled={busy} onClick={() => run(createAdditionalFleet)}>Create Fleet</button>
                  </div>
                ) : null}
                {/* Once there is a fleet, the shipyard folds to one line: on a phone it was most of a
                    6,300px page with Ready at the bottom (playtest M10). Open on a tap; opens itself
                    while there is nothing to fold. */}
                <details className="setup-shipyard" key={ownedShips.length === 0 ? 'empty' : 'has-ships'} open={ownedShips.length === 0}>
                  <summary>
                    {ownedShips.length === 0
                      ? 'Add your first ship'
                      : `${ownedShips.length} ${ownedShips.length === 1 ? 'ship' : 'ships'} in your fleet · add another ship, or bring and save fleets`}
                  </summary>
                  <div className="setup-grid">
                    <div className="shipyard">
                      <span className="label">Add ship</span>
                      {ownedFleets.length === 0 ? (
                        <div className="fleet-identity">
                          <label>
                            Fleet name
                            <input value={shipForm.fleetName} onChange={(event) => setShipForm({ ...shipForm, fleetName: event.target.value })} />
                          </label>
                          <label>
                            Faction
                            <input value={shipForm.faction} onChange={(event) => setShipForm({ ...shipForm, faction: event.target.value })} />
                          </label>
                          <label>
                            Fleet color
                            <input type="color" value={shipForm.fleetColor} onChange={(event) => setShipForm({ ...shipForm, fleetColor: event.target.value })} />
                          </label>
                        </div>
                      ) : null}
                      <ShipProfileFields
                        form={shipForm}
                        onChange={setShipForm}
                        rules={snapshot?.rules}
                      />
                      <button onClick={() => run(createShipFromForm)} disabled={busy}>Add Ship</button>
                    </div>
                    <div className="fleet-transfer">
                      <span className="label">Fleet transfer</span>
                      <div className="transfer-summary">
                        <strong>{activeFleetShipCount}</strong>
                        <span>{activeFleetShipCount === 1 ? 'ship' : 'ships'} in {activeFleet?.name ?? 'this fleet'} - {activeFleetPoints} pts{(snapshot?.pointsLimit ?? 0) > 0 ? ` of ${snapshot?.pointsLimit}` : ''}</span>
                      </div>
                      <div className="quick-actions">
                        <button className="ghost" onClick={() => exportOwnedFleet('json')}>Export JSON</button>
                        <button className="ghost" onClick={() => exportOwnedFleet('csv')}>Export CSV</button>
                      </div>
                      <button className="ghost" onClick={saveActiveFleetToLibrary}>Save Fleet To Library</button>
                      <button onClick={() => fleetImportInputRef.current?.click()}>Import Fleet</button>
                      <input
                        ref={fleetImportInputRef}
                        className="file-input"
                        type="file"
                        accept=".json,.csv,application/json,text/csv"
                        onChange={(event) => {
                          const file = event.target.files?.[0];
                          event.target.value = '';
                          if (file) {
                            run(() => importFleetFile(file));
                          }
                        }}
                      />
                      <p className="privacy">Imports are for user-owned fleet data. Do not bundle official fleet lists, SSDs, logos, artwork, or copied rule text.</p>
                      {fleetLibrary.length > 0 ? (
                        <div className="fleet-library">
                          <span className="label">Fleet library - this device</span>
                          {fleetLibrary.map((entry) => {
                            const points = fleetPoints(entry.fleet);
                            const limit = snapshot?.pointsLimit ?? 0;
                            return (
                              <div className="fleet-library-row" key={`${entry.fleet.name}-${entry.savedAt}`}>
                                <div>
                                  <strong>{entry.fleet.name}</strong>
                                  <small>
                                    {entry.fleet.ships.length} {entry.fleet.ships.length === 1 ? 'ship' : 'ships'} - {points} pts
                                    {limit > 0 && points > limit ? ` - ${points - limit} over` : ''}
                                  </small>
                                </div>
                                <div className="quick-actions">
                                  <button type="button" disabled={busy} onClick={() => run(() => bringLibraryFleet(entry))}>Bring</button>
                                  <button className="ghost" type="button" onClick={() => removeLibraryFleet(entry)}>Remove</button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="privacy">Save a fleet to build a device library you can bring to any future match.</p>
                      )}
                    </div>
                  </div>
                </details>
              </section>
            ) : null}

            {activeView === 'ships' ? (
            <div className="columns">
              <div>
                <h3>Participants</h3>
                <ul className="list">
                  {snapshot?.participants.map((participant) => (
                    <li key={participant.id}>
                      <span>{participant.displayName}</span>
                      <small>{participant.role} · {participant.isReady ? 'Ready' : 'Setting up'} · {participant.isConnected ? 'Online' : 'Offline'}</small>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>Fleets</h3>
                <ul className="list">
                  {snapshot?.fleets.map((fleet) => (
                    <li key={fleet.id}>
                      <span>{fleet.name}</span>
                      <small>{fleet.faction ?? 'No faction'}</small>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
            ) : null}

            <nav className="view-tabs" aria-label="Battle views">
              <button className={activeView === 'ships' ? 'ghost active' : 'ghost'} onClick={() => setActiveView('ships')}>Ships</button>
              <button className={activeView === 'map' ? 'ghost active' : 'ghost'} onClick={() => setActiveView('map')}>Play Map</button>
              <button className={activeView === 'log' ? 'ghost active' : 'ghost'} onClick={() => setActiveView('log')}>Log</button>
            </nav>

            {snapshot ? (
              <PreTurnChecklist
                snapshot={snapshot}
                ownedShipIds={visibleOwnedShipIds}
                damageUndoLabel={damageUndo?.shipName}
                onUndoDamage={() => run(undoLastDamage)}
              />
            ) : null}

            {/* Until the player declares plotting closed; after that the orders are in. */}
            {activeView === 'ships' && snapshot?.phase === 'OrderEntry' && !snapshot.battleOver && !me?.ordersComplete ? (
              <Suspense fallback={null}>
                <FleetOrdersTable
                  ships={ownedShips}
                  drafts={drafts}
                  orderStatuses={snapshot.orderStatuses}
                  canReplot={snapshot.phase === 'OrderEntry' && !me?.ordersComplete}
                  changedShipIds={new Set(ownedShips.filter((ship) => drafts[ship.id] && changedSinceLock(drafts[ship.id])).map((ship) => ship.id))}
                  onDraftChange={updateDraft}
                  onCopyToFleet={applyOrderToOwnedFleet}
                />
              </Suspense>
            ) : null}

            {activeView === 'ships' && snapshot ? (
            <div className="ship-grid">
              {focusedFirstShips(snapshot.ships, mapFocusShipId, ownedShips[0]?.id, ownedShipIds).map((ship) => {
                const draft = draftFor(ship.id, drafts);
                const status = snapshot.orderStatuses.find((item) => item.shipId === ship.id);
                const result = snapshot.movementResults.find((item) => item.shipId === ship.id);
                // Public display shows every hull as a read-only record: no command controls.
                const canEdit = visibleOwnedShipIds.has(ship.id);
                const profilesLocked = shipProfilesLocked(snapshot);
                const isEditing = !profilesLocked && editingShipId === ship.id;
                const isFocused = mapFocusShipId === ship.id || (!mapFocusShipId && canEdit && ownedShips[0]?.id === ship.id);
                const showShipControls = canEdit && (isFocused || isEditing);
                // Helm, fire and damage are for play. In fleet setup they were a 1,600px card on a
                // phone with Lock and Reveal on it that the server could only refuse (playtest M10).
                const showPlayControls = showShipControls && snapshot.phase !== 'FleetSetup';
                // A wreck has no helm and no guns: only its damage record, which stays open so a kill
                // recorded by mistake can still be put right (playtest M1).
                const cardMode = ship.isDestroyed ? 'damage' : shipCardMode;
                const shipThrust = usableThrust(ship);
                const maxTurn = maxLegalTurn(shipThrust, draft.velocityDelta, ship.currentVelocity);
                const firingDraft = firingDraftFor(ship, snapshot.ships, firingDrafts, ownedShipIds);
                return (
                  <article className={['ship-card', isFocused ? 'focused' : '', showShipControls ? '' : 'compact'].join(' ')} key={ship.id}>
                    <div className="ship-header">
                      <div>
                        <span className="label">Ship record</span>
                        <h3>{ship.name}</h3>
                        <small>{ship.className ?? 'Unclassified'} · Thrust {ship.thrustRating}</small>
                      </div>
                      <strong className={ship.isDestroyed ? 'ship-state destroyed' : 'ship-state'}>
                        {ship.isDestroyed ? 'Destroyed' : 'Operational'}
                      </strong>
                    </div>
                    <div className="ship-alerts">
                      {/* Orders are news only while they are being written: in movement and firing a ship that
                          held course read "Awaiting orders" (playtest m3). */}
                      {ship.isDestroyed
                        ? <span className="danger">Out of action</span>
                        : !['OrderEntry', 'OrdersLocked', 'Reveal'].includes(snapshot.phase)
                          ? null
                          : status?.isCommitted ? <span>Orders locked</span> : <span className="warn">Awaiting orders</span>}
                      {ship.hullDamage > 0 || ship.armorDamage > 0 ? <span className="warn">Damage recorded</span> : <span>Undamaged</span>}
                      {ship.fireControlDamage + ship.driveDamage + ship.weaponDamage > 0 ? <span className="danger">Systems degraded</span> : null}
                      {ship.effectiveScreens > 0 ? <span>Screens {ship.effectiveScreens}</span> : null}
                    </div>

                    {canEdit ? (
                      <div className="card-actions">
                        <button className={isFocused ? 'ghost active' : 'ghost'} onClick={() => setMapFocusShipId(ship.id)}>
                          {isFocused ? 'Focused' : 'Focus'}
                        </button>
                        {!profilesLocked ? <button
                          className="ghost"
                          onClick={() => {
                            // Editing also selects, so the selected ship stays the only active planning subject.
                            setMapFocusShipId(ship.id);
                            setEditingShipId(isEditing ? null : ship.id);
                          }}
                        >
                          {isEditing ? 'Close Editor' : 'Edit Stats'}
                        </button> : <small>Profile locked: an order has been locked</small>}
                        {/* Duplicate builds a fleet; in play it put a new ship on the table mid-battle. Repair
                            All is between turns only, as the server has it; it was offered in movement and
                            firing and then refused (second playtest pass). */}
                        {showShipControls && !ship.isDestroyed && snapshot.phase === 'FleetSetup' ? <button className="ghost" disabled={busy} onClick={() => run(() => duplicateShip(ship))}>Duplicate</button> : null}
                        {showShipControls && !ship.isDestroyed && snapshot.phase === 'FleetSetup' ? <button className="ghost" disabled={busy} onClick={() => {
                          if (window.confirm(`Remove ${ship.name} from your fleet? This cannot be undone.`)) run(() => removeOwnedShip(ship));
                        }}>Remove</button> : null}
                        {showPlayControls && !ship.isDestroyed && ['OrderEntry', 'OrdersLocked'].includes(snapshot.phase) ? <button className="ghost" disabled={busy} onClick={() => run(() => repairAll(ship))}>Repair All</button> : null}
                      </div>
                    ) : null}

                    {canEdit && isEditing ? (
                      <ShipEditor
                        ship={ship}
                        rules={snapshot.rules}
                        onSave={(form) => run(() => updateProfile(ship, form))}
                        onCancel={() => setEditingShipId(null)}
                      />
                    ) : null}

                    <div className="ship-readouts">
                      <div>
                        <span className="label">Velocity</span>
                        <strong>{ship.currentVelocity}</strong>
                      </div>
                      <div>
                        <span className="label">Course</span>
                        <strong>{ship.currentCourse}</strong>
                      </div>
                      <div>
                        <span className="label">Next</span>
                        <strong>{previewCourse(ship.currentCourse, draft)}</strong>
                      </div>
                      <div>
                        <span className="label">Screens</span>
                        <strong>{ship.effectiveScreens}</strong>
                      </div>
                      <div>
                        <span className="label">Pos</span>
                        <strong>{ship.positionX.toFixed(0)},{ship.positionY.toFixed(0)}</strong>
                      </div>
                    </div>

                    {showPlayControls ? (
                      <div className="selected-action-tabs ship-card-tabs" aria-label={`${ship.name} card tools`}>
                        {ship.isDestroyed ? null : (
                          <>
                            <button className={cardMode === 'helm' ? 'ghost active' : 'ghost'} type="button" onClick={() => setShipCardMode('helm')}>Helm</button>
                            <button className={cardMode === 'fire' ? 'ghost active' : 'ghost'} type="button" onClick={() => setShipCardMode('fire')}>Fire</button>
                          </>
                        )}
                        <button className={cardMode === 'damage' ? 'ghost active' : 'ghost'} type="button" onClick={() => setShipCardMode('damage')}>Damage</button>
                      </div>
                    ) : null}

                    {showPlayControls && cardMode === 'helm' ? (
                      <section className="card-module" aria-label={`${ship.name} helm`}>
                        <span className="label">Helm</span>
                        <CourseCompass
                          currentCourse={ship.currentCourse}
                          currentVelocity={ship.currentVelocity}
                          thrustRating={shipThrust}
                          draft={draft}
                          canEdit={canEdit}
                          onDraftChange={(patch) => updateDraft(ship.id, patch)}
                        />
                      </section>
                    ) : null}

                    {showPlayControls && cardMode === 'helm' ? (
                      <>
                        <div className="order-form card-module">
                          <span className="label module-title">Order plot</span>
                          <p className="constraint-line">
                            Thrust spend {Math.abs(draft.velocityDelta) + totalTurnSteps(draft)}/{shipThrust} · turn cap {maxTurn}{ship.driveDamage > 0 ? ` · drive hits -${ship.driveDamage}` : ''}
                          </p>
                          <div className="quick-actions">
                            <button className="ghost" type="button" onClick={() => updateDraft(ship.id, resetOrderDraft(draft))}>Drift</button>
                            <button className="ghost" type="button" onClick={() => plotAtFullThrust(ship, shipThrust, draft, shipThrust)}>Max Accel</button>
                            <button className="ghost" type="button" onClick={() => plotAtFullThrust(ship, shipThrust, draft, -shipThrust)}>Max Decel</button>
                            <button className="ghost" type="button" onClick={() => applyOrderToOwnedFleet(ship.id)}>Copy Fleet</button>
                          </div>
                          <label>
                            Speed change
                            <input
                              type="number"
                              value={draft.velocityDelta}
                              onChange={(event) => updateDraft(ship.id, clampDraftForShip(shipThrust, {
                                ...draft,
                                velocityDelta: Number(event.target.value),
                              }, ship.currentVelocity))}
                            />
                          </label>
                          <label>
                            Turn
                            <input
                              type="number"
                              min="0"
                              max={maxTurn}
                              value={totalTurnSteps(draft)}
                              onChange={(event) => updateDraft(ship.id, clampDraftForShip(shipThrust, {
                                ...draft,
                                turnSteps: Number(event.target.value),
                                turnDirection: draft.turnDirection === 'None' ? 'Starboard' : draft.turnDirection,
                                turnManeuvers: Number(event.target.value) > 0
                                  ? [{ direction: draft.turnDirection === 'None' ? 'Starboard' : draft.turnDirection, steps: Number(event.target.value) }]
                                  : [],
                              }, ship.currentVelocity))}
                            />
                          </label>
                          <label>
                            Direction
                            <select
                              value={draft.turnDirection}
                              onChange={(event) => updateDraft(ship.id, clampDraftForShip(shipThrust, {
                                ...draft,
                                turnDirection: event.target.value as TurnDirection,
                                turnManeuvers: event.target.value === 'None' || totalTurnSteps(draft) === 0
                                  ? []
                                  : [{ direction: event.target.value as Exclude<TurnDirection, 'None'>, steps: totalTurnSteps(draft) }],
                              }, ship.currentVelocity))}
                            >
                              <option>None</option>
                              <option>Port</option>
                              <option>Starboard</option>
                            </select>
                          </label>
                          <div className="turn-sequence" aria-label={`${ship.name} ordered turn sequence`}>
                            <div>
                              <span className="label">Sequence</span>
                              <strong>{formatTurnSequence(draft)}</strong>
                            </div>
                            <div className="turn-chips">
                              {turnManeuversForDraft(draft).map((maneuver, index) => (
                                <button
                                  key={`${maneuver.direction}-${index}`}
                                  className="turn-chip"
                                  type="button"
                                  onClick={() => updateDraft(ship.id, turnPatchFromManeuvers(turnManeuversForDraft(draft).filter((_, itemIndex) => itemIndex !== index)))}
                                  title="Remove this turn"
                                >
                                  {maneuver.direction === 'Port' ? 'P' : 'S'}{maneuver.steps}
                                </button>
                              ))}
                            </div>
                            <div className="quick-actions">
                              <button
                                className="ghost"
                                type="button"
                                disabled={totalTurnSteps(draft) >= maxTurn}
                                onClick={() => updateDraft(ship.id, turnPatchFromManeuvers([...turnManeuversForDraft(draft), { direction: 'Port', steps: 1 }]))}
                              >
                                Port +1
                              </button>
                              <button
                                className="ghost"
                                type="button"
                                disabled={totalTurnSteps(draft) >= maxTurn}
                                onClick={() => updateDraft(ship.id, turnPatchFromManeuvers([...turnManeuversForDraft(draft), { direction: 'Starboard', steps: 1 }]))}
                              >
                                Starboard +1
                              </button>
                              <button className="ghost" type="button" onClick={() => updateDraft(ship.id, turnPatchFromManeuvers([]))}>Clear Turns</button>
                            </div>
                          </div>
                          {/* Each in its own phase: Reveal was on offer while orders were still being written,
                              and the server could only refuse it (playtest m23). */}
                          {snapshot.phase === 'OrderEntry'
                            ? <button onClick={() => run(() => commit(ship))} disabled={busy}>Lock</button>
                            : null}
                          {['OrdersLocked', 'Reveal'].includes(snapshot.phase) && status?.isCommitted && !status.isRevealed
                            ? <button onClick={() => run(() => reveal(ship))} disabled={busy}>Reveal</button>
                            : null}
                        </div>
                      </>
                    ) : null}

                    {showPlayControls && cardMode === 'fire' ? (
                      <>
                        <FiringConsole
                          ship={ship}
                          ships={snapshot.ships}
                          ownedShipIds={ownedShipIds}
                          draft={firingDraft}
                          phase={snapshot.phase}
                          rules={snapshot.rules}
                          firingResults={snapshot.firingResults}
                          onChange={(patch) => updateFiringDraft(ship.id, { ...firingDraft, ...patch })}
                          onFire={() => run(() => fireWeapon(ship, firingDraft))}
                          volleyOpen={snapshot.firingShipId === ship.id}
                          snapshotVersion={snapshot.version}
                          onFiringSolution={firingSolution}
                          canEndFire={snapshot.firingParticipantId === session.participantId && !(snapshot.activatedShipIds ?? []).includes(ship.id)}
                          onCeaseFire={() => run(() => ceaseFire(ship))}
                        />
                      </>
                    ) : null}

                    {showPlayControls && cardMode === 'damage' ? (
                      <>
                        <div className="damage-grid card-module" aria-label={`${ship.name} damage controls`}>
                          <span className="label module-title">Damage control</span>
                          {/* Every one of these reads the ship's current damage and writes it plus
                              one. Three fast taps that all read the same pre-update value would
                              record one hit, so each goes through the guard like Fire does. */}
                          <DamageControl
                            label="Hull"
                            value={ship.hullDamage}
                            max={ship.hullMax}
                            rows={ship.hullRows}
                            disabled={busy}
                            onChange={(value) => run(() => updateDamage(ship, { hullDamage: value }))}
                          />
                          <DamageControl
                            label="Armor"
                            value={ship.armorDamage}
                            max={ship.armorMax}
                            disabled={busy}
                            onChange={(value) => run(() => updateDamage(ship, { armorDamage: value }))}
                          />
                          <DamageControl
                            label="Firecon"
                            value={ship.fireControlDamage}
                            max={ship.fireControlMax ?? 1}
                            disabled={busy}
                            onChange={(value) => run(() => updateDamage(ship, { fireControlDamage: value }))}
                          />
                          <DamageControl
                            label="Drive"
                            value={ship.driveDamage}
                            max={ship.thrustRating}
                            disabled={busy}
                            onChange={(value) => run(() => updateDamage(ship, { driveDamage: value }))}
                          />
                          <DamageControl
                            label="Weapons"
                            value={ship.weaponDamage}
                            max={ship.weapons?.length ?? 0}
                            disabled={busy}
                            onChange={(value) => run(() => updateDamage(ship, { weaponDamage: value }))}
                          />
                          <div className="quick-actions damage-actions">
                            {['OrderEntry', 'OrdersLocked'].includes(snapshot.phase) ? <button className="ghost" type="button" disabled={busy} onClick={() => run(() => repairAll(ship))}>Repair</button> : null}
                            <button className="ghost" type="button" disabled={busy} onClick={() => run(() => updateDamage(ship, { fireControlDamage: ship.fireControlDamage + 1 }))}>Firecon Hit</button>
                            <button className="ghost" type="button" disabled={busy} onClick={() => run(() => updateDamage(ship, { driveDamage: ship.driveDamage + 1 }))}>Drive Hit</button>
                            <button className="ghost" type="button" disabled={busy} onClick={() => run(() => updateDamage(ship, { weaponDamage: ship.weaponDamage + 1 }))}>Weapon Hit</button>
                            <button className="ghost" type="button" disabled={busy} onClick={() => run(() => updateDamage(ship, { fireControlDamage: 0, driveDamage: 0, weaponDamage: 0 }))}>Systems Up</button>
                            <button
                              className="ghost"
                              type="button"
                              onClick={() => {
                                // Sits in a row of ordinary damage buttons and writes the hull
                                // straight to its maximum. A mis-tap kills a ship outright, and
                                // the single-slot undo is gone the moment anything else is
                                // recorded.
                                if (window.confirm(`Mark ${ship.name} destroyed? This fills its hull damage.`)) {
                                  run(() => updateDamage(ship, { hullDamage: ship.hullMax }));
                                }
                              }}
                            >Destroy</button>
                            <button className="ghost" type="button" disabled={!damageUndo || busy} onClick={() => run(undoLastDamage)}>Undo Damage</button>
                          </div>
                        </div>
                        {snapshot.phase === 'OrderEntry' || snapshot.phase === 'OrdersLocked' ? (
                          <DamageControlPanel
                            ship={ship}
                            rules={snapshot.rules}
                            onRepair={(jobs) => run(() => attemptRepairs(ship, jobs))}
                          />
                        ) : null}
                      </>
                    ) : null}
                    {!canEdit ? (
                      <div className="damage-grid card-module">
                        <span className="label module-title">Damage report</span>
                        <DamageMeter label="Hull" value={ship.hullDamage} max={ship.hullMax} />
                        <DamageMeter label="Armor" value={ship.armorDamage} max={ship.armorMax} />
                        {/* The ship's own numbers: a report out of 6 and 12 for every ship told the opponent
                            nothing true (playtest m2). */}
                        <DamageMeter label="Firecon" value={ship.fireControlDamage} max={ship.fireControlMax ?? 1} />
                        <DamageMeter label="Drive" value={ship.driveDamage} max={ship.thrustRating} />
                        <DamageMeter label="Weapons" value={ship.weaponDamage} max={ship.weapons?.length ?? 0} />
                        {/* Only while it is still hidden: beside REVEALED it was simply wrong (playtest m3). */}
                        {!status?.isRevealed && ['OrderEntry', 'OrdersLocked', 'Reveal'].includes(snapshot.phase)
                          ? <p className="privacy">Opponent order remains hidden until reveal.</p>
                          : null}
                      </div>
                    ) : null}
                    <footer>
                      <span>{status?.isCommitted ? 'Locked' : 'Unlocked'}</span>
                      <span>{status?.isRevealed ? 'Revealed' : 'Hidden'}</span>
                      {status?.verificationFailed ? <span className="danger">Failed</span> : null}
                    </footer>
                    {result ? <p className="result">Moves to V{result.endingVelocity}, C{result.endingCourse}</p> : null}
                  </article>
                );
              })}
            </div>
            ) : null}
            {activeView === 'map' && snapshot ? (
              <PlayMap
                snapshot={snapshot}
                ownedShipIds={visibleOwnedShipIds}
                ownerParticipantId={publicMode ? undefined : session.participantId}
                drafts={drafts}
                firingDrafts={firingDrafts}
                phase={snapshot.phase}
                focusedShipId={mapFocusShipId}
                onFocus={setMapFocusShipId}
                onDraftChange={(ship, patch) => {
                  updateDraft(ship.id, patch);
                  setMessage(`${ship.name} map plot: ${formatTurnSequence({ ...draftFor(ship.id, drafts), ...patch })}.`);
                }}
                onFiringDraftChange={(ship, draft) => updateFiringDraft(ship.id, draft)}
                // The same controls as the ship card, so the same guard: the map's Fire button
                // was the one place a double tap could fire a weapon twice.
                busy={busy}
                onFighterOps={(ship, patch) => run(() => updateFighterOperations(ship, patch))}
                onCreateOrdnance={(ship, patch) => run(() => createOrdnanceMarker(ship, patch))}
                onUpdateOrdnance={(marker, patch) => run(() => updateOrdnanceMarker(marker, patch))}
                onRemoveOrdnance={(marker) => run(() => removeOrdnanceMarker(marker))}
                onPreviewOrder={previewOrder}
                onFiringSolution={firingSolution}
                onFire={(ship, draft) => run(() => fireWeapon(ship, draft))}
                onFlyFighters={(ship, x, y) => run(() => moveFighterGroup(ship, x, y))}
                onCeaseFire={(ship) => run(() => ceaseFire(ship))}
              />
            ) : null}
            {activeView === 'log' ? (
            <section className="match-log" aria-label="Match log">
              <div className="section-head compact">
                <div>
                  <span className="label">After action log</span>
                  <h3>Battle record</h3>
                </div>
                <div className="log-actions">
                  <button className="ghost" onClick={() => exportAfterAction('md')}>MD</button>
                  <button className="ghost" onClick={() => exportAfterAction('csv')}>CSV</button>
                  <button className="ghost" onClick={() => exportAfterAction('json')}>JSON</button>
                </div>
              </div>
              <Suspense fallback={<p className="constraint-line">Loading the log…</p>}>
                <BattleLog entries={recentLog} />
              </Suspense>
              {logHiddenCount > 0 ? (
                <p className="log-truncated">
                  Showing the most recent {recentLog.length} of {(snapshot?.matchLog ?? []).length} entries.
                  Export the log for the full after-action record.
                </p>
              ) : null}
            </section>
            ) : null}
          </section>
        </div>
      )}
    </main>
  );

  /** This ship's order is locked and unrevealed: see `lib/orders.ts` for why that is a wall. */
  function orderIsLocked(shipId: string) {
    return isOrderLocked(snapshot?.orderStatuses, shipId);
  }

  function updateDraft(shipId: string, patch: Partial<DraftOrder>) {
    // Every plotting control routes through here, which is why the guard lives here rather than on
    // each of them: a locked order edited by any route is an order that cannot be revealed, and the
    // loss is silent - the plot is simply gone at reveal, and the ship drifts.
    if (orderIsLocked(shipId)) {
      if (snapshot?.phase === 'OrderEntry' && !me?.ordersComplete) {
        setDrafts((current) => ({
          ...current,
          [shipId]: editLockedDraft(draftFor(shipId, current), patch, createDraftOrder().salt),
        }));
        return;
      }
      setMessage('That order is locked. Reveal it, or advance the turn, before plotting again.', 'error');
      return;
    }

    setDrafts((current) => ({
      ...current,
      [shipId]: { ...draftFor(shipId, current), ...patch },
    }));
  }

  function updateFiringDraft(shipId: string, draft: FiringDraft) {
    setFiringDrafts((current) => ({
      ...current,
      [shipId]: draft,
    }));
  }
}

/**
 * The stored drafts, if they are at least a keyed object. The salts inside are what a draft is
 * for, so nothing is dropped from a shape that is broadly right; a stored list or string is not.
 */
function readDrafts(value: unknown): Record<string, DraftOrder> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, DraftOrder> : null;
}

const root = document.getElementById('app');
if (!root) {
  throw new Error('index.html has no #app element to mount into.');
}

createRoot(root).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);

/** A match command's button style: the one thing to press now is solid, anything else is a ghost. */
function commandClass(state: CommandState): string | undefined {
  return state === 'primary' ? undefined : 'ghost';
}
