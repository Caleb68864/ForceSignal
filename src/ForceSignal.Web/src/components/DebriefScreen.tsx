import { useState } from 'react';
import { debriefFor, rulebookNote } from '../lib/debriefModel.ts';
import type { MatchSnapshot } from '../types.ts';
import './DebriefScreen.css';

export type DebriefScreenProps = {
  snapshot: MatchSnapshot; meId: string; isHost: boolean;
  onExportLog: () => void; onSaveSnapshot: () => void; onHome: () => void;
  rematch: { placementsKnown: boolean; busy: boolean; message: string | null; onPlayAgain: () => void; onJoinRematch: (code: string) => void };
};

export function DebriefScreen({ snapshot, isHost, onExportLog, onSaveSnapshot, onHome, rematch }: DebriefScreenProps) {
  const debrief = debriefFor(snapshot);
  const [code, setCode] = useState('');
  if (!debrief) return null;

  return <section className="debrief-screen" aria-label="Battle over">
    <span className="label">Battle over · turn {debrief.turnNumber}</span>
    <h2>{debrief.message}</h2>
    <p className="debrief-note">{rulebookNote}</p>
    <ul className="debrief-sides">{debrief.sides.map((side) => <li key={side.participantId}>
      <strong>{side.name}</strong>: {side.afloat} of {side.total} {side.total === 1 ? 'ship' : 'ships'} still afloat
      {side.lost.length > 0 ? <small> · lost {side.lost.join(', ')}</small> : null}
    </li>)}</ul>
    <small className="debrief-shots">Shots recorded in the final turn: {debrief.shotsFired}</small>
    <div className="debrief-actions">
      <button type="button" onClick={onExportLog}>Export Battle Log</button>
      <button type="button" className="ghost" onClick={onSaveSnapshot}>Save Snapshot</button>
      <button type="button" className="ghost" onClick={onHome}>Home</button>
    </div>
    <div className="debrief-rematch">
      {isHost ? <>
        <button type="button" disabled={rematch.busy} onClick={rematch.onPlayAgain}>Play again with the same forces and numbers</button>
        <p>Starts a new room with the same rules numbers, table and points, and your fleets at their original profiles with no damage.</p>
      </> : <>
        <label htmlFor="debrief-room-code">New room code</label>
        <input id="debrief-room-code" value={code} onChange={(event) => setCode(event.target.value)} />
        <button type="button" disabled={!code.trim() || rematch.busy} onClick={() => rematch.onJoinRematch(code.trim())}>Join the new room</button>
        <p>Ask the host to press Play again, then enter the room code they read out.</p>
        <p>Starts a new room with the same rules numbers, table and points, and your fleets at their original profiles with no damage.</p>
      </>}
      {!rematch.placementsKnown ? <p>Start positions could not be recovered on this device; set them on the setup board.</p> : null}
      {rematch.message ? <p role="status">{rematch.message}</p> : null}
    </div>
  </section>;
}
