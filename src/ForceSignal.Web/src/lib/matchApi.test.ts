import { beforeEach, describe, expect, it, vi } from 'vitest';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('./api.ts', () => ({ get, post }));

import {
  claimSeat,
  listSeats,
  lookupRoom,
  removeFleet,
  removeShip,
  reopenSetup,
  setReady,
  startMatch,
  updateFleet,
} from './matchApi.ts';

describe('matchApi', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('test_04_remove_ship_posts_to_the_ship_route', () => {
    removeShip('t', 's1');
    expect(post).toHaveBeenCalledWith('/api/ships/s1/remove', { participantToken: 't' }, 't');
  });

  it('test_05_remove_fleet_posts_to_the_fleet_route', () => {
    removeFleet('t', 'f1');
    expect(post).toHaveBeenCalledWith('/api/fleets/f1/remove', { participantToken: 't' }, 't');
  });

  it('test_06_update_fleet_posts_name_faction_colour', () => {
    updateFleet('t', 'f1', { name: 'Fleet', faction: 'Faction', fleetColor: 'Blue' });
    expect(post).toHaveBeenCalledWith(
      '/api/fleets/f1',
      { participantToken: 't', name: 'Fleet', faction: 'Faction', fleetColor: 'Blue' },
      't',
    );
  });

  it('test_07_start_and_reopen_post_to_the_match_routes', () => {
    startMatch('m1', 't');
    reopenSetup('m1', 't');
    expect(post).toHaveBeenNthCalledWith(1, '/api/matches/m1/start', { participantToken: 't' }, 't');
    expect(post).toHaveBeenNthCalledWith(2, '/api/matches/m1/reopen-setup', { participantToken: 't' }, 't');
  });

  it('test_08_set_ready_sends_only_is_ready_in_the_body', () => {
    setReady('m1', 't', false);
    expect(post).toHaveBeenCalledWith('/api/matches/m1/participants/me/ready', { isReady: false }, 't');
  });

  it('test_09_room_lookup_and_seats_encode_the_code', () => {
    lookupRoom('A B');
    listSeats('m1', 'A B');
    expect(get).toHaveBeenNthCalledWith(1, '/api/matches/by-code/A%20B');
    expect(get).toHaveBeenNthCalledWith(2, '/api/matches/m1/seats?joinCode=A%20B');
  });

  it('test_10_claim_seat_posts_name_and_code', () => {
    claimSeat('m1', 'p1', 'Name', 'ROOM');
    expect(post).toHaveBeenCalledWith('/api/matches/m1/seats/p1/claim', { displayName: 'Name', joinCode: 'ROOM' });
  });
});
