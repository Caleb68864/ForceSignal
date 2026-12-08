import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as signalR from '@microsoft/signalr';
import { displayNameKey, sessionKey, snapshotBackupKey } from '../constants.ts';
import { apiBaseUrl, ApiRequestError, get, readJson, readStored, showError, writeStorage } from './api.ts';
import { describeActivity, stringFrom } from './format.ts';
import { normalizeMatchSnapshot, normalizeSession } from './normalize.ts';
import { readFeatures } from './starGruntApi.ts';
import type { FeatureFlags, MatchSnapshot, Session } from '../types.ts';
import type { Notice, NoticeTone } from '../components/ActionBar.tsx';

export type MatchSession = {
  displayName: string; setDisplayName: (value: string) => void;
  joinCode: string; setJoinCode: (value: string) => void;
  session: Session | null; setSession: (value: Session | null) => void;
  snapshot: MatchSnapshot | null; applySnapshot: (next: MatchSnapshot | null) => void;
  loadSnapshot: (matchId: string) => Promise<MatchSnapshot>;
  notice: Notice; message: string; setMessage: (text: string, tone?: NoticeTone) => void;
  reportError: (error: unknown) => void; dismissNotice: () => void;
  activity: string; setActivity: (text: string) => void;
  busy: boolean; run: (work: () => Promise<unknown>) => void;
  connectionState: 'live' | 'reconnecting' | 'offline'; features: FeatureFlags; featuresUnread: boolean;
  loadFeatures: () => void; clearSession: () => void; clearLocalMatchState: () => void;
  handleSessionError: (error: unknown, background?: boolean) => void;
};

export function useMatchSession(options?: { onFeatures?: (flags: FeatureFlags) => void; onLocalStateCleared?: () => void }): MatchSession {
  const [displayName, setDisplayName] = useState(() => stringFrom(readJson(displayNameKey), 'Admiral'));
  // An invite link (RoomCode's ?join=) arrives with the room code already in it.
  const [joinCode, setJoinCode] = useState(() => {
    try { return (new URLSearchParams(window.location.search).get('join') ?? '').toUpperCase(); } catch { return ''; }
  });
  const [session, setSession] = useState<Session | null>(() => readStored(sessionKey, normalizeSession));
  const [snapshot, setSnapshotState] = useState<MatchSnapshot | null>(null);
  const version = useRef(-1);
  // The newest log line this device has shown, so a push can say what happened since.
  const lastLogSequence = useRef(0);
  useLayoutEffect(() => { lastLogSequence.current = snapshot?.matchLog?.at(-1)?.sequence ?? 0; }, [snapshot]);
  // What the app last told this player, and whether it was a refusal. Shown in the sticky
  // next-step banner so it lands where the player is looking, not at the top of a long page.
  // Empty until there is something to say: a standing "Ready." told nobody anything and took a row of
  // the banner (playtest p3, m18).
  const [notice, setNotice] = useState<Notice>({ text: '', tone: 'info', key: 0, at: 0 });
  const message = notice.text;
  const setMessage = useCallback((text: string, tone: NoticeTone = 'success') => setNotice((current) => ({ text, tone, key: current.key + 1, at: Date.now() })), []);
  const reportError = useCallback((error: unknown) => showError((text) => setMessage(text, 'error'))(error), [setMessage]);
  const dismissNotice = useCallback(() => setNotice((current) => ({ ...current, text: '' })), []);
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
  const run = useCallback((work: () => Promise<unknown>) => {
    if (busyRef.current) return;
    busyRef.current = true; setBusy(true);
    work().catch(reportError).finally(() => { busyRef.current = false; setBusy(false); });
  }, [reportError]);
  const [connectionState, setConnectionState] = useState<'live' | 'reconnecting' | 'offline'>('offline');
  const [features, setFeatures] = useState<FeatureFlags>({ starGrunt: false, dirtside: false });
  const [featuresUnread, setFeaturesUnread] = useState(false);
  const featuresUnreadRef = useRef(false);
  const optionsRef = useRef(options);
  optionsRef.current = options;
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
  const applySnapshot = useCallback((next: MatchSnapshot | null) => {
    if (next === null) { version.current = -1; setSnapshotState(null); return; }
    if (next.version <= version.current) return;
    version.current = next.version; setSnapshotState(normalizeMatchSnapshot(next));
  }, []);
  const loadSnapshot = useCallback(async (matchId: string) => {
    const next = await get<MatchSnapshot>(`/api/matches/${matchId}/snapshot`, session?.participantToken);
    applySnapshot(next); return next;
  }, [applySnapshot, session?.participantToken]);
  /**
   * Asks the server which optional engines it has on. A server with the engine off has no StarGrunt
   * routes at all, so this is the only way to know whether to offer it.
   *
   * A failure still means no optional engines, which is the safe answer, but it is said as what it
   * is - the server did not answer - and the read is tried again: by hand from the note, and on its
   * own once the realtime link comes up, which is the first sign the server is back. Uses only
   * setters and a ref, so a callback that closed over an old render can still call it.
   */
  const loadFeatures = useCallback(() => {
    readFeatures().then((flags) => { featuresUnreadRef.current = false; setFeaturesUnread(false); setFeatures(flags); optionsRef.current?.onFeatures?.(flags); })
      .catch((error: unknown) => { console.warn('[ForceSignal] could not read the server\'s optional engines', error); featuresUnreadRef.current = true; setFeaturesUnread(true); setFeatures({ starGrunt: false, dirtside: false }); });
  }, []);
  /** Reads the engines again if the last read failed; a read that worked is not repeated. */
  const rereadFeaturesIfUnread = useCallback(() => { if (featuresUnreadRef.current) loadFeatures(); }, [loadFeatures]);
  useEffect(() => {
    // Once, at mount; later reads are the retries above.
    loadFeatures();
  }, [loadFeatures]);
  useEffect(() => { writeStorage(displayNameKey, displayName); }, [displayName]);
  useEffect(() => { if (session) writeStorage(sessionKey, session); }, [session]);
  // The local backup is a convenience, not a guarantee - an explicit snapshot export is the real
  // recovery path - so it is written without the battle log. The log is the bulk of a long match's
  // state and is what pushes this store over its quota; the export keeps the whole thing.
  useEffect(() => {
    if (!snapshot) return;
    const stored = { savedAt: new Date().toISOString(), snapshot: { ...snapshot, matchLog: [] } };
    if (!writeStorage(snapshotBackupKey, stored)) localStorage.removeItem(snapshotBackupKey);
  }, [snapshot]);
  const clearLocalMatchState = useCallback(() => { localStorage.removeItem(sessionKey); optionsRef.current?.onLocalStateCleared?.(); applySnapshot(null); }, [applySnapshot]);
  const clearSession = useCallback(() => { clearLocalMatchState(); setSession(null); }, [clearLocalMatchState]);
  const handleSessionError = useCallback((error: unknown, background = false) => {
    if (error instanceof ApiRequestError && (error.status === 404 || error.status === 403)) { clearSession(); setMessage('Match session expired. Create or join a room again.', 'error'); return; }
    if (background) { setActivity(`Could not refresh: ${error instanceof Error ? error.message : String(error)}`); return; }
    reportError(error);
  }, [clearSession, reportError, setMessage]);
  useEffect(() => {
    if (!session) return;
    loadSnapshot(session.matchId).catch(handleSessionError);
    const connection = new signalR.HubConnectionBuilder().withUrl(`${apiBaseUrl}/hubs/match`)
      // The default policy tries four times over thirty seconds and then stops for good. A venue
      // wifi drop lasting longer than that left the client permanently deaf to notifications while
      // still feeling alive, because REST calls kept working - so the board quietly diverged from
      // the table for the rest of the game. This one keeps trying, backing off to half a minute.
      .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (context) => Math.min(30_000, 1_000 * 2 ** Math.min(context.previousRetryCount, 5)) }).build();
    connection.on('MatchSnapshotChanged', (matchId: string, _version: number, reason: string) => {
      if (matchId !== session.matchId) return;
      // Background traffic goes to the activity line, never to the message line. Writing it to the
      // message line overwrote whatever error the player was reading, so a failed action vanished
      // a fraction of a second later and left no evidence it had happened at all.
      setActivity(describeActivity(reason));
      // Then what actually happened, once the match has been read: "A weapon fired." said nothing
      // about whose, at what, or what it did (playtest p4). The newest log line written since the
      // last read says that, skipping the per-ship state rows a phase change writes.
      const seenUpTo = lastLogSequence.current;
      loadSnapshot(session.matchId).then((next) => { const newest = [...(next.matchLog ?? [])].reverse().find((entry) => entry.sequence > seenUpTo && entry.category !== 'Snapshot' && entry.category !== 'Summary'); if (newest) setActivity(newest.message); }).catch((error: unknown) => handleSessionError(error, true));
    });
    const joinGroup = () => connection.invoke('JoinMatchGroup', session.matchId, session.participantToken);
    connection.onreconnecting((error) => { console.warn('[ForceSignal] realtime link reconnecting', connection.connectionId, error); setConnectionState('reconnecting'); });
    connection.onclose((error) => { console.warn('[ForceSignal] realtime link closed', error); setConnectionState('offline'); });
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
      joinGroup().then(() => { console.info('[ForceSignal] realtime link rejoined', connectionId); setConnectionState('live'); rereadFeaturesIfUnread(); }).catch((error: unknown) => { console.warn('[ForceSignal] could not rejoin the live feed', connectionId, error); setConnectionState('offline'); setActivity(`Could not rejoin the live feed: ${error instanceof Error ? error.message : String(error)}`); });
      // Resync independently of the rejoin: if the match is gone (for example the API restarted
      // and dropped in-memory state) this is what surfaces the expired session.
      loadSnapshot(session.matchId).catch((error: unknown) => handleSessionError(error, true));
    });
    const started = connection.start()
      // Live once the server has accepted this seat into the match's group, not once the socket
      // opened: a refused join (a stale token, a match the server no longer has) is a link that
      // will never deliver a push.
      .then(() => joinGroup())
      .then(() => { console.info('[ForceSignal] realtime link live', connection.connectionId); setConnectionState('live'); rereadFeaturesIfUnread(); }).catch((error) => { console.warn('[ForceSignal] realtime link failed to start', error); setConnectionState('offline'); reportError(error); });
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
  return { displayName, setDisplayName, joinCode, setJoinCode, session, setSession, snapshot, applySnapshot, loadSnapshot, notice, message, setMessage, reportError, dismissNotice, activity, setActivity, busy, run, connectionState, features, featuresUnread, loadFeatures, clearSession, clearLocalMatchState, handleSessionError };
}
