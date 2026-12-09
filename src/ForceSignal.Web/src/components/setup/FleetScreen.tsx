import { useRef, useState, type ReactElement } from 'react';
import type { Fleet, SavedFleet, Ship } from '../../types.ts';
import { fleetPoints, shipsPoints } from '../../lib/fleetMath.ts';
import { shipSetupWarnings } from '../../lib/setupStatus.ts';
import { SetupSheet } from './SetupSheet.tsx';
import type { FleetActions, SetupResult } from './types.ts';
import './FleetScreen.css';

type Props = { ships: Ship[]; fleets: Fleet[]; pointsLimit: number; library: SavedFleet[]; actions: FleetActions; onAddShip: () => void; onEditShip: (ship: Ship) => void; onClose: () => void };
type NewFleet = { name: string; faction: string; fleetColor: string };
type Rename = { fleet: Fleet; name: string; faction: string };

export function FleetScreen({ ships, fleets, pointsLimit, library, actions, onAddShip, onEditShip, onClose }: Props): ReactElement {
  const [newFleet, setNewFleet] = useState<NewFleet | null>(null);
  const [rename, setRename] = useState<Rename | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const points = shipsPoints(ships);
  const run = async (action: () => Promise<SetupResult>, close?: () => void) => {
    setPending(true);
    try {
      const result = await action();
      setError(result);
      if (result === null) close?.();
    } finally { setPending(false); }
  };
  const countFor = (fleet: Fleet) => ships.filter((ship) => ship.fleetId === fleet.id);
  return <SetupSheet title="Your force" onClose={onClose}>
    <div className="fleet-screen">
      <p className="fleet-summary">{ships.length} {ships.length === 1 ? 'ship' : 'ships'} · {points} points{pointsLimit > 0 ? ` of ${pointsLimit}` : ''}{pointsLimit > 0 && points > pointsLimit ? <strong className="fleet-over"> · {points - pointsLimit} over</strong> : null}</p>
      {error ? <p role="alert" className="setup-error">{error}</p> : null}
      <button type="button" disabled={pending} onClick={onAddShip}>Add ship</button>
      {ships.length === 0 ? <p>No ships yet. Add one, or bring a fleet below.</p> : null}
      <div className="fleet-groups">{fleets.map((fleet) => {
        const fleetShips = countFor(fleet);
        return <section className="fleet-group" aria-label={fleet.name} key={fleet.id}>
          <h3>{fleet.name}</h3><p className="fleet-faction">{fleet.faction || 'No faction'}</p>
          {fleetShips.length ? <ul className="fleet-ships">{fleetShips.map((ship) => <li className="fleet-ship" key={ship.id}>
            <div className="fleet-ship-info"><strong>{ship.name}</strong><span>{ship.className || 'Unclassified'} · {ship.pointsValue} pts</span>
              {shipSetupWarnings(ship).length ? <ul className="setup-warnings">{shipSetupWarnings(ship).map((warning) => <li key={warning}>{warning}</li>)}</ul> : null}
            </div><div className="fleet-ship-actions"><button disabled={pending} aria-label={`Edit ${ship.name}`} onClick={() => onEditShip(ship)}>Edit</button>
              <button disabled={pending} aria-label={`Duplicate ${ship.name}`} onClick={() => void run(() => actions.duplicateShip(ship))}>Duplicate</button>
              <button disabled={pending} aria-label={`Remove ${ship.name}`} onClick={() => { if (window.confirm(`Remove ${ship.name} from your fleet? This cannot be undone.`)) void run(() => actions.removeShip(ship)); }}>Remove</button></div>
          </li>)}</ul> : <p>No ships in this fleet.</p>}
          <details className="fleet-options"><summary>Fleet options</summary>
            <button disabled={pending} onClick={() => setRename(rename?.fleet.id === fleet.id ? null : { fleet, name: fleet.name, faction: fleet.faction ?? '' })}>Rename Fleet</button>
            <button disabled={pending} onClick={() => { const n = fleetShips.length; if (window.confirm(`Remove ${fleet.name} and its ${n} ${n === 1 ? 'ship' : 'ships'}? This cannot be undone.`)) void run(() => actions.removeFleet(fleet)); }}>Remove Fleet</button>
            {rename?.fleet.id === fleet.id ? <div className="fleet-form"><label>Fleet name<input value={rename.name} onChange={(event) => setRename({ ...rename, name: event.target.value })} /></label><label>Faction<input value={rename.faction} onChange={(event) => setRename({ ...rename, faction: event.target.value })} /></label>
              <button disabled={pending} onClick={() => void run(() => actions.renameFleet(fleet, { name: rename.name, faction: rename.faction }), () => setRename(null))}>Save Name</button><button disabled={pending} onClick={() => setRename(null)}>Cancel Rename</button></div> : null}
          </details>
        </section>;
      })}</div>
      {fleets.length > 0 ? <div className="fleet-create"><button className="ghost" disabled={pending} onClick={() => setNewFleet(newFleet ? null : { name: `Fleet ${fleets.length + 1}`, faction: '', fleetColor: '#47f1ff' })}>New Fleet</button>
        {newFleet ? <div className="fleet-form"><label>Fleet name<input value={newFleet.name} onChange={(event) => setNewFleet({ ...newFleet, name: event.target.value })} /></label><label>Faction<input value={newFleet.faction} onChange={(event) => setNewFleet({ ...newFleet, faction: event.target.value })} /></label><label>Fleet color<input type="color" value={newFleet.fleetColor} onChange={(event) => setNewFleet({ ...newFleet, fleetColor: event.target.value })} /></label><button disabled={pending} onClick={() => void run(() => actions.createFleet(newFleet), () => setNewFleet(null))}>Create Fleet</button></div> : null}
      </div> : null}
      <details className="fleet-transfer"><summary>Bring or save a fleet</summary>
        {fleets.filter((fleet) => countFor(fleet).length).map((fleet) => <div className="fleet-transfer-row" key={fleet.id}>
          <strong>{fleet.name}</strong><button disabled={pending} aria-label={`Export JSON${fleets.length > 1 ? ` - ${fleet.name}` : ''}`} onClick={() => actions.exportFleet(fleet, 'json')}>Export JSON</button><button disabled={pending} aria-label={`Export CSV${fleets.length > 1 ? ` - ${fleet.name}` : ''}`} onClick={() => actions.exportFleet(fleet, 'csv')}>Export CSV</button><button disabled={pending} aria-label={`Save Fleet To Library${fleets.length > 1 ? ` - ${fleet.name}` : ''}`} onClick={() => actions.saveFleetToLibrary(fleet)}>Save Fleet To Library</button>
        </div>)}
        <button disabled={pending} onClick={() => inputRef.current?.click()}>Import Fleet</button><input ref={inputRef} className="file-input" type="file" accept=".json,.csv,application/json,text/csv" aria-label="Fleet file" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) void run(() => actions.importFleet(file)); }} />
        <p className="fleet-privacy">Imports are for user-owned fleet data. Do not bundle official fleet lists, SSDs, logos, artwork, or copied rule text.</p>
        {library.length ? <div className="fleet-library"><strong>Fleet library - this device</strong>{library.map((entry) => { const value = fleetPoints(entry.fleet); return <div className="fleet-library-row" key={`${entry.fleet.name}-${entry.savedAt}`}><span><strong>{entry.fleet.name}</strong><small>{entry.fleet.ships.length} {entry.fleet.ships.length === 1 ? 'ship' : 'ships'} - {value} pts{pointsLimit > 0 && value > pointsLimit ? ` - ${value - pointsLimit} over` : ''}</small></span><button disabled={pending} onClick={() => void run(() => actions.bringLibraryFleet(entry))}>Bring</button><button disabled={pending} onClick={() => actions.removeLibraryFleet(entry)}>Remove</button></div>; })}</div> : <p className="fleet-privacy">Save a fleet to build a device library you can bring to any future match.</p>}
      </details>
    </div>
  </SetupSheet>;
}
