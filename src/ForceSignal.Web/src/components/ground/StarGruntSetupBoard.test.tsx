// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey } from '../../constants.ts';
import type { GameHandle } from '../../types.ts';
import { StarGruntView } from './StarGruntView.tsx';

const api = vi.hoisted(() => ({
  createGame: vi.fn(),
  readGame: vi.fn(),
  setProfile: vi.fn(),
  beginTurn: vi.fn(),
  addUnit: vi.fn(),
  replaceUnit: vi.fn(),
  removeUnit: vi.fn(),
}));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({
  ...Object.fromEntries(
    [
      'joinByCode',
      'join',
      'beginActivation',
      'chooseFirstActivator',
      'endTurn',
      'pass',
      'endActivation',
      'confidenceTest',
      'setDisorganised',
      'fire',
      'fightMelee',
      'shakeOff',
      'rally',
      'reorganise',
      'endGame',
      'saveSnapshot',
    ].map((name) => [name, vi.fn()]),
  ),
  ...api,
}));

const handle: GameHandle = { gameId: 'invented-game-id', token: 'invented-test-token' };
const snap = (turnNumber = 0, profile: unknown = null, units: unknown[] = []) => ({
  gameId: handle.gameId,
  name: 'Test Hill',
  joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA',
  turnNumber,
  phase: turnNumber ? 'Activating' : 'NotStarted',
  sides: ['blue', 'red'],
  activeSide: null,
  units,
  profile,
  log: [],
  version: 1,
});
const unit = (id: string, side: string, name: string) => ({
  id,
  side,
  name,
  level: 'Squad',
  qualityDie: 0,
  leadershipValue: 0,
  figures: [],
  figuresAlive: 0,
  fatigue: 'Fresh',
  weapons: [],
  canActivate: false,
  hasActivated: false,
  isDisorganised: false,
});
const startResult = (snapshot = snap()) => ({ gameId: handle.gameId, token: handle.token, snapshot });

beforeEach(() => {
  localStorage.clear();
  api.createGame.mockReset();
  api.readGame.mockReset();
  api.setProfile.mockReset();
  api.beginTurn.mockReset();
  api.addUnit.mockReset();
  api.replaceUnit.mockReset();
  api.removeUnit.mockReset();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
function stored() {
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
}
async function openStored(snapshot: ReturnType<typeof snap> = snap()) {
  stored();
  api.readGame.mockResolvedValue(snapshot);
  render(<StarGruntView />);
  await screen.findByText('Test Hill');
}

describe('StarGrunt setup board', () => {
  it('test_01_start_game_needs_only_a_name', async () => {
    api.createGame.mockResolvedValue(startResult());
    render(<StarGruntView />);
    const name = screen.getByLabelText('Game name');
    fireEvent.change(name, { target: { value: 'Test Hill' } });
    fireEvent.click(screen.getByText('Start Game', { selector: 'button' }));
    await waitFor(() => expect(api.createGame).toHaveBeenCalledWith('Test Hill'));
  });
  it('test_02_the_new_game_screen_has_no_numbers_form', () => {
    render(<StarGruntView />);
    expect(screen.queryByText('Band for D4 troops, inches')).toBeNull();
    expect(screen.queryByText('Numbers for a new game')).toBeNull();
  });
  it('test_03_a_saved_set_is_sent_with_the_new_game', async () => {
    // Invented test input: proves saved player-entered values pass through without implying a table value.
    localStorage.setItem(
      'forcesignal.ground-profiles.stargrunt',
      JSON.stringify([{ name: 'Typed set', savedAt: 1, values: { bandInches: { '4': '47' } } }]),
    );
    api.createGame.mockResolvedValue(startResult());
    render(<StarGruntView />);
    fireEvent.change(screen.getByLabelText('Game name'), { target: { value: 'Test Hill' } });
    fireEvent.change(screen.getByLabelText('Saved numbers'), { target: { value: 'Typed set' } });
    fireEvent.click(screen.getByText('Start Game', { selector: 'button' }));
    await waitFor(() =>
      expect(api.createGame).toHaveBeenCalledWith(
        'Test Hill',
        expect.objectContaining({ bandWidths: [{ qualityDie: 4, inches: expect.any(Number) }] }),
      ),
    );
  });
  it('test_04_turn_zero_shows_three_cards_and_no_inline_roster', async () => {
    await openStored(snap(0, null, [unit('a', 'blue', 'Blue unit')]));
    expect(screen.getByText('Numbers', { selector: 'h3' })).toBeTruthy();
    expect(screen.getByText('Forces', { selector: 'h3' })).toBeTruthy();
    expect(screen.getByText('This device', { selector: 'h3' })).toBeTruthy();
    expect(screen.queryByText('Blue unit')).toBeNull();
  });
  it('test_05_the_numbers_card_says_not_entered_for_an_empty_profile', async () => {
    await openStored();
    expect(screen.getByText('Range table not entered')).toBeTruthy();
    cleanup();
    await openStored(snap(0, { bandWidths: [{ qualityDie: 4, inches: 81 }], rangeDice: [] }));
    expect(screen.queryByText('Range table not entered')).toBeNull();
  });
  it('test_06_the_numbers_sheet_saves_with_set_profile_and_returns_to_the_board', async () => {
    api.setProfile.mockResolvedValue(snap(0, { bandWidths: [], rangeDice: [] }));
    await openStored();
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    fireEvent.click(screen.getByText('Save numbers', { selector: 'button' }));
    await waitFor(() => expect(api.setProfile).toHaveBeenCalled());
    await screen.findByText('Numbers saved to the game.');
    expect(screen.getByText('Forces', { selector: 'h3' })).toBeTruthy();
  });
  it('test_07_the_numbers_sheet_opens_showing_what_the_game_holds', async () => {
    await openStored(snap(0, { bandWidths: [{ qualityDie: 4, inches: 81 }], rangeDice: [] }));
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    expect((screen.getByLabelText('Band for D4 troops, inches') as HTMLInputElement).value).toBe('81');
  });
  it('test_08_saved_numbers_can_be_saved_loaded_and_forgotten', async () => {
    await openStored();
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Player set' } });
    fireEvent.click(screen.getByText('Save these numbers for later'));
    expect(screen.getByText('Player set', { selector: 'option' })).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Saved set'), { target: { value: 'Player set' } });
    fireEvent.click(screen.getByText('Load', { selector: 'button' }));
    expect(screen.getByText('Loaded Player set. Press Save numbers to use them in this game.')).toBeTruthy();
    fireEvent.click(screen.getByText('Forget', { selector: 'button' }));
    expect(screen.queryByText('Player set', { selector: 'option' })).toBeNull();
  });
  it('test_09_the_forces_sheet_adds_edits_and_removes_a_unit', async () => {
    const next = snap(0, null, [unit('u1', 'blue', 'Alpha Squad')]);
    api.addUnit.mockResolvedValue(next);
    api.replaceUnit.mockResolvedValue(next);
    api.removeUnit.mockResolvedValue(snap());
    await openStored();
    fireEvent.click(screen.getByLabelText('Edit Forces'));
    fireEvent.click(screen.getByText('Add Squad', { selector: 'button' }));
    await waitFor(() => expect(api.addUnit).toHaveBeenCalled());
    fireEvent.click(screen.getByLabelText('Edit Alpha Squad'));
    fireEvent.click(screen.getByText('Save Unit'));
    await waitFor(() => expect(api.replaceUnit).toHaveBeenCalled());
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByLabelText('Remove Alpha Squad'));
    await waitFor(() => expect(api.removeUnit).toHaveBeenCalledWith(handle, 'u1'));
  });
  it('test_10_the_device_sheet_has_the_side_picker_and_the_game_code', async () => {
    await openStored();
    fireEvent.click(screen.getByLabelText('Edit This device'));
    expect(screen.getByText('This phone plays', { selector: 'legend' })).toBeTruthy();
    expect(screen.getByText('Room code:')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('red'));
    fireEvent.click(screen.getByText('Back to the board'));
    expect(screen.getByText('This phone plays red')).toBeTruthy();
  });
  it('test_11_the_lead_says_begin_turn_locks_and_the_bar_begins_the_turn', async () => {
    api.beginTurn.mockResolvedValue(snap(1, null, [unit('1', 'blue', 'Blue'), unit('2', 'red', 'Red')]));
    await openStored(snap(0, null, [unit('1', 'blue', 'Blue'), unit('2', 'red', 'Red')]));
    expect(screen.getByText(/Begin Turn locks the roster and the numbers/)).toBeTruthy();
    expect(screen.getByTestId('next-step').textContent).toContain('Begin Turn');
    fireEvent.click(screen.getAllByText('Begin Turn', { selector: 'button' })[0]);
    await waitFor(() => expect(api.beginTurn).toHaveBeenCalledWith(handle));
  });
  it('test_12_from_turn_one_there_is_no_board', async () => {
    await openStored(snap(1));
    expect(screen.queryByText('Numbers', { selector: 'h3' })).toBeNull();
    expect(screen.queryByText(/Begin Turn locks the roster/)).toBeNull();
  });
});
