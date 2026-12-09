import { useEffect, useState, type ReactElement } from 'react';
import { FleetOrdersTable } from '../FleetOrdersTable.tsx';
import { changedSinceLock } from '../../lib/orderLock.ts';
import { orderRows, plottedProgress } from '../../lib/ordersModel.ts';
import { nextStep } from '../../lib/nextStep.ts';
import { draftFor, usableThrust } from '../../lib/movement.ts';
import type { DraftOrder, MatchSnapshot, Ship } from '../../types.ts';
import { HelmSheet } from './HelmSheet.tsx';
import './OrdersScreen.css';

export type OrdersScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShips: Ship[];
  drafts: Record<string, DraftOrder>; busy: boolean; publicMode: boolean;
  canReplot: boolean;
  onDraftChange: (shipId: string, patch: Partial<DraftOrder>) => void;
  onCopyToFleet: (shipId: string) => void;
  onPlotMax: (ship: Ship, velocityDelta: number) => void;
  onLockShip: (ship: Ship) => void; onRevealShip: (ship: Ship) => void;
};

export function OrdersScreen(props: OrdersScreenProps): ReactElement {
  const [openShipId, setOpenShipId] = useState<string | null>(null);
  const rows = orderRows(props.ownedShips, props.drafts, props.snapshot.orderStatuses);
  const progress = plottedProgress(props.ownedShips, props.drafts, props.snapshot.orderStatuses);
  const step = nextStep(props.snapshot, props.meId);
  const openShip = props.ownedShips.find((ship) => ship.id === openShipId && !ship.isDestroyed);

  useEffect(() => {
    if (openShipId && !openShip) setOpenShipId(null);
  }, [openShip, openShipId]);

  if (props.publicMode) {
    return <section className="orders-screen" aria-label="Orders"><p>Public display: orders stay hidden until they are revealed.</p></section>;
  }

  const changedShipIds = new Set(props.ownedShips.filter((ship) => props.drafts[ship.id] && changedSinceLock(props.drafts[ship.id])).map((ship) => ship.id));
  return <section className="orders-screen" aria-label="Orders">
    <header className="orders-heading"><span>{step.heading}</span>{props.canReplot ? <span>{progress.plotted} of {progress.total} ships plotted</span> : null}</header>
    <ul className="order-rows">{rows.map((row) => {
      return <li key={row.shipId}><button className="order-row" type="button" aria-label={`Plot ${row.name}`} onClick={() => setOpenShipId(row.shipId)}><span className="order-row-identity"><strong>{row.name}</strong><small>{row.className}</small></span><span className="order-row-summary">{row.summary}</span><span className={`order-state ${row.state}${row.state === 'changed' ? ' warn' : ''}`}>{row.stateLabel}</span></button></li>;
    })}</ul>
    {props.canReplot ? <details className="orders-all" open><summary>All ships at once</summary><FleetOrdersTable ships={props.ownedShips} drafts={props.drafts} orderStatuses={props.snapshot.orderStatuses} canReplot={props.canReplot} changedShipIds={changedShipIds} onDraftChange={props.onDraftChange} onCopyToFleet={props.onCopyToFleet} /></details> : null}
    {!props.canReplot ? <section className="orders-waiting" role="status"><p>{step.you}</p>{step.waiting ? <p>{step.waiting}</p> : null}{props.snapshot.phase === 'Movement' && props.snapshot.movementResults.filter((result) => props.ownedShips.some((ship) => ship.id === result.shipId)).length > 0 ? <ul className="orders-movement-results">{props.snapshot.movementResults.filter((result) => props.ownedShips.some((ship) => ship.id === result.shipId)).map((result) => <li key={result.shipId}>{props.ownedShips.find((ship) => ship.id === result.shipId)?.name}: moves to V{result.endingVelocity}, C{result.endingCourse}</li>)}</ul> : null}</section> : null}
    {openShip ? <HelmSheet ship={openShip} draft={draftFor(openShip.id, props.drafts)} status={props.snapshot.orderStatuses.find((status) => status.shipId === openShip.id)} phase={props.snapshot.phase} canEdit={props.canReplot} busy={props.busy} onDraftChange={(patch) => props.onDraftChange(openShip.id, patch)} onCopyToFleet={() => props.onCopyToFleet(openShip.id)} onMaxAccel={() => props.onPlotMax(openShip, usableThrust(openShip))} onMaxDecel={() => props.onPlotMax(openShip, -usableThrust(openShip))} onLock={() => props.onLockShip(openShip)} onReveal={() => props.onRevealShip(openShip)} onClose={() => setOpenShipId(null)} /> : null}
  </section>;
}
