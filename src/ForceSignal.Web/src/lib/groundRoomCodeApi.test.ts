import { describe, expect, it, vi } from 'vitest';
import { joinByCode as joinStarGrunt } from './starGruntApi.ts';
import { joinByCode as joinDirtside } from './dirtsideApi.ts';

describe('ground room code API', () => {
  it('test_12_join_by_code_posts_the_code_to_each_engine_and_returns_a_handle', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response('{"gameId":"game-1","token":"game-token"}', { status: 200 }));
    const first = await joinStarGrunt('COBALT-RAVEN-NOVA-IRON');
    const second = await joinDirtside('cobalt raven nova iron');

    expect(first).toEqual({ gameId: 'game-1', token: 'game-token' });
    expect(second).toEqual({ gameId: 'game-1', token: 'game-token' });
    expect(fetchMock).toHaveBeenNthCalledWith(1, expect.stringContaining('/api/stargrunt/games/join'), expect.objectContaining({
      method: 'POST', body: JSON.stringify({ joinCode: 'COBALT-RAVEN-NOVA-IRON' }),
    }));
    expect(fetchMock).toHaveBeenNthCalledWith(2, expect.stringContaining('/api/dirtside/games/join'), expect.objectContaining({
      method: 'POST', body: JSON.stringify({ joinCode: 'cobalt raven nova iron' }),
    }));
    fetchMock.mockRestore();
  });
});
