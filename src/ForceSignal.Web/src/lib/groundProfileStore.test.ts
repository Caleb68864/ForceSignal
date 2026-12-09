// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { toStarGruntProfileInput } from './starGruntProfile.ts';
import { emptyChitPotDraft } from './chitPot.ts';
import { emptyProfileDraft } from './dirtsideProfile.ts';
import { emptyStarGruntProfileDraft } from './starGruntProfile.ts';
import { forgetGroundProfile, groundProfilesKeyPrefix, listGroundProfiles, maxSavedGroundProfiles, saveGroundProfile, starGruntDraftFrom, dirtsideNumbersFrom, starGruntDraftFromProfile, dirtsideNumbersFromSnapshot } from './groundProfileStore.ts';

beforeEach(() => localStorage.clear());

describe('ground profile storage', () => {
  it('test_01_nothing_saved_lists_nothing', () => {
    expect(listGroundProfiles('stargrunt')).toEqual([]); expect(listGroundProfiles('dirtside')).toEqual([]);
  });
  it('test_02_save_then_list_keeps_exactly_what_was_typed', () => {
    // Invented values for exercising storage; these are not rules numbers.
    const values = { typed: 'invented' };
    saveGroundProfile('stargrunt', '  Hills  ', values);
    expect(listGroundProfiles('stargrunt').map(({ name, values: stored }) => ({ name, values: stored }))).toEqual([{ name: 'Hills', values }]);
  });
  it('test_03_engines_do_not_share_a_store', () => {
    saveGroundProfile('stargrunt', 'One', {});
    expect(listGroundProfiles('dirtside')).toEqual([]);
  });
  it('test_04_same_name_replaces_ignoring_case', () => {
    saveGroundProfile('dirtside', 'Hill', { value: 'one' });
    saveGroundProfile('dirtside', 'hill', { value: 'two' });
    expect(listGroundProfiles('dirtside')).toHaveLength(1);
    expect(listGroundProfiles('dirtside')[0].name).toBe('hill');
    expect(listGroundProfiles('dirtside')[0].values).toEqual({ value: 'two' });
  });
  it('test_05_blank_name_and_a_full_store_change_nothing', () => {
    saveGroundProfile('stargrunt', ' ', {});
    for (let index = 0; index < maxSavedGroundProfiles; index += 1) saveGroundProfile('stargrunt', `P${index}`, { index });
    const before = listGroundProfiles('stargrunt');
    expect(saveGroundProfile('stargrunt', 'Extra', {})).toEqual(before);
    expect(saveGroundProfile('stargrunt', '   ', {})).toEqual(before);
    const replaced = saveGroundProfile('stargrunt', 'p0', { replacement: 'invented' });
    expect(replaced).toHaveLength(maxSavedGroundProfiles);
    expect(replaced.find((entry) => entry.name === 'p0')?.values).toEqual({ replacement: 'invented' });
  });
  it('test_06_forget_removes_one_and_leaves_the_rest', () => {
    saveGroundProfile('stargrunt', 'A', {}); saveGroundProfile('stargrunt', 'B', {});
    expect(forgetGroundProfile('stargrunt', 'a').map((entry) => entry.name)).toEqual(['B']);
  });
  it('test_07_junk_entries_are_dropped_when_listing', () => {
    localStorage.setItem(`${groundProfilesKeyPrefix}.stargrunt`, JSON.stringify([{ name: '', savedAt: 4, values: {} }, { name: 'Valid', savedAt: 5, values: null }, null]));
    expect(listGroundProfiles('stargrunt').map((entry) => entry.name)).toEqual(['Valid']);
  });
  it('test_08_stargrunt_draft_from_keeps_only_known_string_keys', () => {
    expect(starGruntDraftFrom({ bandInches: { '6': '12', other: 3 }, rangeDice: ['D6'], effectiveBands: '4', unknown: 'x' })).toEqual({
      ...emptyStarGruntProfileDraft(), bandInches: { '6': '12' }, rangeDice: {}, effectiveBands: '4',
    });
    expect(starGruntDraftFrom(null)).toBeNull();
  });
  it('test_09_dirtside_numbers_from_keeps_only_known_string_keys', () => {
    expect(dirtsideNumbersFrom({ profile: { fireControl: { Basic: 'D8', bad: 6 }, areaDefenceReach: '9', extra: 'x' }, chitPot: { numericals: [{ colour: 'Blue', value: '2', count: '3' }, { colour: 'bad', value: 2, count: '1' }], specials: { Boom: '1', extra: 4 } } })).toEqual({
      profile: { ...emptyProfileDraft(), fireControl: { Basic: 'D8' }, areaDefenceReach: '9' },
      chitPot: { ...emptyChitPotDraft(), numericals: [{ colour: 'Blue', value: '2', count: '3' }], specials: { Boom: '1' } },
    });
  });
  it('test_10_a_stargrunt_snapshot_profile_round_trips_through_a_draft', () => {
    // Invented values for the round-trip; these are not rules numbers.
    const profile = { bandWidths: [{ qualityDie: 6, inches: 17 }], rangeDice: [{ bandsOut: 2, die: 8 }], effectiveBands: 3, softCoverShift: 1, hardCoverShift: 2, inPositionShift: 3, meleeCoverShift: 4, lowestLeadershipValue: 2, highestLeadershipValue: 9 };
    expect(toStarGruntProfileInput(starGruntDraftFromProfile(profile))).toEqual(profile);
  });
  it('test_12b_empty_snapshots_give_empty_drafts', () => {
    expect(starGruntDraftFromProfile(undefined)).toEqual(emptyStarGruntProfileDraft());
    expect(dirtsideNumbersFromSnapshot(undefined, undefined)).toEqual({ profile: emptyProfileDraft(), chitPot: emptyChitPotDraft() });
  });
});
