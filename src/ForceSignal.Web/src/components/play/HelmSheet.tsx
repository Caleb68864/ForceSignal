import { useCallback, useEffect, useRef, type ReactElement } from 'react';
import { CourseCompass } from '../ShipCard.tsx';
import { clampDraftForShip, formatTurnSequence, maxLegalTurn, resetOrderDraft, totalTurnSteps, turnManeuversForDraft, turnPatchFromManeuvers, usableThrust } from '../../lib/movement.ts';
import type { DraftOrder, OrderStatus, Ship, TurnDirection } from '../../types.ts';
import './HelmSheet.css';

export type HelmSheetProps = {
  ship: Ship; draft: DraftOrder; status: OrderStatus | undefined; phase: string; canEdit: boolean; busy: boolean;
  onDraftChange: (patch: Partial<DraftOrder>) => void;
  onCopyToFleet: () => void; onMaxAccel: () => void; onMaxDecel: () => void;
  onLock: () => void; onReveal: () => void; onClose: () => void;
};

export function HelmSheet(props: HelmSheetProps): ReactElement {
  const closeRef = useRef<HTMLButtonElement>(null);
  const pushed = useRef(false);
  const closed = useRef(false);
  const { ship, draft, onClose } = props;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const thrust = usableThrust(ship);
  const maxTurn = maxLegalTurn(thrust, draft.velocityDelta, ship.currentVelocity);
  const maneuvers = turnManeuversForDraft(draft);
  const reportClose = useCallback(() => {
    if (closed.current) return;
    closed.current = true;
    if (pushed.current && window.history.state?.forcesignalHelm === true) window.history.back();
    onCloseRef.current();
  }, []);

  useEffect(() => {
    window.history.pushState({ forcesignalHelm: true }, '');
    pushed.current = true;
    closeRef.current?.focus();
    const pop = () => {
      if (closed.current) return;
      closed.current = true;
      pushed.current = false;
      onCloseRef.current();
    };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') reportClose(); };
    window.addEventListener('popstate', pop);
    document.addEventListener('keydown', key);
    return () => { window.removeEventListener('popstate', pop); document.removeEventListener('keydown', key); };
  }, [reportClose]);

  const change = (next: DraftOrder) => props.onDraftChange(clampDraftForShip(thrust, next, ship.currentVelocity));
  return <section className="helm-sheet" role="dialog" aria-modal="true" aria-label={`${ship.name} helm`}>
    <header className="helm-sheet-header"><div><h2>{ship.name}</h2><span>{ship.className ?? ''} · Thrust {ship.thrustRating}</span></div><button ref={closeRef} type="button" aria-label="Close helm" onClick={reportClose}>Close</button></header>
    <div className="helm-sheet-content">
      <section className="card-module" aria-label={`${ship.name} helm controls`}><span className="label">Helm</span><CourseCompass currentCourse={ship.currentCourse} currentVelocity={ship.currentVelocity} thrustRating={thrust} draft={draft} canEdit={props.canEdit} onDraftChange={props.onDraftChange} /></section>
      <div className="order-form card-module">
        <span className="label module-title">Order plot</span>
        <p className="constraint-line">Thrust spend {Math.abs(draft.velocityDelta) + totalTurnSteps(draft)}/{thrust} · turn cap {maxTurn}{ship.driveDamage > 0 ? ` · drive hits -${ship.driveDamage}` : ''}</p>
        <div className="quick-actions">
          <button className="ghost" type="button" disabled={!props.canEdit} onClick={() => props.onDraftChange(resetOrderDraft(draft))}>Drift</button>
          <button className="ghost" type="button" disabled={!props.canEdit} onClick={props.onMaxAccel}>Max Accel</button>
          <button className="ghost" type="button" disabled={!props.canEdit} onClick={props.onMaxDecel}>Max Decel</button>
          <button className="ghost" type="button" disabled={!props.canEdit} onClick={props.onCopyToFleet}>Copy Fleet</button>
        </div>
        <label>Speed change<input type="number" disabled={!props.canEdit} value={draft.velocityDelta} onChange={(event) => change({ ...draft, velocityDelta: Number(event.target.value) })} /></label>
        <label>Turn<input type="number" min="0" max={maxTurn} disabled={!props.canEdit} value={totalTurnSteps(draft)} onChange={(event) => change({ ...draft, turnSteps: Number(event.target.value), turnDirection: draft.turnDirection === 'None' ? 'Starboard' : draft.turnDirection, turnManeuvers: Number(event.target.value) > 0 ? [{ direction: draft.turnDirection === 'None' ? 'Starboard' : draft.turnDirection, steps: Number(event.target.value) }] : [] })} /></label>
        <label>Direction<select disabled={!props.canEdit} value={draft.turnDirection} onChange={(event) => change({ ...draft, turnDirection: event.target.value as TurnDirection, turnManeuvers: event.target.value === 'None' || totalTurnSteps(draft) === 0 ? [] : [{ direction: event.target.value as Exclude<TurnDirection, 'None'>, steps: totalTurnSteps(draft) }] })}><option>None</option><option>Port</option><option>Starboard</option></select></label>
        <div className="turn-sequence" aria-label={`${ship.name} ordered turn sequence`}><div><span className="label">Sequence</span><strong>{formatTurnSequence(draft)}</strong></div><div className="turn-chips">{maneuvers.map((maneuver, index) => <button key={`${maneuver.direction}-${index}`} className="turn-chip" type="button" disabled={!props.canEdit} title="Remove this turn" onClick={() => props.onDraftChange(turnPatchFromManeuvers(maneuvers.filter((_, itemIndex) => itemIndex !== index)))}>{maneuver.direction === 'Port' ? 'P' : 'S'}{maneuver.steps}</button>)}</div>
          <div className="quick-actions"><button className="ghost" type="button" disabled={!props.canEdit || totalTurnSteps(draft) >= maxTurn} onClick={() => props.onDraftChange(turnPatchFromManeuvers([...maneuvers, { direction: 'Port', steps: 1 }]))}>Port +1</button><button className="ghost" type="button" disabled={!props.canEdit || totalTurnSteps(draft) >= maxTurn} onClick={() => props.onDraftChange(turnPatchFromManeuvers([...maneuvers, { direction: 'Starboard', steps: 1 }]))}>Starboard +1</button><button className="ghost" type="button" disabled={!props.canEdit} onClick={() => props.onDraftChange(turnPatchFromManeuvers([]))}>Clear Turns</button></div>
        </div>
        {props.phase === 'OrderEntry' ? <button type="button" disabled={props.busy} onClick={props.onLock}>Lock</button> : null}
        {['OrdersLocked', 'Reveal'].includes(props.phase) && props.status?.isCommitted && !props.status.isRevealed ? <button type="button" disabled={props.busy} onClick={props.onReveal}>Reveal</button> : null}
        <footer className="helm-status"><span>{props.status?.isCommitted ? 'Locked' : 'Unlocked'}</span><span>{props.status?.isRevealed ? 'Revealed' : 'Hidden'}</span>{props.status?.verificationFailed ? <span className="danger">Failed</span> : null}</footer>
      </div>
    </div>
  </section>;
}
