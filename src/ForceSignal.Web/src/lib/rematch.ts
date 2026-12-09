import { carrierImportRank } from './fleetMath.ts';
import { toFleetExport } from './fleetIo.ts';
import type { FighterStatus, FleetExport, MatchSnapshot, RulesProfile, Session } from '../types.ts';

export const openingFleetsKey = 'forcesignal.opening-fleets';
export type Opening = { x: number; y: number; velocity: number; course: number; fighterStatus: FighterStatus };
export type OpeningFleets = Record<string, Opening>;

export function captureOpening(snapshot: MatchSnapshot): OpeningFleets | null {
  if (snapshot.battleOver || snapshot.turnNumber !== 1 || !['OrderEntry', 'OrdersLocked', 'Reveal'].includes(snapshot.phase)) return null;
  return Object.fromEntries(snapshot.ships.map((ship) => [ship.id, {
    x: ship.positionX, y: ship.positionY, velocity: ship.currentVelocity, course: ship.currentCourse, fighterStatus: ship.fighterStatus,
  }]));
}

type StoredOpenings = Record<string, { savedAt: number; opening: OpeningFleets }>;
export function saveOpening(matchId: string, opening: OpeningFleets): void {
  try {
    const raw = localStorage.getItem(openingFleetsKey);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    const entries = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as StoredOpenings : {};
    const newest = Math.max(0, ...Object.values(entries).map((entry) => entry.savedAt));
    const next = { ...entries, [matchId]: { savedAt: Math.max(Date.now(), newest + 1), opening } };
    const keep = Object.entries(next).sort((a, b) => b[1].savedAt - a[1].savedAt).slice(0, 5);
    localStorage.setItem(openingFleetsKey, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* Storage can be unavailable or full. */ }
}

export function readOpening(matchId: string): OpeningFleets | null {
  try {
    const raw = localStorage.getItem(openingFleetsKey);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const entry = (parsed as Record<string, unknown>)[matchId];
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;
    const opening = (entry as { opening?: unknown }).opening;
    return opening && typeof opening === 'object' && !Array.isArray(opening) ? opening as OpeningFleets : null;
  } catch { return null; }
}

export type RematchPlan = { rules: RulesProfile | null; tableWidth: number; tableDepth: number; pointsLimit: number; fleets: FleetExport[]; placementsKnown: boolean };
export function rematchPlan(snapshot: MatchSnapshot, meId: string, opening: OpeningFleets | null): RematchPlan {
  let allPlacementsKnown = true;
  let shipCount = 0;
  const fleets = snapshot.fleets.filter((fleet) => fleet.ownerParticipantId === meId).map((fleet) => {
    const ships = snapshot.ships.filter((ship) => ship.fleetId === fleet.id);
    const exported = toFleetExport(fleet, ships);
    exported.ships = exported.ships.map((item, index) => {
      const ship = ships[index];
      const start = opening?.[ship.id];
      shipCount++;
      if (!start) allPlacementsKnown = false;
      return { ...item, ...(start ? { initialVelocity: start.velocity, initialCourse: start.course, startX: start.x, startY: start.y, fighterStatus: start.fighterStatus } : {}),
        weapons: ship.weapons.map((weapon) => ({ ...weapon, ammoUsed: 0, isDestroyed: false, isNeedleKilled: false })), fighterEnduranceUsed: 0 };
    });
    return exported;
  });
  return { rules: snapshot.rules ?? null, tableWidth: snapshot.tableWidth, tableDepth: snapshot.tableDepth, pointsLimit: snapshot.pointsLimit, fleets, placementsKnown: shipCount > 0 && allPlacementsKnown };
}

export type RematchApi = { post: <T>(path: string, body: unknown, token?: string) => Promise<T> };
export async function addPlannedFleets(plan: RematchPlan, session: Session, api: RematchApi): Promise<MatchSnapshot | null> {
  let last: MatchSnapshot | null = null;
  for (const exportData of plan.fleets) {
    if (!exportData.ships.length) continue;
    const before = new Set(last?.fleets.map((fleet) => fleet.id) ?? []);
    const created = await api.post<MatchSnapshot>(`/api/matches/${session.matchId}/fleets`, { participantToken: session.participantToken, name: exportData.name, faction: exportData.faction, fleetColor: exportData.fleetColor });
    const fleet = created.fleets.find((item) => !before.has(item.id) && item.ownerParticipantId === session.participantId);
    if (!fleet) throw new Error('Imported fleet was not returned.');
    let current = created;
    const known = new Set(created.ships.map((ship) => ship.id));
    const names = new Map<string, string>();
    for (const ship of [...exportData.ships].sort((a, b) => carrierImportRank(a) - carrierImportRank(b))) {
      current = await api.post<MatchSnapshot>(`/api/fleets/${fleet.id}/ships`, { participantToken: session.participantToken, name: ship.name, className: ship.className, thrustRating: ship.thrustRating, initialVelocity: ship.initialVelocity, initialCourse: ship.initialCourse, startX: ship.startX, startY: ship.startY, hullMax: ship.hullMax, armorMax: ship.armorMax, screenRating: ship.screenRating, fireControlMax: ship.fireControlMax ?? 1, pointDefenseSystems: ship.pointDefenseSystems ?? 0, fighterBays: ship.fighterBays ?? 0, damageControlParties: ship.damageControlParties ?? 0, weapons: ship.weapons, iconKey: ship.iconKey, fighterEnduranceMax: ship.fighterEnduranceMax, fighterEnduranceUsed: ship.fighterEnduranceUsed, fighterMaxRange: ship.fighterMaxRange, fighterStatus: ship.fighterStatus, homeCarrierShipId: ((ship.homeCarrierName ?? '').trim() ? names.get((ship.homeCarrierName ?? '').trim().toLowerCase()) : null) ?? null, pointsValue: ship.pointsValue });
      for (const item of current.ships) if (!known.has(item.id)) { known.add(item.id); names.set(item.name.trim().toLowerCase(), item.id); }
    }
    last = current;
  }
  return last;
}

export async function createRematch(plan: RematchPlan, displayName: string, matchName: string, api: RematchApi): Promise<{ session: Session; snapshot: MatchSnapshot | null }> {
  const session = await api.post<Session>('/api/matches', { displayName, matchName });
  if (plan.rules !== null) await api.post<MatchSnapshot>(`/api/matches/${session.matchId}/rules-profile`, { participantToken: session.participantToken, rules: plan.rules });
  await api.post<MatchSnapshot>(`/api/matches/${session.matchId}/table`, { participantToken: session.participantToken, tableWidth: plan.tableWidth, tableDepth: plan.tableDepth });
  const setupSnapshot = await api.post<MatchSnapshot>(`/api/matches/${session.matchId}/points-limit`, { participantToken: session.participantToken, pointsLimit: plan.pointsLimit });
  return { session, snapshot: await addPlannedFleets(plan, session, api) ?? setupSnapshot };
}
