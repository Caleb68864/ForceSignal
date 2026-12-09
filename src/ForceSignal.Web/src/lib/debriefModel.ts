import type { MatchSnapshot } from '../types.ts';

export type DebriefSide = { participantId: string; name: string; total: number; afloat: number; lost: string[] };
export type Debrief = { message: string; reason: string; turnNumber: number; sides: DebriefSide[]; shotsFired: number };

export const rulebookNote = 'This app records what happened. Your rulebook decides who won.';

export function debriefFor(snapshot: MatchSnapshot): Debrief | null {
  if (!snapshot.battleOver) return null;

  const ownerOf = new Map(snapshot.fleets.map((fleet) => [fleet.id, fleet.ownerParticipantId]));
  const sides = snapshot.participants
    .map((participant) => {
      const ships = snapshot.ships.filter((ship) => ownerOf.get(ship.fleetId) === participant.id);
      return {
        participantId: participant.id,
        name: participant.displayName,
        total: ships.length,
        afloat: ships.filter((ship) => !ship.isDestroyed).length,
        lost: ships.filter((ship) => ship.isDestroyed).map((ship) => ship.name),
      };
    })
    .filter((side) => side.total > 0);

  // The snapshot keeps this turn's results, so these are shots in the last turn's record.
  return {
    message: snapshot.battleOver.message,
    reason: snapshot.battleOver.reason,
    turnNumber: snapshot.turnNumber,
    sides,
    shotsFired: snapshot.firingResults.length,
  };
}
