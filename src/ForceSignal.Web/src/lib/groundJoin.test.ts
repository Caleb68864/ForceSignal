import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from './api.ts';

const { joinStarGrunt, joinDirtside } = vi.hoisted(() => ({ joinStarGrunt: vi.fn(), joinDirtside: vi.fn() }));
vi.mock('./starGruntApi.ts', () => ({ joinByCode: joinStarGrunt }));
vi.mock('./dirtsideApi.ts', () => ({ joinByCode: joinDirtside }));

import { forgetGroundCodeMisses, resolveGroundCode } from './groundJoin.ts';

const code = 'cobalt-raven-nova-iron';
const handle = { gameId: 'game-1', token: 'token-1' };

beforeEach(() => {
  forgetGroundCodeMisses();
  vi.useRealTimers();
  joinStarGrunt.mockReset();
  joinDirtside.mockReset();
});

describe('ground room code resolver', () => {
  it('test_01_a_stargrunt_code_is_found_without_asking_dirtside', async () => {
    joinStarGrunt.mockResolvedValue(handle);
    expect(await resolveGroundCode(code, { stargrunt: true, dirtside: true })).toEqual({ kind: 'found', system: 'stargrunt', handle });
    expect(joinDirtside).not.toHaveBeenCalled();
  });

  it('test_02_a_404_on_stargrunt_falls_through_to_dirtside', async () => {
    joinStarGrunt.mockRejectedValue(new ApiRequestError('missing', 404));
    joinDirtside.mockResolvedValue(handle);
    expect(await resolveGroundCode(code, { stargrunt: true, dirtside: true })).toEqual({ kind: 'found', system: 'dirtside', handle });
    expect(joinStarGrunt).toHaveBeenCalledBefore(joinDirtside);
  });

  it('test_03_a_404_everywhere_is_not_found', async () => {
    joinStarGrunt.mockRejectedValue(new ApiRequestError('missing', 404));
    joinDirtside.mockRejectedValue(new ApiRequestError('missing', 404));
    expect(await resolveGroundCode(code, { stargrunt: true, dirtside: true })).toEqual({ kind: 'not-found' });
    expect(joinStarGrunt).toHaveBeenCalledTimes(1);
    expect(joinDirtside).toHaveBeenCalledTimes(1);
  });

  it('test_04_a_repeat_miss_inside_twenty_seconds_makes_no_request', async () => {
    vi.useFakeTimers();
    joinStarGrunt.mockRejectedValue(new ApiRequestError('missing', 404));
    joinDirtside.mockRejectedValue(new ApiRequestError('missing', 404));
    await resolveGroundCode(code, { stargrunt: true, dirtside: true });
    await resolveGroundCode(code, { stargrunt: true, dirtside: true });
    expect(joinStarGrunt).toHaveBeenCalledTimes(1);
    expect(joinDirtside).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(21_000);
    await resolveGroundCode(code, { stargrunt: true, dirtside: true });
    expect(joinStarGrunt).toHaveBeenCalledTimes(2);
  });

  it('test_05_a_429_stops_at_once_with_the_servers_sentence', async () => {
    joinStarGrunt.mockRejectedValue(new ApiRequestError('Too many requests. Try again later.', 429));
    expect(await resolveGroundCode(code, { stargrunt: true, dirtside: true })).toEqual({ kind: 'limited', message: 'Too many requests. Try again later.' });
    expect(joinDirtside).not.toHaveBeenCalled();
    await resolveGroundCode(code, { stargrunt: true, dirtside: true });
    expect(joinStarGrunt).toHaveBeenCalledTimes(2);
  });

  it('test_06_another_failure_stops_with_its_message', async () => {
    joinStarGrunt.mockRejectedValue(new Error('offline'));
    expect(await resolveGroundCode(code, { stargrunt: true, dirtside: true })).toEqual({ kind: 'error', message: 'offline' });
    expect(joinDirtside).not.toHaveBeenCalled();
  });

  it('test_07_a_disabled_engine_is_never_asked', async () => {
    joinDirtside.mockResolvedValue(handle);
    expect(await resolveGroundCode(code, { stargrunt: false, dirtside: true })).toEqual({ kind: 'found', system: 'dirtside', handle });
    expect(joinStarGrunt).not.toHaveBeenCalled();
  });

  it('test_08_text_that_is_not_a_room_code_makes_no_request', async () => {
    for (const invalid of ['game-id:token', 'cobalt', '']) {
      expect(await resolveGroundCode(invalid, { stargrunt: true, dirtside: true })).toEqual({ kind: 'not-found' });
    }
    expect(joinStarGrunt).not.toHaveBeenCalled();
    expect(joinDirtside).not.toHaveBeenCalled();
  });

  it('test_09_the_code_is_normalised_before_asking', async () => {
    joinStarGrunt.mockResolvedValue(handle);
    await resolveGroundCode('  cobalt   raven nova iron ', { stargrunt: true, dirtside: false });
    expect(joinStarGrunt).toHaveBeenCalledWith('COBALT-RAVEN-NOVA-IRON');
  });
});
