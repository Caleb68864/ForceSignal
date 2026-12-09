// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { dirtsideNumbersFromSnapshot, groundProfilesKeyPrefix, listGroundProfiles, starGruntDraftFromProfile } from './groundProfileStore.ts';
import { emptyChitPotDraft } from './chitPot.ts';
import { emptyProfileDraft } from './dirtsideProfile.ts';
import { emptyStarGruntProfileDraft } from './starGruntProfile.ts';

beforeEach(() => localStorage.clear());

describe('ground profile content policy', () => {
  it('test_11_a_new_browser_has_no_seeded_profile', () => {
    expect(listGroundProfiles('stargrunt')).toEqual([]);
    expect(listGroundProfiles('dirtside')).toEqual([]);
    expect(localStorage.getItem(`${groundProfilesKeyPrefix}.stargrunt`)).toBeNull();
    expect(localStorage.getItem(`${groundProfilesKeyPrefix}.dirtside`)).toBeNull();
  });
  it('test_12_a_built_in_guess_chit_pot_is_never_turned_into_a_draft', () => {
    // Invented snapshot values; the flagged pot contents are intentionally ignored as server-owned guesses.
    const result = dirtsideNumbersFromSnapshot(undefined, { numericals: [{ colour: 'Blue', value: 7, count: 3 }], specials: [{ special: 'Boom', count: 2 }], isBuiltInDefaultGuess: true });
    expect(result).toEqual({ profile: emptyProfileDraft(), chitPot: emptyChitPotDraft() });
    expect(starGruntDraftFromProfile(null)).toEqual(emptyStarGruntProfileDraft());
  });
});
