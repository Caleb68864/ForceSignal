// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recentGamesKey } from '../constants.ts';
import { describeRecent, forgetRecentGame, normalizeRecentGames, readRecentGames, recordRecentGame, type RecentGame } from './recentGames.ts';

const game = (key: string, updatedAt = 1, system: RecentGame['system'] = 'fullthrust'): RecentGame => ({
  system, key, name: key, seat: null, phase: '', turnNumber: 0, handle: null, updatedAt,
});

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe('recent games', () => {
  it('test_01_a_new_entry_is_stored_and_read_back', () => {
    const result = recordRecentGame(game('NOVA'));
    expect(result).toEqual(readRecentGames());
    expect(JSON.parse(localStorage.getItem(recentGamesKey) ?? 'null')).toEqual(result);
  });
  it('test_02_newest_first', () => {
    recordRecentGame(game('A', 1)); recordRecentGame(game('B', 2)); recordRecentGame(game('C', 3));
    expect(readRecentGames().map((item) => item.key)).toEqual(['C', 'B', 'A']);
  });
  it('test_03_recording_the_same_game_again_updates_it_instead_of_adding', () => {
    recordRecentGame(game('nova-cobalt', 1));
    recordRecentGame(game('NOVA-COBALT', 2));
    expect(readRecentGames()).toHaveLength(1);
    expect(readRecentGames()[0].updatedAt).toBe(2);
  });
  it('test_04_the_list_is_capped_at_ten_dropping_the_oldest', () => {
    for (let index = 1; index <= 11; index += 1) recordRecentGame(game(`G${index}`, index));
    expect(readRecentGames()).toHaveLength(10);
    expect(readRecentGames().some((item) => item.key === 'G1')).toBe(false);
  });
  it('test_05_corrupt_storage_reads_as_an_empty_list', () => {
    localStorage.setItem(recentGamesKey, '{'); expect(readRecentGames()).toEqual([]);
    localStorage.setItem(recentGamesKey, JSON.stringify({})); expect(readRecentGames()).toEqual([]);
    localStorage.setItem(recentGamesKey, '42'); expect(readRecentGames()).toEqual([]);
  });
  it('test_06_bad_entries_are_dropped_and_good_ones_kept', () => {
    const valid = { ...game('good', 1, 'dirtside'), handle: { gameId: 'g', token: '' } };
    expect(normalizeRecentGames([
      { ...game('x'), system: 'unknown' }, game(' '), { ...game('x'), updatedAt: Infinity }, valid,
    ])).toEqual([{ ...valid, seat: null, phase: '', turnNumber: 0, handle: null }]);
  });
  it('test_07_forget_removes_only_that_game', () => {
    recordRecentGame(game('same', 1)); recordRecentGame(game('same', 2, 'dirtside'));
    expect(forgetRecentGame('fullthrust', 'same').map((item) => item.system)).toEqual(['dirtside']);
  });
  it('test_08_a_store_that_throws_does_not_break_recording', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    expect(recordRecentGame(game('NOVA'))).toHaveLength(1);
  });
  it('test_09_describe_a_full_thrust_game', () => {
    const now = 1_000_000;
    expect(describeRecent({ ...game('NOVA-COBALT'), seat: 'Blue', phase: 'Firing', turnNumber: 2, updatedAt: now - 12 * 60_000 }, now))
      .toEqual({ title: 'Full Thrust · NOVA-COBALT', detail: 'Turn 2, firing · you are Blue · 12 min ago' });
  });
  it('test_10_describe_ground_games_and_the_age_words', () => {
    const now = 10_000_000;
    expect(describeRecent({ ...game('alpha', now, 'stargrunt'), phase: 'NotStarted' }, now).detail).toBe('setting up · just now');
    expect(describeRecent({ ...game('beta', now - 3 * 60_000, 'dirtside'), phase: 'Activating', turnNumber: 3 }, now).detail).toBe('Turn 3, activations · 3 min ago');
    const age = (minutes: number) => describeRecent({ ...game('x', now - minutes * 60_000), phase: '' }, now).detail;
    expect(age(60)).toBe('1 h ago'); expect(age(1440)).toBe('yesterday'); expect(age(2880)).toBe('2 days ago');
    expect(describeRecent({ ...game('x', now + 1), phase: '' }, now).detail).toBe('just now');
  });
});
