import type { JSX } from 'react';
import { GroundLog } from './GroundLog.tsx';
import type { GroundDebrief } from './groundDebrief.ts';
import './GroundDebriefScreen.css';

export function GroundDebriefScreen({
  debrief,
  onExportLog,
  onHome,
}: {
  debrief: GroundDebrief;
  onExportLog: () => void;
  onHome: () => void;
}): JSX.Element {
  return (
    <section className="ground-debrief" aria-label="Game over">
      <h2>Game over</h2>
      <p>
        {debrief.concludedBy
          ? `Ended by ${debrief.concludedBy} after turn ${debrief.turnNumber}.`
          : `Ended after turn ${debrief.turnNumber}.`}
      </p>
      <div className="ground-debrief-sides">
        {debrief.sides.map((side) => (
          <section className="ground-debrief-side" key={side.side}>
            <h3>{side.side}</h3>
            <p>
              {side.unitsRemaining} of {side.unitsTotal} units remaining
            </p>
            <ul>
              {side.units.map((unit) => (
                <li key={unit.id}>
                  {unit.name}: {unit.remaining} of {unit.total}
                  {unit.out ? ' out' : ''}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p>
        ForceSignal does not decide who won. Your rulebook's victory conditions do; count what is left on the table
        against them.
      </p>
      <div className="ground-debrief-actions">
        <button type="button" onClick={onExportLog}>
          Export log
        </button>
        <button type="button" onClick={onHome}>
          Back to Home
        </button>
      </div>
      <details>
        <summary>Game log</summary>
        <GroundLog log={debrief.log} logStart={debrief.logStart} />
      </details>
    </section>
  );
}
