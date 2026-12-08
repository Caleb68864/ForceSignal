import { describe, expect, it, vi } from 'vitest';
import { setProfile as setStarGruntProfile } from './starGruntApi.ts';
import { setProfile as setDirtsideProfile } from './dirtsideApi.ts';
import { put } from './api.ts';
import type { GameHandle } from '../types.ts';

vi.mock('./api.ts', () => ({ put: vi.fn() }));

const game: GameHandle = { gameId: 'game-1', token: 'game-token' };

describe('ground profile API', () => {
  it('test_12_set_profile_sends_put_with_the_game_token_to_each_engine', () => {
    setStarGruntProfile(game, null);
    expect(put).toHaveBeenCalledWith('/api/stargrunt/games/game-1/profile', { profile: null }, undefined, { 'X-Game-Token': 'game-token' });

    setDirtsideProfile(game, null);
    expect(put).toHaveBeenCalledWith('/api/dirtside/games/game-1/profile', { profile: null }, undefined, { 'X-Game-Token': 'game-token' });
  });
});
