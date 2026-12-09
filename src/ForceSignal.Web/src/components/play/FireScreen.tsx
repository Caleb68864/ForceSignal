import { useEffect, useRef, useState } from 'react';
import type { FiringDraft, FiringSolution, MatchSnapshot, Ship } from '../../types.ts';
import { FiringConsole } from '../ShipCard.tsx';
import { lastShotBy, ShotResultCard } from '../ShotResultCard.tsx';
import { firingDraftFor } from '../../lib/rules.ts';
import { fireView } from '../../lib/fireModel.ts';
import { nextStep } from '../../lib/nextStep.ts';
import './FireScreen.css';

export type FireScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShipIds: Set<string>;
  firingDrafts: Record<string, FiringDraft>; busy: boolean; publicMode: boolean;
  onFiringDraftChange: (shipId: string, draft: FiringDraft) => void;
  onFire: (ship: Ship, draft: FiringDraft) => void;
  onCeaseFire: (ship: Ship) => void;
  onFiringSolution: (ship: Ship, targetShipId?: string, weaponId?: string, range?: number) => Promise<FiringSolution>;
  onFocusShip: (shipId: string) => void;
};

export function FireScreen(props: FireScreenProps) {
  const { snapshot, meId, ownedShipIds, firingDrafts, busy, publicMode } = props;
  const onFocusShip = props.onFocusShip;
  const view = fireView(snapshot, meId);
  const defaultShipId = view.mode === 'mine' ? view.defaultShipId : null;
  const openShipId = view.mode === 'mine' ? view.openShipId : null;
  const choiceIds = view.mode === 'mine' ? view.choices.map((choice) => choice.ship.id).join('|') : '';
  const [selectedShipId, setSelectedShipId] = useState<string | null>(() => defaultShipId);
  const focusedDefault = useRef<string | null>(null);

  useEffect(() => {
    if (defaultShipId) {
      if (focusedDefault.current !== defaultShipId) {
        focusedDefault.current = defaultShipId;
        onFocusShip(defaultShipId);
      }
    }
  }, [defaultShipId, onFocusShip]);

  useEffect(() => {
    if (openShipId) setSelectedShipId(openShipId);
  }, [openShipId]);

  useEffect(() => {
    if (selectedShipId && !choiceIds.split('|').includes(selectedShipId)) setSelectedShipId(defaultShipId);
  }, [choiceIds, defaultShipId, selectedShipId]);

  if (publicMode) {
    const result = snapshot.firingResults.at(-1);
    return <section className="fire-screen" aria-label="Fire">
      {result ? <ShotResultCard result={result} ships={snapshot.ships} /> : null}
      <p>Public display: firing is read-only.</p>
    </section>;
  }

  const step = nextStep(snapshot, meId);
  if (view.mode === 'waiting') {
    return <section className="fire-screen" aria-label="Fire">
      <h2>{view.shooterName} is firing.</h2>
      {step.waiting ? <p>{step.waiting}</p> : null}
      {view.lastResult ? <ShotResultCard result={view.lastResult} ships={snapshot.ships} /> : <p>No shots yet this turn.</p>}
    </section>;
  }
  if (view.mode === 'finished') {
    return <section className="fire-screen" aria-label="Fire">
      <h2>Every ship has fired.</h2><p>{step.you}</p>
      {view.lastResult ? <ShotResultCard result={view.lastResult} ships={snapshot.ships} /> : null}
    </section>;
  }

  const selected = view.choices.find((choice) => choice.ship.id === selectedShipId) ?? view.choices.find((choice) => choice.ship.id === defaultShipId);
  const ship = selected?.ship;
  const draft = ship ? firingDraftFor(ship, snapshot.ships, firingDrafts, ownedShipIds) : null;
  return <section className="fire-screen" aria-label="Fire">
    <h2>Your shot</h2><p>{step.you}</p>
    {view.choices.length ? <div className="fire-ship-picker" role="group" aria-label="Firing ship">
      {view.choices.map((choice) => <button key={choice.ship.id} type="button" aria-pressed={choice.ship.id === ship?.id} onClick={() => { setSelectedShipId(choice.ship.id); props.onFocusShip(choice.ship.id); }}>
        {choice.ship.name}<small>{choice.open ? 'firing' : choice.fired ? 'fired' : !choice.hasTarget ? 'no target on the map' : ''}</small>
      </button>)}
    </div> : <p>You have no ships left to fire.</p>}
    {ship && draft ? <>
      <div aria-busy={busy}>
        <FiringConsole ship={ship} ships={snapshot.ships} ownedShipIds={ownedShipIds} draft={draft} phase={snapshot.phase} rules={snapshot.rules} firingResults={snapshot.firingResults}
          onChange={(patch) => props.onFiringDraftChange(ship.id, { ...draft, ...patch })} onFire={() => props.onFire(ship, draft)}
          volleyOpen={snapshot.firingShipId === ship.id} snapshotVersion={snapshot.version} onFiringSolution={props.onFiringSolution}
          canEndFire={snapshot.firingParticipantId === meId && !(snapshot.activatedShipIds ?? []).includes(ship.id)} onCeaseFire={() => props.onCeaseFire(ship)} />
      </div>
      {(() => { const result = lastShotBy(ship.id, snapshot.firingResults); return result ? <ShotResultCard result={result} ships={snapshot.ships} /> : null; })()}
    </> : null}
    <p>A shot cannot be undone. If damage was recorded wrongly, fix it on the Ships tab (Undo Damage).</p>
  </section>;
}
