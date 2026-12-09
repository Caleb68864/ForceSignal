import { lazy, useCallback, useEffect, useRef, type ReactElement, Suspense } from 'react';
import { blankRulesProfile, type Fleet, type MatchSnapshot, type SavedFleet, type ShipForm } from '../../types.ts';
import { setupStatus } from '../../lib/setupStatus.ts';
import { SetupBoard } from './SetupBoard.tsx';
import type { SetupActions } from './types.ts';
import './SetupScreen.css';

const NumbersSheet = lazy(() => import('./NumbersSheet.tsx').then((module) => ({ default: module.NumbersSheet })));
const TablePointsSheet = lazy(() => import('./TablePointsSheet.tsx').then((module) => ({ default: module.TablePointsSheet })));
const FleetScreen = lazy(() => import('./FleetScreen.tsx').then((module) => ({ default: module.FleetScreen })));
const ShipEditor = lazy(() => import('./ShipEditor.tsx').then((module) => ({ default: module.ShipEditor })));

export function SetupScreen(props: {
  snapshot: MatchSnapshot; meId: string; path: string[]; seed: ShipForm; library: SavedFleet[]; actions: SetupActions;
  openPath: (rest: string[]) => void; up: () => void; closeSheet: () => void;
}): ReactElement {
  const { snapshot, meId, path } = props;
  const { up } = props;
  // Unsaved ship drafts by ship id ('new' for a new ship). The browser's back button closes the editor without
  // a prompt, so the draft lives here and comes back when the same ship is opened again.
  const drafts = useRef(new Map<string, ShipForm>());
  const draftKey = path[3] ?? '';
  const onDraftChange = useCallback((form: ShipForm | null) => {
    if (form) drafts.current.set(draftKey, form);
    else drafts.current.delete(draftKey);
  }, [draftKey]);
  const status = setupStatus(snapshot, meId);
  const owner = snapshot.participants.find((participant) => participant.role === 'Owner');
  const hostName = owner?.displayName ?? 'the host';
  const myFleets: Fleet[] = snapshot.fleets.filter((fleet) => fleet.ownerParticipantId === meId);
  const fleetIds = new Set(myFleets.map((fleet) => fleet.id));
  const myShips = snapshot.ships.filter((ship) => fleetIds.has(ship.fleetId));
  const myPoints = myShips.reduce((sum, ship) => sum + ship.pointsValue, 0);
  const sheet = path[1] ?? null;
  const id = path[3];
  const ship = id === 'new' ? null : myShips.find((item) => item.id === id) ?? null;
  const staleShip = sheet === 'fleet' && path[2] === 'ship' && id !== 'new' && ship === null;

  useEffect(() => { if (staleShip) up(); }, [up, staleShip]);

  let content: ReactElement | null = null;
  if (sheet === 'numbers') content = <Suspense fallback={null}><NumbersSheet rules={snapshot.rules ?? blankRulesProfile} isHost={status.isHost} hostName={hostName} onApply={props.actions.applyRules} onClose={props.closeSheet} /></Suspense>;
  if (sheet === 'table') content = <Suspense fallback={null}><TablePointsSheet width={snapshot.tableWidth} depth={snapshot.tableDepth} pointsLimit={snapshot.pointsLimit} myPoints={myPoints} isHost={status.isHost} onSaveTable={props.actions.saveTable} onSavePoints={props.actions.savePointsLimit} onClose={props.closeSheet} /></Suspense>;
  if (sheet === 'fleet' && path.length === 2) content = <Suspense fallback={null}><FleetScreen ships={myShips} fleets={myFleets} pointsLimit={snapshot.pointsLimit} library={props.library} actions={props.actions} onAddShip={() => props.openPath(['fleet', 'ship', 'new'])} onEditShip={(item) => props.openPath(['fleet', 'ship', item.id])} onClose={props.closeSheet} /></Suspense>;
  if (sheet === 'fleet' && path[2] === 'ship' && id && !staleShip) content = <Suspense fallback={null}><ShipEditor key={id} ship={ship} fleets={myFleets} rules={snapshot.rules} seed={props.seed} draft={drafts.current.get(id) ?? null} onDraftChange={onDraftChange} onSave={(form, fleetId) => props.actions.saveShip(ship, form, fleetId)} onClose={up} /></Suspense>;

  return <div className="setup-screen" data-testid="setup-screen"><SetupBoard status={status} onOpen={(target) => props.openPath([target])} />{content}</div>;
}
