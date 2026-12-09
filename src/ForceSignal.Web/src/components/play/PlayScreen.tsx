import { useState, type JSX, type ReactNode } from 'react';
import { playPhaseKey, playTabLabel, playTabOrder, phaseTabKind, tabAfterChange, type PlayTab } from '../../lib/playTabs.ts';
import { FireScreen } from './FireScreen.tsx';
import { OrdersScreen } from './OrdersScreen.tsx';
import { ShipsScreen } from './ShipsScreen.tsx';
import type { FireScreenProps } from './FireScreen.tsx';
import type { OrdersScreenProps } from './OrdersScreen.tsx';
import type { ShipsScreenProps } from './ShipsScreen.tsx';
import './PlayScreen.css';

export type PlayScreenProps = {
  snapshot: OrdersScreenProps['snapshot']; meId: string;
  orders: OrdersScreenProps; fire: FireScreenProps; ships: ShipsScreenProps;
  map: ReactNode; log: ReactNode; checklist: ReactNode;
};

export function PlayScreen(props: PlayScreenProps): JSX.Element {
  const key = playPhaseKey(props.snapshot, props.meId);
  const [selection, setSelection] = useState<{ key: string; tab: PlayTab }>({ key, tab: 'phase' });
  const tab = selection.key === key ? selection.tab : tabAfterChange(selection.tab, selection.key, key);
  if (selection.key !== key) setSelection({ key, tab });

  let panel: ReactNode;
  switch (tab) {
    case 'phase':
      panel = <>{phaseTabKind(props.snapshot.phase) === 'fire' ? <FireScreen {...props.fire} /> : props.checklist}<OrdersScreen {...props.orders} /></>;
      break;
    case 'map': panel = <div className="play-panel play-map-panel"><h2 className="visually-hidden">Play map</h2>{props.map}</div>; break;
    case 'ships': panel = <ShipsScreen {...props.ships} />; break;
    case 'log': panel = <div className="play-panel play-log-panel"><h2 className="visually-hidden">Battle log</h2>{props.log}</div>; break;
  }

  return <div className="play-screen" data-tab={tab}>
    {panel}
    <nav className="view-tabs play-tabs" aria-label="Battle views">
      {playTabOrder.map((item) => <button key={item} type="button" className={item === tab ? 'active' : ''} aria-current={item === tab ? 'page' : undefined} onClick={() => setSelection({ key, tab: item })}>{playTabLabel(item, props.snapshot.phase)}</button>)}
    </nav>
  </div>;
}
