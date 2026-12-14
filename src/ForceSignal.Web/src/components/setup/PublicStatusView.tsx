import type { ReactElement } from 'react';
import { formatPhase, formatRulesProfile } from '../../lib/format.ts';
import type { MatchSnapshot } from '../../types.ts';
import './PublicStatusView.css';

export function PublicStatusView({ snapshot }: { snapshot: MatchSnapshot | null }): ReactElement {
  if (snapshot === null) {
    return <section className="public-status" aria-label="Public display">
      <p className="constraint-line" role="status">Loading the match...</p>
    </section>;
  }

  const activity = snapshot.phase === 'FleetSetup' ? 'Fleet setup' : snapshot.battleOver ? 'Battle over' : formatPhase(snapshot.phase);

  return <section className="public-status" aria-label="Public display">
    <header className="public-status-header">
      <h2>{snapshot.name}</h2>
      <p className="public-status-activity">{activity}</p>
      <p className="public-status-rules">{formatRulesProfile(snapshot.rules)}</p>
    </header>
    <div className="public-status-columns">
      <section aria-labelledby="public-status-players">
        <h3 id="public-status-players">Players</h3>
        <ul>
          {snapshot.participants.map((participant) => <li key={participant.id}>
            <strong>{participant.displayName}</strong>
            <span>{participant.role} · {participant.isReady ? 'Ready' : 'Setting up'} · {participant.isConnected ? 'Online' : 'Offline'}</span>
          </li>)}
        </ul>
      </section>
      <section aria-labelledby="public-status-fleets">
        <h3 id="public-status-fleets">Fleets</h3>
        <ul>
          {snapshot.fleets.map((fleet) => {
            const ships = snapshot.ships.filter((ship) => ship.fleetId === fleet.id);
            return <li key={fleet.id}>
              <strong>{fleet.name}</strong>
              <span>{fleet.faction || 'No faction'}</span>
              {ships.length ? <ul>{ships.map((ship) => <li key={ship.id}>
                <strong>{ship.name}</strong>
                <span>{ship.className || 'Unclassified'}{ship.isDestroyed ? ' · Destroyed' : ''}</span>
              </li>)}</ul> : <span>No ships yet</span>}
            </li>;
          })}
        </ul>
      </section>
    </div>
  </section>;
}
