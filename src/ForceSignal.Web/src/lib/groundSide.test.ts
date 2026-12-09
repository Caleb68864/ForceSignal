// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  bothSides, controlsSide, forgetGroundSide, groundSideKeyPrefix, readGroundSide, sideWords, writeGroundSide,
} from './groundSide.ts';

beforeEach(() => localStorage.clear());

describe('ground side preference', () => {
  it('test_01_no_entry_reads_both', () => {
    expect(readGroundSide('stargrunt', 'g1', ['Blue', 'Red'])).toEqual(bothSides);
  });

  it('test_02_a_written_side_reads_back', () => {
    writeGroundSide('stargrunt', 'g1', { kind: 'side', side: 'Blue' });
    writeGroundSide('dirtside', 'g1', { kind: 'side', side: 'Red' });
    writeGroundSide('stargrunt', 'g2', { kind: 'side', side: 'Red' });
    expect(readGroundSide('stargrunt', 'g1', ['Blue', 'Red'])).toEqual({ kind: 'side', side: 'Blue' });
    expect(readGroundSide('dirtside', 'g1', ['Blue', 'Red'])).toEqual({ kind: 'side', side: 'Red' });
    expect(readGroundSide('stargrunt', 'g2', ['Blue', 'Red'])).toEqual({ kind: 'side', side: 'Red' });
  });

  it('test_03_a_side_not_in_the_game_reads_both', () => {
    localStorage.setItem(`${groundSideKeyPrefix}.stargrunt.g1`, JSON.stringify({ kind: 'side', side: 'green' }));
    expect(readGroundSide('stargrunt', 'g1', ['blue', 'red'])).toEqual(bothSides);
  });

  it('test_04_junk_in_storage_reads_both', () => {
    const key = `${groundSideKeyPrefix}.stargrunt.g1`;
    localStorage.setItem(key, 'not JSON');
    expect(readGroundSide('stargrunt', 'g1', ['blue', 'red'])).toEqual(bothSides);
    localStorage.setItem(key, JSON.stringify({ kind: 'other' }));
    expect(readGroundSide('stargrunt', 'g1', ['blue', 'red'])).toEqual(bothSides);
    localStorage.setItem(key, JSON.stringify({ kind: 'side', side: 7 }));
    expect(readGroundSide('stargrunt', 'g1', ['blue', 'red'])).toEqual(bothSides);
  });

  it('test_05_forget_removes_the_entry', () => {
    writeGroundSide('stargrunt', 'g1', { kind: 'side', side: 'Blue' });
    forgetGroundSide('stargrunt', 'g1');
    expect(readGroundSide('stargrunt', 'g1', ['Blue', 'Red'])).toEqual(bothSides);
  });

  it('test_06_storage_that_throws_never_throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => { throw new Error('blocked'); });
    expect(() => readGroundSide('stargrunt', 'g1', ['Blue'])).not.toThrow();
    expect(() => writeGroundSide('stargrunt', 'g1', bothSides)).not.toThrow();
    expect(() => forgetGroundSide('stargrunt', 'g1')).not.toThrow();
    expect(readGroundSide('stargrunt', 'g1', ['Blue'])).toEqual(bothSides);
  });

  it('test_07_controls_side_for_both_and_for_one', () => {
    expect(controlsSide(bothSides, 'Red')).toBe(true);
    expect(controlsSide({ kind: 'side', side: 'Blue' }, 'Blue')).toBe(true);
    expect(controlsSide({ kind: 'side', side: 'Blue' }, 'Red')).toBe(false);
  });

  it('test_08_controls_side_ignores_case_and_spaces_and_a_side_nobody_named', () => {
    expect(controlsSide({ kind: 'side', side: ' Blue ' }, 'blue')).toBe(true);
    expect(controlsSide({ kind: 'side', side: 'Blue' }, '  ')).toBe(true);
    expect(controlsSide({ kind: 'side', side: 'Blue' }, null)).toBe(true);
    expect(controlsSide({ kind: 'side', side: 'Blue' }, undefined)).toBe(true);
  });

  it('test_09_side_words', () => {
    expect(sideWords(bothSides)).toBe('both sides');
    expect(sideWords({ kind: 'side', side: 'Blue' })).toBe('Blue');
  });
});
