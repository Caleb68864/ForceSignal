import { afterEach, describe, expect, it, vi } from 'vitest';
import { removeUnit, replaceUnit } from './starGruntApi.ts';
import { removePlatoon, replacePlatoon } from './dirtsideApi.ts';

afterEach(() => vi.unstubAllGlobals());

describe('ground roster editing', () => {
  it('test_12_client_calls_hit_the_right_method_path_and_header', async () => {
    const fetchMock = vi.fn(async (...args: [RequestInfo | URL, RequestInit?]) => { void args; return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } }); });
    vi.stubGlobal('fetch', fetchMock);
    const game = { gameId: 'game-1', token: 'secret-game-token' };
    await removeUnit(game, 'unit-1');
    await replaceUnit(game, 'unit-2', { id: 'unit-2', name: 'Unit', side: 'red', level: 'Squad', qualityDie: 6, leadershipValue: 1, fatigue: 'Fresh', figures: [], weapons: [] });
    await removePlatoon(game, 'platoon-1');
    await replacePlatoon(game, 'platoon-2', { id: 'platoon-2', name: 'Platoon', side: 'blue', kind: 'Infantry', isCybertank: false, elements: [] });
    const calls = fetchMock.mock.calls;
    expect(calls.map(([path, init]) => [String(path), init?.method, (init?.headers as Record<string, string>)['X-Game-Token']])).toEqual([
      ['http://localhost:5225/api/stargrunt/games/game-1/units/unit-1', 'DELETE', 'secret-game-token'],
      ['http://localhost:5225/api/stargrunt/games/game-1/units/unit-2', 'PUT', 'secret-game-token'],
      ['http://localhost:5225/api/dirtside/games/game-1/units/platoon-1', 'DELETE', 'secret-game-token'],
      ['http://localhost:5225/api/dirtside/games/game-1/units/platoon-2', 'PUT', 'secret-game-token'],
    ]);
  });
});
