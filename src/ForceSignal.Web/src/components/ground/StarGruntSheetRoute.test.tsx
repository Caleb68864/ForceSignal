// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey } from '../../constants.ts';
import type { GameHandle, StarGruntRulesProfile } from '../../types.ts';
import { StarGruntView } from './StarGruntView.tsx';
import type { ComponentProps } from 'react';

const api = vi.hoisted(() => ({ createGame: vi.fn(), readGame: vi.fn(), setProfile: vi.fn() }));
const live = vi.hoisted(() => ({ onChange: undefined as ((version: number | null) => void) | undefined }));
vi.mock('../../lib/groundLive.ts', () => ({
  useGroundLive: (_system: string, _handle: unknown, onChange: (version: number | null) => void) => {
    live.onChange = onChange;
    return 'offline';
  },
}));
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
      'addUnit',
      'replaceUnit',
      'removeUnit',
      'beginTurn',
    ].map((name) => [name, vi.fn()]),
  ),
  ...api,
}));

const handle: GameHandle = { gameId: 'invented-game-id', token: 'invented-test-token' };
// Invented test values: verify the saved Leadership inputs hydrate without implying a rules range.
const profile: StarGruntRulesProfile = {
  bandWidths: [],
  rangeDice: [],
  effectiveBands: null,
  softCoverShift: null,
  hardCoverShift: null,
  inPositionShift: null,
  meleeCoverShift: null,
  lowestLeadershipValue: 23,
  highestLeadershipValue: 71,
};
const snap = (version = 1, savedProfile: StarGruntRulesProfile | null = profile) => ({
  gameId: handle.gameId,
  name: 'Test Hill',
  joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA',
  turnNumber: 0,
  phase: 'NotStarted',
  sides: ['blue', 'red'],
  activeSide: null,
  units: [],
  profile: savedProfile,
  log: [],
  version,
});

beforeEach(() => {
  localStorage.clear();
  api.createGame.mockReset();
  api.readGame.mockReset();
  api.setProfile.mockReset();
  live.onChange = undefined;
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
async function openStored(snapshot = snap(), props: ComponentProps<typeof StarGruntView> = {}) {
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  api.readGame.mockResolvedValue(snapshot);
  const view = render(<StarGruntView {...props} />);
  await screen.findByText(/Reopened Test Hill\./);
  return view;
}

describe('StarGrunt setup sheet route', () => {
  it('test_01_standalone_a_card_opens_its_sheet_and_back_to_the_board_closes_it', async () => {
    await openStored();
    fireEvent.click(screen.getByLabelText('Edit Forces'));
    expect(screen.getByRole('dialog', { name: 'Forces' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Back to the board'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('test_02_controlled_clicking_a_card_calls_onOpenSheet_with_its_name', async () => {
    const onOpenSheet = vi.fn();
    await openStored(snap(), { sheet: null, onOpenSheet });
    fireEvent.click(screen.getByLabelText('Edit Forces'));
    expect(onOpenSheet).toHaveBeenCalledWith('forces');
  });
  it('test_03_controlled_the_sheet_prop_opens_that_sheet', async () => {
    await openStored(snap(), { sheet: 'forces' });
    expect(screen.getByRole('dialog', { name: 'Forces' })).toBeTruthy();
  });
  it('test_04_controlled_back_to_the_board_calls_onCloseSheet', async () => {
    const onCloseSheet = vi.fn();
    await openStored(snap(), { sheet: 'forces', onCloseSheet });
    fireEvent.click(screen.getByLabelText('Back to the board'));
    expect(onCloseSheet).toHaveBeenCalledOnce();
  });
  it('test_05_controlled_an_unknown_sheet_name_shows_the_board', async () => {
    await openStored(snap(), { sheet: 'tables' });
    expect(screen.getByText('Forces', { selector: 'h3' })).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('test_06_a_numbers_sheet_opened_by_the_prop_alone_shows_the_saved_numbers', async () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
    api.readGame.mockResolvedValue(snap());
    render(<StarGruntView sheet="numbers" />);
    await screen.findByLabelText('Lowest Leadership Value');
    await waitFor(() =>
      expect((screen.getByLabelText('Lowest Leadership Value') as HTMLInputElement).value).toBe('23'),
    );
    expect((screen.getByLabelText('Highest Leadership Value') as HTMLInputElement).value).toBe('71');
  });
  it('test_07_typing_in_the_numbers_sheet_survives_a_snapshot_refresh', async () => {
    const onOpenSheet = vi.fn();
    const view = await openStored(snap(), { sheet: 'numbers', onOpenSheet });
    const input = await screen.findByLabelText('Lowest Leadership Value');
    fireEvent.change(input, { target: { value: 'typed' } });
    api.readGame.mockClear();
    api.readGame.mockResolvedValue(snap(2, { ...profile, lowestLeadershipValue: 99 }));
    await act(async () => live.onChange?.(2));
    await waitFor(() => expect(api.readGame).toHaveBeenCalledOnce());
    // The controlled route remains open while the live snapshot updates.
    expect((screen.getByLabelText('Lowest Leadership Value') as HTMLInputElement).value).toBe('typed');
    view.unmount();
  });
  it('test_08_escape_calls_onCloseSheet', async () => {
    const onCloseSheet = vi.fn();
    await openStored(snap(), { sheet: 'forces', onCloseSheet });
    // The view's keydown listener is a passive effect: let it attach before pressing the key.
    await act(async () => {});
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseSheet).toHaveBeenCalledOnce();
  });
});
