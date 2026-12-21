// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey } from '../../constants.ts';
import { DirtsideView } from './DirtsideView.tsx';

const api = vi.hoisted(() => ({
  createGame: vi.fn(),
  readGame: vi.fn(),
  setProfile: vi.fn(),
  beginTurn: vi.fn(),
  addPlatoon: vi.fn(),
  replacePlatoon: vi.fn(),
  removePlatoon: vi.fn(),
}));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/dirtsideApi.ts', () => ({
  ...Object.fromEntries(
    [
      'joinByCode',
      'join',
      'endTurn',
      'pass',
      'beginActivation',
      'endActivation',
      'move',
      'fire',
      'endGame',
      'saveSnapshot',
    ].map((key) => [key, vi.fn()]),
  ),
  ...api,
}));
const handle = { gameId: 'invented-game-id', token: 'invented-test-token' };
const snap = (turnNumber = 0, profile: unknown = null, units: unknown[] = [], chitPot: unknown = null) => ({
  gameId: handle.gameId,
  name: 'Test Hill',
  joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA',
  turnNumber,
  phase: turnNumber ? 'Activating' : 'NotStarted',
  sides: ['blue', 'red'],
  activeSide: null,
  units,
  profile,
  chitPot: chitPot ? { numericals: [], specials: [], ...chitPot } : null,
  log: [],
  version: 1,
  elementsStillToChoose: [],
});
const result = (snapshot = snap()) => ({ ...handle, snapshot });
beforeEach(() => {
  localStorage.clear();
  Object.values(api).forEach((fn) => fn.mockReset());
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
function stored() {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
}
async function open(snapshot = snap()) {
  stored();
  api.readGame.mockResolvedValue(snapshot);
  render(<DirtsideView />);
  await screen.findByText('Test Hill');
}

describe('Dirtside setup board', () => {
  it('test_01_start_game_needs_only_a_name', async () => {
    api.createGame.mockResolvedValue(result());
    render(<DirtsideView />);
    fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'Test Hill' } });
    fireEvent.click(screen.getByText('Start Game', { selector: 'button' }));
    await waitFor(() => expect(api.createGame).toHaveBeenCalledWith('Test Hill'));
  });
  it('test_02_the_new_game_screen_has_no_numbers_or_chit_pot_form', () => {
    render(<DirtsideView />);
    expect(screen.queryByText('Numbers for a new game')).toBeNull();
    expect(screen.queryByText('Chit pot', { selector: 'legend' })).toBeNull();
  });
  it('test_03_a_saved_set_is_sent_with_the_new_game', async () => {
    localStorage.setItem(
      'forcesignal.ground-profiles.dirtside',
      JSON.stringify([
        {
          name: 'Typed set',
          savedAt: 1,
          values: {
            profile: { systemsDownRecoveryRoll: '17' },
            chitPot: { numericals: [{ colour: 'Red', value: '8', count: '2' }], specials: {} },
          },
        },
      ]),
    );
    api.createGame.mockResolvedValue(result());
    render(<DirtsideView />);
    fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'Test Hill' } });
    fireEvent.change(screen.getByLabelText('Saved numbers'), { target: { value: 'Typed set' } });
    fireEvent.click(screen.getByText('Start Game', { selector: 'button' }));
    await waitFor(() =>
      expect(api.createGame).toHaveBeenCalledWith(
        'Test Hill',
        expect.objectContaining({ numericals: [{ colour: 'Red', value: 8, count: 2 }] }),
        expect.objectContaining({ systemsDownRecoveryRoll: 17 }),
      ),
    );
  });
  it('test_04_turn_zero_shows_five_cards_and_no_inline_roster', async () => {
    await open(snap(0, null, [{ id: 'p', side: 'blue', name: 'Blue Platoon', elements: [] }]));
    for (const name of ['Numbers', 'Die tables', 'Chit pot', 'Forces', 'This device'])
      expect(screen.getByText(name, { selector: 'h3' })).toBeTruthy();
    expect(screen.queryByText('Platoons', { selector: 'span' })).toBeNull();
  });
  it('test_05_the_cards_flag_a_missing_walk_missing_tables_and_a_guessed_pot', async () => {
    await open(snap(0, { fireControl: [], posture: [], signature: [] }, [], { isBuiltInDefaultGuess: true }));
    expect(screen.getByText('playing the built-in firer walk', { exact: false })).toBeTruthy();
    expect(document.querySelector('[aria-label="Die tables"].tone-attention')).toBeTruthy();
    expect(document.querySelector('[aria-label="Chit pot"].tone-attention')).toBeTruthy();
  });
  it('test_06_the_numbers_sheet_saves_with_set_profile_and_returns_to_the_board', async () => {
    api.setProfile.mockResolvedValue(snap());
    await open();
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    fireEvent.click(screen.getByText('Save numbers', { selector: 'button' }));
    await waitFor(() => expect(api.setProfile).toHaveBeenCalled());
    await screen.findByText('Die tables', { selector: 'h3' });
  });
  it('test_07_the_die_tables_and_chit_pot_sheets_open_showing_what_the_game_holds', async () => {
    await open(snap(0, null, [], { isBuiltInDefaultGuess: true }));
    fireEvent.click(screen.getByLabelText('Edit Die tables'));
    expect(screen.getByText('Fire control')).toBeTruthy();
    fireEvent.click(screen.getByText('Back to the board'));
    fireEvent.click(screen.getByLabelText('Edit Chit pot'));
    expect(screen.getByText('Add Numbered Chits')).toBeTruthy();
  });
  it('test_08_saved_numbers_can_be_saved_loaded_and_forgotten', async () => {
    await open();
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Player set' } });
    fireEvent.click(screen.getByText('Save these numbers for later'));
    expect(screen.getByText('Player set', { selector: 'option' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Saved set'), { target: { value: 'Player set' } });
    fireEvent.click(screen.getByText('Load', { selector: 'button' }));
    expect(screen.getByText(/Loaded Player set/)).toBeTruthy();
    fireEvent.click(screen.getByText('Forget', { selector: 'button' }));
    expect(screen.queryByText('Player set', { selector: 'option' })).toBeNull();
  });
  it('test_09_the_forces_sheet_adds_edits_and_removes_a_platoon', async () => {
    const platoon = {
      id: 'invented-platoon',
      name: 'Sample Platoon',
      side: 'blue',
      kind: 'Armour',
      isCybertank: false,
      confidence: 'Confident',
      isUnderFire: false,
      isDisorganised: false,
      hasActivated: false,
      canActivate: true,
      elements: [
        {
          id: 'invented-element',
          name: 'Sample 1',
          isDestroyed: false,
          isDamaged: false,
          isSystemsDown: false,
          movedOverHalf: false,
          areaDefenceSensorsLive: false,
          movement: 14,
          hasChosen: false,
          hasMoved: false,
          hasTakenCombatAction: false,
          hasStoodDown: false,
          weapons: ['Sample weapon'],
        },
      ],
    };
    await open(snap(0, null, [platoon]));
    fireEvent.click(screen.getByLabelText('Edit Forces'));
    expect(screen.getByText('Add a platoon')).toBeTruthy();
    api.addPlatoon.mockResolvedValue(snap(0, null, [platoon]));
    fireEvent.click(screen.getByText('Add Platoon', { selector: 'button' }));
    await waitFor(() => expect(api.addPlatoon).toHaveBeenCalled());
    api.replacePlatoon.mockResolvedValue(snap(0, null, [platoon]));
    fireEvent.click(screen.getByLabelText('Edit Sample Platoon'));
    fireEvent.click(screen.getByText('Save Platoon', { selector: 'button' }));
    await waitFor(() =>
      expect(api.replacePlatoon).toHaveBeenCalledWith(
        handle,
        platoon.id,
        expect.objectContaining({ name: platoon.name }),
      ),
    );
    api.removePlatoon.mockResolvedValue(snap());
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByLabelText('Remove Sample Platoon'));
    await waitFor(() => expect(api.removePlatoon).toHaveBeenCalledWith(handle, platoon.id));
  });
  it('test_10_the_device_sheet_has_the_side_picker_and_the_game_code', async () => {
    await open();
    fireEvent.click(screen.getByLabelText('Edit This device'));
    expect(screen.getByText('This phone plays', { selector: 'legend' })).toBeTruthy();
    expect(screen.getByText('Room code:')).toBeTruthy();
  });
  it('test_11_begin_turn_asks_about_the_built_in_walk_only_when_it_is_missing_and_only_at_turn_zero', async () => {
    const forces = [
      { id: 'b', side: 'blue', name: 'Blue', elements: [] },
      { id: 'r', side: 'red', name: 'Red', elements: [] },
    ];
    await open(snap(0, null, forces));
    const declined = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getAllByText('Begin Turn', { selector: 'button' })[0]);
    expect(declined).toHaveBeenCalled();
    expect(api.beginTurn).not.toHaveBeenCalled();
    expect(screen.getByText('Enter your firer walk, or press Begin Turn again to play the built-in one.')).toBeTruthy();

    cleanup();
    vi.restoreAllMocks();
    api.beginTurn.mockResolvedValue(snap(1));
    // These invented values only distinguish a supplied walk from an absent one.
    await open(
      snap(
        0,
        {
          fireControl: [],
          posture: [],
          signature: [],
          firerWalk: { rungsUpAtClose: 7, rungsDownAtLong: 11, rungsDownMovingOverHalf: 13 },
        },
        forces,
      ),
    );
    const suppliedWalk = vi.spyOn(window, 'confirm');
    fireEvent.click(screen.getAllByText('Begin Turn', { selector: 'button' })[0]);
    await waitFor(() => expect(api.beginTurn).toHaveBeenCalledWith(handle));
    expect(suppliedWalk).not.toHaveBeenCalled();

    cleanup();
    vi.restoreAllMocks();
    api.beginTurn.mockReset();
    await open(snap(1, null, forces));
    const turnOneConfirm = vi.spyOn(window, 'confirm');
    fireEvent.click(screen.getByText('Begin Turn', { selector: 'button' }));
    expect(turnOneConfirm).not.toHaveBeenCalled();
    expect(api.beginTurn).not.toHaveBeenCalled();
  });
  it('test_12_from_turn_one_there_is_no_board', async () => {
    await open(snap(1));
    expect(screen.queryByText('Die tables', { selector: 'h3' })).toBeNull();
  });
});
