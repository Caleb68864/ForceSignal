import { useState, type FormEvent, type ReactElement } from 'react';
import { wholeNumberFrom } from '../../lib/format.ts';
import { SetupSheet } from './SetupSheet.tsx';

export function TablePointsSheet(props: { width: number; depth: number; pointsLimit: number; myPoints: number; isHost: boolean; onSaveTable: (width: number, depth: number) => Promise<string | null>; onSavePoints: (limit: number) => Promise<string | null>; onClose: () => void }): ReactElement {
  const [width, setWidth] = useState(props.width);
  const [depth, setDepth] = useState(props.depth);
  const [limit, setLimit] = useState(props.pointsLimit);
  const [tablePending, setTablePending] = useState(false);
  const [pointsPending, setPointsPending] = useState(false);
  const [tableError, setTableError] = useState<string | null>(null);
  const [pointsError, setPointsError] = useState<string | null>(null);

  async function saveTable(event: FormEvent) {
    event.preventDefault();
    if (tablePending) return;
    setTablePending(true);
    setTableError(null);
    try {
      const result = await props.onSaveTable(width, depth);
      if (result === null) props.onClose();
      else setTableError(result);
    } finally {
      setTablePending(false);
    }
  }

  async function savePoints(event: FormEvent) {
    event.preventDefault();
    if (pointsPending) return;
    setPointsPending(true);
    setPointsError(null);
    try {
      const result = await props.onSavePoints(limit);
      if (result === null) props.onClose();
      else setPointsError(result);
    } finally {
      setPointsPending(false);
    }
  }

  return (
    <SetupSheet title="Table and points" onClose={props.onClose}>
      {!props.isHost ? <p className="privacy">The host sets these.</p> : null}
      <section className="card-module">
        <h3>Table</h3>
        <form onSubmit={saveTable}>
          <div className="table-fields">
            <label>Width<input type="number" min="24" max="144" disabled={!props.isHost} value={width} onChange={(event) => setWidth(wholeNumberFrom(event.target.value, 24, 24, 144))} /></label>
            <label>Depth<input type="number" min="24" max="96" disabled={!props.isHost} value={depth} onChange={(event) => setDepth(wholeNumberFrom(event.target.value, 24, 24, 96))} /></label>
          </div>
          {props.isHost ? <button type="submit" disabled={tablePending}>Set Table</button> : null}
        </form>
        {tableError ? <p role="alert" className="setup-error">{tableError}</p> : null}
      </section>
      <section className="card-module">
        <h3>Points per player</h3>
        <form onSubmit={savePoints}>
          <div className="table-fields">
            <label>Limit<input type="number" min="0" max="99999" disabled={!props.isHost} value={limit} onChange={(event) => setLimit(wholeNumberFrom(event.target.value, 0, 0, 99999))} /></label>
            <div className="points-readout"><strong>{props.myPoints}</strong><small>{props.pointsLimit > 0 ? `of ${props.pointsLimit}` : 'no limit'}</small></div>
          </div>
          {props.isHost ? <button type="submit" disabled={pointsPending}>Set Limit</button> : null}
        </form>
        <p className="privacy">0 means unlimited. Only the owner can change it, which is how both sides agree to a mismatch.</p>
        {pointsError ? <p role="alert" className="setup-error">{pointsError}</p> : null}
      </section>
    </SetupSheet>
  );
}
