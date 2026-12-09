import type { JSX } from 'react';
import { DamageControl, DamageControlPanel, DamageMeter, ShipEditor } from '../ShipCard.tsx';
import { focusedFirstShips } from '../../lib/rules.ts';
import type { DamageState, MatchSnapshot, RepairJob, Ship, ShipForm } from '../../types.ts';
import './ShipsScreen.css';

export type ShipsScreenProps = {
  snapshot: MatchSnapshot; meId: string; ownedShipIds: Set<string>; visibleOwnedShipIds: Set<string>;
  focusShipId: string | null; onFocusShip: (shipId: string) => void;
  busy: boolean; damageUndoLabel: string | null; onUndoDamage: () => void;
  onDamage: (ship: Ship, patch: Partial<DamageState>) => void;
  onRepairAll: (ship: Ship) => void; onAttemptRepairs: (ship: Ship, jobs: RepairJob[]) => void;
  // Ship profiles stay editable on turn 1 until the first order is locked (the host can also reopen setup).
  profile?: { locked: boolean; editingShipId: string | null; onEdit: (shipId: string | null) => void; onSave: (ship: Ship, form: ShipForm) => void };
};

export function ShipsScreen(props: ShipsScreenProps): JSX.Element {
  const { snapshot, visibleOwnedShipIds, focusShipId } = props;
  const ownShips = visibleOwnedShipIds.size > 0 ? snapshot.ships.filter((ship) => visibleOwnedShipIds.has(ship.id)) : [];
  const opposingShips = visibleOwnedShipIds.size > 0 ? snapshot.ships.filter((ship) => !visibleOwnedShipIds.has(ship.id)) : snapshot.ships;
  const fallbackId = ownShips[0]?.id;
  const expandedId = focusShipId ?? fallbackId;
  const order = (ships: Ship[]) => focusedFirstShips(ships, focusShipId, fallbackId, visibleOwnedShipIds);

  return <section className="ships-screen" aria-label="Ships">
    {ownShips.length ? <ShipGroup title="Your ships" ships={order(ownShips)} {...props} expandedId={expandedId} own /> : null}
    {opposingShips.length ? <ShipGroup title="Opposing ships" ships={order(opposingShips)} {...props} expandedId={expandedId} own={false} /> : null}
  </section>;
}

function ShipGroup({ title, ships, snapshot, visibleOwnedShipIds, focusShipId, expandedId, own, ...props }: ShipsScreenProps & { title: string; ships: Ship[]; expandedId?: string; own: boolean }) {
  return <section className="ships-group" aria-label={title}>
    <h2>{title}</h2>
    <div className="ship-grid">{ships.map((ship) => {
      const expanded = ship.id === expandedId;
      const status = snapshot.orderStatuses.find((item) => item.shipId === ship.id);
      const result = snapshot.movementResults.find((item) => item.shipId === ship.id);
      const canEdit = own && visibleOwnedShipIds.has(ship.id);
      return <article key={ship.id} className={['ship-card', ship.id === focusShipId ? 'focused' : '', expanded ? '' : 'compact'].filter(Boolean).join(' ')}>
        <div className="ship-header"><div><span className="label">Ship record</span><h3>{ship.name}</h3><small>{ship.className ?? 'Unclassified'} · Thrust {ship.thrustRating}</small></div>
          <strong className={ship.isDestroyed ? 'ship-state destroyed' : 'ship-state'}>{ship.isDestroyed ? 'Destroyed' : 'Operational'}</strong></div>
        <div className="ship-alerts">
          {ship.isDestroyed ? <span className="danger">Out of action</span> : ['OrderEntry', 'OrdersLocked', 'Reveal'].includes(snapshot.phase) ? status?.isCommitted ? <span>Orders locked</span> : <span className="warn">Awaiting orders</span> : null}
          {ship.hullDamage > 0 || ship.armorDamage > 0 ? <span className="warn">Damage recorded</span> : <span>Undamaged</span>}
          {ship.fireControlDamage + ship.driveDamage + ship.weaponDamage > 0 ? <span className="danger">Systems degraded</span> : null}
          {ship.effectiveScreens > 0 ? <span>Screens {ship.effectiveScreens}</span> : null}
        </div>
        <div className="card-actions"><button className={expanded ? 'ghost active' : 'ghost'} type="button" disabled={expanded} onClick={() => props.onFocusShip(ship.id)}>{expanded ? 'Focused' : 'Focus'}</button>{own && props.profile && !ship.isDestroyed ? props.profile.locked ? <small>Profile locked: an order has been locked</small> : <button className="ghost" type="button" onClick={() => { props.onFocusShip(ship.id); props.profile?.onEdit(props.profile.editingShipId === ship.id ? null : ship.id); }}>{props.profile.editingShipId === ship.id ? 'Close Editor' : 'Edit Stats'}</button> : null}</div>
        {own && props.profile && !props.profile.locked && props.profile.editingShipId === ship.id ? <ShipEditor ship={ship} rules={snapshot.rules} onSave={(form) => props.profile?.onSave(ship, form)} onCancel={() => props.profile?.onEdit(null)} /> : null}
        <div className="ship-readouts"><div><span className="label">Velocity</span><strong>{ship.currentVelocity}</strong></div><div><span className="label">Course</span><strong>{ship.currentCourse}</strong></div><div><span className="label">Screens</span><strong>{ship.effectiveScreens}</strong></div><div><span className="label">Pos</span><strong>{ship.positionX.toFixed(0)},{ship.positionY.toFixed(0)}</strong></div></div>
        {expanded && ship.isDestroyed ? <DamageRecord ship={ship} snapshot={snapshot} status={status} /> : null}
        {expanded && !ship.isDestroyed && canEdit ? <>
          <div className="damage-grid card-module" aria-label={`${ship.name} damage controls`}><span className="label module-title">Damage control</span>
            <DamageControl label="Hull" value={ship.hullDamage} max={ship.hullMax} rows={ship.hullRows} disabled={props.busy} onChange={(value) => props.onDamage(ship, { hullDamage: value })} />
            <DamageControl label="Armor" value={ship.armorDamage} max={ship.armorMax} disabled={props.busy} onChange={(value) => props.onDamage(ship, { armorDamage: value })} />
            <DamageControl label="Firecon" value={ship.fireControlDamage} max={ship.fireControlMax ?? 1} disabled={props.busy} onChange={(value) => props.onDamage(ship, { fireControlDamage: value })} />
            <DamageControl label="Drive" value={ship.driveDamage} max={ship.thrustRating} disabled={props.busy} onChange={(value) => props.onDamage(ship, { driveDamage: value })} />
            <DamageControl label="Weapons" value={ship.weaponDamage} max={ship.weapons?.length ?? 0} disabled={props.busy} onChange={(value) => props.onDamage(ship, { weaponDamage: value })} />
            <div className="quick-actions damage-actions">
              {['OrderEntry', 'OrdersLocked'].includes(snapshot.phase) ? <button className="ghost" type="button" disabled={props.busy} onClick={() => props.onRepairAll(ship)}>Repair</button> : null}
              <button className="ghost" type="button" disabled={props.busy} onClick={() => props.onDamage(ship, { fireControlDamage: ship.fireControlDamage + 1 })}>Firecon Hit</button>
              <button className="ghost" type="button" disabled={props.busy} onClick={() => props.onDamage(ship, { driveDamage: ship.driveDamage + 1 })}>Drive Hit</button>
              <button className="ghost" type="button" disabled={props.busy} onClick={() => props.onDamage(ship, { weaponDamage: ship.weaponDamage + 1 })}>Weapon Hit</button>
              <button className="ghost" type="button" disabled={props.busy} onClick={() => props.onDamage(ship, { fireControlDamage: 0, driveDamage: 0, weaponDamage: 0 })}>Systems Up</button>
              <button className="ghost" type="button" disabled={props.busy} onClick={() => { if (window.confirm(`Mark ${ship.name} destroyed? This fills its hull damage.`)) props.onDamage(ship, { hullDamage: ship.hullMax }); }}>Destroy</button>
              <button className="ghost" type="button" disabled={!props.damageUndoLabel || props.busy} title={props.damageUndoLabel ?? undefined} onClick={props.onUndoDamage}>Undo Damage</button>
            </div>
          </div>
          {['OrderEntry', 'OrdersLocked'].includes(snapshot.phase) ? <DamageControlPanel ship={ship} rules={snapshot.rules} onRepair={(jobs) => props.onAttemptRepairs(ship, jobs)} /> : null}
        </> : null}
        {expanded && !ship.isDestroyed && !canEdit ? <DamageRecord ship={ship} snapshot={snapshot} status={status} /> : null}
        {expanded && !ship.isDestroyed ? <Profile ship={ship} /> : null}
        <footer><span>{status?.isCommitted ? 'Locked' : 'Unlocked'}</span><span>{status?.isRevealed ? 'Revealed' : 'Hidden'}</span>{status?.verificationFailed ? <span className="danger">Failed</span> : null}</footer>
        {result ? <p className="result">Moves to V{result.endingVelocity}, C{result.endingCourse}</p> : null}
      </article>;
    })}</div>
  </section>;
}

function DamageRecord({ ship, snapshot, status }: { ship: Ship; snapshot: MatchSnapshot; status: { isRevealed: boolean } | undefined }) {
  return <div className="damage-grid card-module"><span className="label module-title">Damage report</span>
    <DamageMeter label="Hull" value={ship.hullDamage} max={ship.hullMax} /><DamageMeter label="Armor" value={ship.armorDamage} max={ship.armorMax} />
    <DamageMeter label="Firecon" value={ship.fireControlDamage} max={ship.fireControlMax ?? 1} /><DamageMeter label="Drive" value={ship.driveDamage} max={ship.thrustRating} /><DamageMeter label="Weapons" value={ship.weaponDamage} max={ship.weapons?.length ?? 0} />
    {!status?.isRevealed && ['OrderEntry', 'OrdersLocked', 'Reveal'].includes(snapshot.phase) ? <p className="privacy">Opponent order remains hidden until reveal.</p> : null}
  </div>;
}

function Profile({ ship }: { ship: Ship }) {
  const lines = [ship.className ? `Class: ${ship.className}` : null, `Thrust rating: ${ship.thrustRating}`, `Hull: ${ship.hullMax}`, `Armor: ${ship.armorMax}`, `Screens: ${ship.screenRating}`, `Fire control: ${ship.fireControlMax}`, ship.pointDefenseSystems === undefined ? null : `Point defense systems: ${ship.pointDefenseSystems}`, ship.fighterBays === undefined ? null : `Fighter bays: ${ship.fighterBays}`, ship.damageControlParties === undefined ? null : `Damage control parties: ${ship.damageControlParties}`, `Points value: ${ship.pointsValue}`].filter(Boolean);
  return <details className="ship-profile"><summary>Profile</summary><p>Profiles lock when the first order is locked.</p><ul>{lines.map((line) => <li key={line}>{line}</li>)}{ship.weapons.map((weapon) => <li key={weapon.id}>{weapon.name}: {weapon.attackDice}D, max range {weapon.maxRange}, arcs {weapon.arcs.join(', ')}</li>)}</ul></details>;
}
