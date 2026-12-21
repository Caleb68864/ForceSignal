// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey, dirtsideGameKey } from '../../constants.ts';
import type { GameHandle, StarGruntSnapshot, DirtsideSnapshot } from '../../types.ts';
import { StarGruntView } from './StarGruntView.tsx';
import { DirtsideView } from './DirtsideView.tsx';

const mocks = vi.hoisted(() => ({
  starRead: vi.fn(),
  starAdd: vi.fn(),
  starReplace: vi.fn(),
  starRemove: vi.fn(),
  dirtRead: vi.fn(),
  dirtAdd: vi.fn(),
  dirtReplace: vi.fn(),
  dirtRemove: vi.fn(),
}));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({
  readGame: mocks.starRead,
  addUnit: mocks.starAdd,
  replaceUnit: mocks.starReplace,
  removeUnit: mocks.starRemove,
}));
vi.mock('../../lib/dirtsideApi.ts', () => ({
  readGame: mocks.dirtRead,
  addPlatoon: mocks.dirtAdd,
  replacePlatoon: mocks.dirtReplace,
  removePlatoon: mocks.dirtRemove,
}));

const handle: GameHandle = { gameId: 'game-1', token: 'token-1' };
const starUnit = {
  id: 'alpha',
  name: 'Alpha',
  side: 'blue',
  level: 'Squad',
  qualityDie: 8,
  leadershipValue: null,
  fatigue: 'Fresh',
  figures: [{ armourDie: 8 }],
  figuresAlive: 1,
  fullStrength: 1,
  figuresWounded: 0,
  isLeaderDown: false,
  suppressionMarkers: 0,
  confidence: 'Confident',
  isDisorganised: false,
  isInCover: false,
  nextMoveLeavesCover: false,
  reactionTestCleared: false,
  hasActivated: false,
  weapons: [
    {
      name: 'Rifles',
      impactDie: 8,
      isSupport: false,
      isCloseRange: false,
      supportFirepowerDie: 0,
      neverJoinsSquadFire: false,
    },
  ],
  canActivate: true,
  weaponLegality: [],
};
const star = (turnNumber = 0, units = [starUnit]): StarGruntSnapshot => ({
  gameId: 'game-1',
  name: 'Test',
  turnNumber,
  phase: 'Setup',
  sides: ['blue'],
  units,
  log: [],
  version: 1,
});
const dirtUnit = {
  id: 'alpha',
  name: 'Alpha',
  side: 'blue',
  kind: 'Armour',
  isCybertank: false,
  confidence: 'Confident',
  isUnderFire: false,
  isDisorganised: false,
  hasActivated: false,
  canActivate: true,
  qualityDie: 'D8',
  leadershipValue: 3,
  elements: [
    {
      id: 'e1',
      name: 'Tank 1',
      isDestroyed: false,
      isDamaged: false,
      isSystemsDown: false,
      movedOverHalf: false,
      areaDefenceSensorsLive: false,
      movement: 42,
      hasChosen: false,
      hasMoved: false,
      hasTakenCombatAction: false,
      hasStoodDown: false,
      weapons: ['Autocannon'],
      hasBackupSystems: true,
      assaultChits: 2,
      killThreshold: 7,
    },
  ],
};
const dirt = (turnNumber = 0, units = [dirtUnit]): DirtsideSnapshot => ({
  gameId: 'game-1',
  name: 'Test',
  turnNumber,
  phase: 'NotStarted',
  sides: ['blue'],
  elementsStillToChoose: [],
  canEndActivation: false,
  units,
  log: [],
  version: 1,
});

async function openStar(s = star()) {
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  mocks.starRead.mockResolvedValue(s);
  render(<StarGruntView />);
  await screen.findByText('Reopened Test.', { selector: '.next-step-notice span' });
  if (s.turnNumber === 0) fireEvent.click(screen.getByLabelText('Edit Forces'));
}
async function openDirt(s = dirt()) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  mocks.dirtRead.mockResolvedValue(s);
  render(<DirtsideView />);
  await screen.findByText('Reopened Test.', { selector: '.next-step-notice span' });
  if (s.turnNumber === 0) fireEvent.click(screen.getByLabelText('Edit Forces'));
}

describe('ground roster editing', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    for (const mock of Object.values(mocks)) mock.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('test_01_stargrunt_cards_have_edit_and_remove_at_turn_zero', async () => {
    await openStar();
    expect(screen.getByLabelText('Edit Alpha')).toBeTruthy();
    expect(screen.getByLabelText('Remove Alpha')).toBeTruthy();
  });
  it('test_02_stargrunt_no_buttons_once_a_turn_has_begun', async () => {
    await openStar(star(1));
    expect(screen.queryByLabelText('Edit Alpha')).toBeNull();
    expect(screen.queryByLabelText('Remove Alpha')).toBeNull();
  });
  it('test_03_stargrunt_remove_confirms_then_calls_remove_unit', async () => {
    mocks.starRemove.mockResolvedValue(star(0, []));
    await openStar();
    fireEvent.click(screen.getByLabelText('Remove Alpha'));
    expect(window.confirm).toHaveBeenCalledWith('Remove Alpha from the table?');
    expect(mocks.starRemove).toHaveBeenCalledWith(handle, 'alpha');
  });
  it('test_04_stargrunt_edit_loads_the_unit_into_the_form_and_save_calls_replace_unit_with_the_edited_values', async () => {
    mocks.starReplace.mockResolvedValue(star());
    await openStar();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Alpha');
    expect((screen.getByLabelText('Quality') as HTMLSelectElement).value).toBe('8');
    expect((screen.getByLabelText('Figures') as HTMLInputElement).value).toBe('1');
    fireEvent.change(screen.getByLabelText('Quality'), { target: { value: '10' } });
    fireEvent.click(screen.getByText('Save Unit'));
    expect(mocks.starReplace).toHaveBeenCalledWith(
      handle,
      'alpha',
      expect.objectContaining({
        id: 'alpha',
        name: 'Alpha',
        side: 'blue',
        level: 'Squad',
        qualityDie: 10,
        figures: [{ armourDie: 8 }],
        weapons: [expect.objectContaining({ name: 'Rifles', impactDie: 8 })],
        fatigue: 'Fresh',
      }),
    );
  });
  it('test_05_stargrunt_cancel_edit_resets_the_form_and_adds_nothing', async () => {
    await openStar();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    fireEvent.click(screen.getByText('Cancel Edit'));
    expect(mocks.starAdd).not.toHaveBeenCalled();
    expect(screen.getByText('Add Squad')).toBeTruthy();
  });
  it('test_06_stargrunt_a_refusal_shows_and_leaves_the_form_in_edit_mode', async () => {
    mocks.starReplace.mockRejectedValue(new Error('Refused.'));
    await openStar();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    fireEvent.click(screen.getByText('Save Unit'));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByText('Save Unit')).toBeTruthy();
  });
  it('test_07_dirtside_cards_have_edit_and_remove_at_turn_zero', async () => {
    await openDirt();
    expect(screen.getByLabelText('Edit Alpha')).toBeTruthy();
    expect(screen.getByLabelText('Remove Alpha')).toBeTruthy();
  });
  it('test_08_dirtside_no_buttons_once_a_turn_has_begun', async () => {
    await openDirt(dirt(1));
    expect(screen.queryByLabelText('Edit Alpha')).toBeNull();
    expect(screen.queryByLabelText('Remove Alpha')).toBeNull();
  });
  it('test_09_dirtside_remove_confirms_then_calls_remove_platoon', async () => {
    mocks.dirtRemove.mockResolvedValue(dirt(0, []));
    await openDirt();
    fireEvent.click(screen.getByLabelText('Remove Alpha'));
    expect(window.confirm).toHaveBeenCalledWith('Remove Alpha from the table?');
    expect(mocks.dirtRemove).toHaveBeenCalledWith(handle, 'alpha');
  });
  it('test_10_dirtside_edit_loads_the_platoon_and_save_calls_replace_platoon', async () => {
    mocks.dirtReplace.mockResolvedValue(dirt());
    await openDirt();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('Alpha');
    expect((screen.getByLabelText('Side') as HTMLInputElement).value).toBe('blue');
    expect((screen.getByLabelText('Kind') as HTMLSelectElement).value).toBe('Armour');
    expect((screen.getByLabelText('Element name') as HTMLInputElement).value).toBe('Tank');
    expect((screen.getByLabelText('Movement') as HTMLInputElement).value).toBe('42');
    expect((screen.getByLabelText('Weapon') as HTMLInputElement).value).toBe('Autocannon');
    expect((screen.getByLabelText('Backup systems') as HTMLInputElement).checked).toBe(true);
    expect((screen.getByLabelText('Assault chits') as HTMLInputElement).value).toBe('2');
    expect((screen.getByLabelText('Kill threshold') as HTMLInputElement).value).toBe('7');
    fireEvent.click(screen.getByText('Save Platoon'));
    expect(mocks.dirtReplace).toHaveBeenCalledWith(
      handle,
      'alpha',
      expect.objectContaining({
        id: 'alpha',
        name: 'Alpha',
        side: 'blue',
        kind: 'Armour',
        isCybertank: false,
        qualityDie: 'D8',
        leadershipValue: 3,
        elements: [
          expect.objectContaining({
            name: 'Tank 1',
            movement: 42,
            weapons: [expect.objectContaining({ name: 'Autocannon' })],
            hasBackupSystems: true,
            assaultChits: 2,
            killThreshold: 7,
          }),
        ],
      }),
    );
  });
  it('test_11_dirtside_cancel_edit_resets_the_form', async () => {
    await openDirt();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    fireEvent.click(screen.getByText('Cancel Edit'));
    expect(mocks.dirtAdd).not.toHaveBeenCalled();
    expect(screen.getByText('Add Platoon')).toBeTruthy();
  });
  it('test_12_dirtside_an_edited_platoon_that_vanishes_from_the_snapshot_leaves_edit_mode', async () => {
    mocks.dirtRemove.mockResolvedValue(dirt(0, []));
    await openDirt();
    fireEvent.click(screen.getByLabelText('Edit Alpha'));
    fireEvent.click(screen.getByLabelText('Remove Alpha'));
    expect(await screen.findByText('Add Platoon')).toBeTruthy();
  });
});
