import { describe, expect, it, vi } from 'vitest';
import { endGame as endStarGrunt } from './starGruntApi.ts';
import { endGame as endDirtside } from './dirtsideApi.ts';

describe('ground game conclusions', () => {
  it('test_12_end_game_posts_to_each_engine_with_the_token', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{}', { status: 200 }));
    const game = { gameId: 'game-1', token: 'game-token' };

    await endStarGrunt(game, 'Blue phone');
    await endDirtside(game);

    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringContaining('/api/stargrunt/games/game-1/end'), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ concludedBy: 'Blue phone' }),
      headers: expect.objectContaining({ 'X-Game-Token': 'game-token' }),
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringContaining('/api/dirtside/games/game-1/end'), expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({}),
      headers: expect.objectContaining({ 'X-Game-Token': 'game-token' }),
    }));
    fetchMock.mockRestore();
  });
});
