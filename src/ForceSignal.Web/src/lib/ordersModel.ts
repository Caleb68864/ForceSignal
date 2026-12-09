import { changedSinceLock } from './orderLock.ts';
import { formatTurnSequence, totalTurnSteps } from './movement.ts';
import type { DraftOrder, OrderStatus, Ship } from '../types.ts';

export type OrderRowState = 'unplotted' | 'plotted' | 'locked' | 'changed' | 'revealed';
export type OrderRow = {
  shipId: string;
  name: string;
  className: string;
  summary: string;
  state: OrderRowState;
  stateLabel: string;
};

export function plotSummary(draft: DraftOrder | undefined): string {
  if (!draft || (draft.velocityDelta === 0 && totalTurnSteps(draft) === 0)) return 'Drift';
  const parts: string[] = [];
  if (draft.velocityDelta !== 0) parts.push(`Speed ${draft.velocityDelta > 0 ? '+' : ''}${draft.velocityDelta}`);
  if (totalTurnSteps(draft) > 0) parts.push(formatTurnSequence(draft));
  return parts.join(' · ') || 'Drift';
}

function isPlotted(shipId: string, drafts: Record<string, DraftOrder>, statuses: OrderStatus[]): boolean {
  return Boolean(statuses.find((status) => status.shipId === shipId)?.isCommitted)
    || plotSummary(drafts[shipId]) !== 'Drift';
}

export function orderRows(ships: Ship[], drafts: Record<string, DraftOrder>, statuses: OrderStatus[]): OrderRow[] {
  return ships.filter((ship) => !ship.isDestroyed).map((ship) => {
    const status = statuses.find((item) => item.shipId === ship.id);
    const draft = drafts[ship.id];
    let state: OrderRowState;
    let stateLabel: string;
    if (status?.isRevealed) {
      state = 'revealed';
      stateLabel = 'Revealed';
    } else if (status?.isCommitted && draft && changedSinceLock(draft)) {
      state = 'changed';
      stateLabel = 'Changed: lock again';
    } else if (status?.isCommitted) {
      state = 'locked';
      stateLabel = 'Locked';
    } else if (isPlotted(ship.id, drafts, statuses)) {
      state = 'plotted';
      stateLabel = 'Plotted';
    } else {
      state = 'unplotted';
      stateLabel = 'Not plotted';
    }
    return { shipId: ship.id, name: ship.name, className: ship.className ?? '', summary: plotSummary(draft), state, stateLabel };
  });
}

export function plottedProgress(ships: Ship[], drafts: Record<string, DraftOrder>, statuses: OrderStatus[]): { plotted: number; total: number } {
  const live = ships.filter((ship) => !ship.isDestroyed);
  return { plotted: live.filter((ship) => isPlotted(ship.id, drafts, statuses)).length, total: live.length };
}
