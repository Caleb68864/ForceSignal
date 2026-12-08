import type { DraftOrder, LockedOrder } from '../types.ts';

function maneuvers(draft: Pick<DraftOrder, 'turnManeuvers'>) {
  return (draft.turnManeuvers ?? []).map((maneuver) => ({ ...maneuver }));
}

function lockedOrder(draft: DraftOrder): LockedOrder {
  return {
    velocityDelta: draft.velocityDelta,
    turnSteps: draft.turnSteps,
    turnDirection: draft.turnDirection,
    turnManeuvers: maneuvers(draft),
    salt: draft.salt,
  };
}

export function markLocked(draft: DraftOrder): DraftOrder {
  return { ...draft, lockedAs: lockedOrder(draft) };
}

export function orderToReveal(draft: DraftOrder): DraftOrder {
  if (!draft.lockedAs) return { ...draft, turnManeuvers: maneuvers(draft) };
  const { lockedAs, ...working } = draft;
  return { ...working, ...lockedAs, turnManeuvers: maneuvers(lockedAs) };
}

export function changedSinceLock(draft: DraftOrder): boolean {
  const locked = draft.lockedAs;
  if (!locked) return false;
  const current = maneuvers(draft);
  const previous = maneuvers(locked);
  return draft.velocityDelta !== locked.velocityDelta
    || draft.turnSteps !== locked.turnSteps
    || draft.turnDirection !== locked.turnDirection
    || draft.salt !== locked.salt
    || current.length !== previous.length
    || current.some((maneuver, index) => maneuver.direction !== previous[index].direction || maneuver.steps !== previous[index].steps);
}

export function editLockedDraft(draft: DraftOrder, patch: Partial<DraftOrder>, newSalt: string): DraftOrder {
  return { ...draft, ...patch, salt: newSalt, lockedAs: draft.lockedAs };
}

export function needsLock(draft: DraftOrder | undefined, isCommitted: boolean): boolean {
  return Boolean(draft && (!isCommitted || changedSinceLock(draft)));
}
