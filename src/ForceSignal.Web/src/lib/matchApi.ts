import { get, post } from './api.ts';
import type { MatchIdentity, MatchSeat, MatchSnapshot, Session } from '../types.ts';

export function setReady(matchId: string, token: string, isReady: boolean): Promise<MatchSnapshot> {
  return post(`/api/matches/${matchId}/participants/me/ready`, { isReady }, token);
}

export function startMatch(matchId: string, token: string): Promise<MatchSnapshot> {
  return post(`/api/matches/${matchId}/start`, { participantToken: token }, token);
}

export function reopenSetup(matchId: string, token: string): Promise<MatchSnapshot> {
  return post(`/api/matches/${matchId}/reopen-setup`, { participantToken: token }, token);
}

export function removeShip(token: string, shipId: string): Promise<MatchSnapshot> {
  return post(`/api/ships/${shipId}/remove`, { participantToken: token }, token);
}

export function removeFleet(token: string, fleetId: string): Promise<MatchSnapshot> {
  return post(`/api/fleets/${fleetId}/remove`, { participantToken: token }, token);
}

export function updateFleet(
  token: string,
  fleetId: string,
  details: { name: string; faction: string | null; fleetColor: string | null },
): Promise<MatchSnapshot> {
  return post(`/api/fleets/${fleetId}`, { participantToken: token, ...details }, token);
}

export function lookupRoom(joinCode: string): Promise<MatchIdentity> {
  return get(`/api/matches/by-code/${encodeURIComponent(joinCode)}`);
}

export function listSeats(matchId: string, joinCode: string): Promise<MatchSeat[]> {
  return get(`/api/matches/${matchId}/seats?joinCode=${encodeURIComponent(joinCode)}`);
}

export function claimSeat(
  matchId: string,
  participantId: string,
  displayName: string,
  joinCode: string,
): Promise<Session> {
  return post(`/api/matches/${matchId}/seats/${participantId}/claim`, { displayName, joinCode });
}
