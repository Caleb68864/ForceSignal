import type { FiringResult, MatchSnapshot, Ship } from '../types.ts';

export type FireChoice = { ship: Ship; hasTarget: boolean; fired: boolean; open: boolean };
export type FireView =
  | { mode: 'mine'; choices: FireChoice[]; defaultShipId: string | null; openShipId: string | null }
  | { mode: 'waiting'; shooterName: string; lastResult: FiringResult | null }
  | { mode: 'finished'; lastResult: FiringResult | null };

export function fireView(snapshot: MatchSnapshot, meId: string): FireView {
  const lastResult = snapshot.firingResults.at(-1) ?? null;
  if (snapshot.phase !== 'Firing') return { mode: 'finished', lastResult: null };
  const shooterId = snapshot.firingParticipantId;
  if (shooterId == null) return { mode: 'finished', lastResult };
  if (shooterId !== meId) {
    return {
      mode: 'waiting',
      shooterName: snapshot.participants.find((participant) => participant.id === shooterId)?.displayName ?? 'the other side',
      lastResult,
    };
  }

  const owners = new Map(snapshot.fleets.map((fleet) => [fleet.id, fleet.ownerParticipantId]));
  const activated = new Set(snapshot.activatedShipIds ?? []);
  const ships = snapshot.ships.filter((ship) => owners.get(ship.fleetId) === meId && !ship.isDestroyed);
  const choices: FireChoice[] = ships.map((ship) => ({
    ship,
    hasTarget: ship.hasTargetOnMap !== false,
    fired: activated.has(ship.id),
    open: ship.id === snapshot.firingShipId,
  }));
  choices.sort((a, b) => rank(a) - rank(b));
  const openShipId = choices.find((choice) => choice.open)?.ship.id ?? null;
  const defaultShipId = openShipId
    ?? choices.find((choice) => !choice.fired && choice.hasTarget)?.ship.id
    ?? choices.find((choice) => !choice.fired)?.ship.id
    ?? choices[0]?.ship.id
    ?? null;
  return { mode: 'mine', choices, defaultShipId, openShipId };
}

function rank(choice: FireChoice): number {
  if (choice.open) return 0;
  if (choice.fired) return 3;
  return choice.hasTarget ? 1 : 2;
}
