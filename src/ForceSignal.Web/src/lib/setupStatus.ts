import { blankRulesProfile, type MatchSnapshot, type Ship } from '../types.ts';
import { gapsIn } from './rulesProfile.ts';
import { formatRulesProfile } from './format.ts';
import { shipsPoints } from './fleetMath.ts';

export type SetupCardId = 'rules' | 'table' | 'force' | 'players';
/** todo: I must act. done: complete, and I can still change it. locked: complete, and only the host can change it
 *  (I am a guest). waiting: it needs something from someone else. */
export type SetupCardState = 'todo' | 'done' | 'locked' | 'waiting';
export type SetupCard = { id: SetupCardId; title: string; state: SetupCardState; summary: string; warnings: string[] };
export type SetupPlayer = { id: string; name: string; role: string; isMe: boolean; ready: boolean; online: boolean; shipCount: number; points: number };
export type SetupStatus = { cards: SetupCard[]; players: SetupPlayer[]; warnings: string[]; isHost: boolean; ready: boolean };

export function shipSetupWarnings(ship: Ship): string[] {
  const warnings: string[] = [];
  if (ship.hullMax <= 0) warnings.push(`${ship.name} has hull 0.`);
  if (ship.thrustRating <= 0 && (!ship.weapons || ship.weapons.length === 0)) warnings.push(`${ship.name} has thrust 0 and no weapons.`);
  return warnings;
}

export function setupStatus(snapshot: MatchSnapshot, meId: string): SetupStatus {
  const me = snapshot.participants.find((participant) => participant.id === meId);
  const host = snapshot.participants.find((participant) => participant.role === 'Owner');
  const isHost = me?.role === 'Owner';
  const ready = me?.isReady ?? false;
  const hostName = host?.displayName ?? 'the host';
  const ownerByFleet = new Map(snapshot.fleets.map((fleet) => [fleet.id, fleet.ownerParticipantId]));
  const shipsFor = (participantId: string) => snapshot.ships.filter((ship) => ownerByFleet.get(ship.fleetId) === participantId);
  const rules = snapshot.rules ?? blankRulesProfile;
  const limit = snapshot.pointsLimit;
  const mine = me ? shipsFor(meId) : [];
  const minePoints = shipsPoints(mine);
  const rulesMissing = gapsIn(rules).length > 0;
  const cards: SetupCard[] = [
    {
      id: 'rules', title: 'Rules numbers',
      state: rulesMissing ? (isHost ? 'todo' : 'waiting') : (isHost ? 'done' : 'locked'),
      summary: rulesMissing ? (isHost ? 'Not entered yet' : `Waiting for ${hostName} to enter them`) : formatRulesProfile(rules),
      warnings: rulesMissing ? ['The rules numbers are not complete.'] : [],
    },
    {
      id: 'table', title: 'Table and points', state: isHost ? 'done' : 'locked',
      summary: `${snapshot.tableWidth} by ${snapshot.tableDepth}${limit > 0 ? `, ${limit} points each` : ', no points limit'}`,
      warnings: [],
    },
    {
      id: 'force', title: 'Your force', state: mine.length === 0 ? 'todo' : 'done',
      summary: mine.length === 0 ? 'No ships yet' : `${mine.length} ${mine.length === 1 ? 'ship' : 'ships'}, ${minePoints} points${limit > 0 ? ` of ${limit}` : ''}`,
      warnings: mine.length === 0 ? ['You have no ships yet.'] : [
        ...(limit > 0 && minePoints > limit ? [`Your fleet is ${minePoints} points, over the ${limit}-point limit.`] : []),
        ...mine.filter((ship) => !ship.isDestroyed).flatMap(shipSetupWarnings),
      ],
    },
    {
      id: 'players', title: 'Players',
      state: snapshot.participants.every((participant) => participant.isReady) ? 'done' : !ready ? 'todo' : 'waiting',
      summary: `${snapshot.participants.filter((participant) => participant.isReady).length} of ${snapshot.participants.length} ready`,
      warnings: snapshot.participants.filter((participant) => participant.id !== meId).flatMap((participant) => {
        const ships = shipsFor(participant.id);
        if (ships.length === 0) return [`${participant.displayName} has no ships yet.`];
        const points = shipsPoints(ships);
        return limit > 0 && points > limit ? [`${participant.displayName} is ${points - limit} points over the ${limit}-point limit.`] : [];
      }),
    },
  ];
  const players = snapshot.participants.map((participant) => {
    const ships = shipsFor(participant.id);
    return { id: participant.id, name: participant.displayName, role: participant.role, isMe: participant.id === meId, ready: participant.isReady, online: participant.isConnected, shipCount: ships.length, points: shipsPoints(ships) };
  });
  return { cards, players, warnings: [...new Set(cards.flatMap((card) => card.warnings))], isHost: Boolean(isHost), ready };
}
