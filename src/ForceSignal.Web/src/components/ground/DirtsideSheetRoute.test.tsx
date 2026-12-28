// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey } from '../../constants.ts';
import { DirtsideView } from './DirtsideView.tsx';

const api = vi.hoisted(() => ({ readGame: vi.fn() }));
const live = vi.hoisted(() => ({ followChange: undefined as ((version: number | null) => void) | undefined }));
vi.mock('../../lib/groundLive.ts', () => ({
  useGroundLive: (_system: string, _game: unknown, followChange: (version: number | null) => void) => {
    live.followChange = followChange;
    return 'offline';
  },
}));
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
const snap = (profile: unknown = null, chitPot: unknown = null) => ({
  gameId: handle.gameId,
  name: 'Test Hill',
  joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA',
  turnNumber: 0,
  phase: 'NotStarted',
  sides: ['blue', 'red'],
  activeSide: null,
  units: [],
  profile,
  chitPot: chitPot ? { numericals: [], specials: {}, ...chitPot } : null,
  log: [],
  version: 1,
  elementsStillToChoose: [],
});

beforeEach(() => {
  localStorage.clear();
  api.readGame.mockReset();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
async function renderView(props: React.ComponentProps<typeof DirtsideView> = {}, snapshot = snap()) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  api.readGame.mockResolvedValue(snapshot);
  render(<DirtsideView {...props} />);
  await screen.findByText('Setting up');
}

describe('Dirtside sheet route wiring', () => {
  it('test_01_standalone_a_card_opens_its_sheet_and_back_to_the_board_closes_it', async () => {
    await renderView();
    fireEvent.click(screen.getByLabelText('Edit Die tables'));
    expect(screen.getByText('Fire control')).toBeTruthy();
    fireEvent.click(screen.getByText('Back to the board', { selector: 'button' }));
    expect(screen.getByText('Die tables', { selector: 'h3' })).toBeTruthy();
  });

  it('test_02_controlled_clicking_each_card_calls_onOpenSheet_with_its_name', async () => {
    const onOpenSheet = vi.fn();
    await renderView({ sheet: null, onOpenSheet });
    for (const [label, name] of [
      ['Edit Numbers', 'numbers'],
      ['Edit Die tables', 'tables'],
      ['Edit Chit pot', 'chitpot'],
      ['Edit Forces', 'forces'],
      ['Edit This device', 'device'],
    ]) {
      fireEvent.click(screen.getByLabelText(label));
      expect(onOpenSheet).toHaveBeenLastCalledWith(name);
    }
  });

  it('test_03_controlled_the_sheet_prop_opens_that_sheet', async () => {
    await renderView({ sheet: 'tables' });
    expect(screen.getByText('Fire control')).toBeTruthy();
  });

  it('test_04_controlled_back_to_the_board_calls_onCloseSheet', async () => {
    const onCloseSheet = vi.fn();
    await renderView({ sheet: 'tables', onCloseSheet });
    fireEvent.click(screen.getByText('Back to the board', { selector: 'button' }));
    expect(onCloseSheet).toHaveBeenCalledOnce();
  });

  it('test_05_controlled_an_unknown_sheet_name_shows_the_board', async () => {
    await renderView({ sheet: 'fleet' });
    expect(screen.getByText('Die tables', { selector: 'h3' })).toBeTruthy();
  });

  it('test_06_a_numbers_sheet_opened_by_the_prop_alone_shows_the_saved_numbers', async () => {
    // These invented values verify loading; they are not game rules.
    await renderView(
      { sheet: 'numbers' },
      snap({ fireControl: [], posture: [], signature: [], systemsDownRecoveryRoll: 37 }),
    );
    await waitFor(() => expect((screen.getByLabelText('Repair reaches') as HTMLInputElement).value).toBe('37'));
  });

  it('test_07_a_chitpot_sheet_opened_by_the_prop_alone_shows_the_saved_pot', async () => {
    await renderView(
      { sheet: 'chitpot' },
      snap(null, {
        numericals: [{ colour: 'Red', value: 37, count: 2 }],
        specials: [],
      }),
    );
    await waitFor(() => expect((screen.getByLabelText('Number on the chit') as HTMLInputElement).value).toBe('37'));
  });

  it('test_08_typing_survives_a_snapshot_refresh', async () => {
    const onCloseSheet = vi.fn();
    const props = { sheet: 'numbers', onCloseSheet };
    localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
    // This invented value verifies snapshot refresh handling; it is not a game rule.
    api.readGame.mockResolvedValue(snap({ fireControl: [], posture: [], signature: [], systemsDownRecoveryRoll: 37 }));
    const { rerender } = render(<DirtsideView {...props} />);
    await screen.findByText('Setting up');
    const input = screen.getByLabelText('Repair reaches');
    fireEvent.change(input, { target: { value: 'typed value' } });
    api.readGame.mockResolvedValue({
      ...snap({ fireControl: [], posture: [], signature: [], systemsDownRecoveryRoll: 42 }),
      version: 2,
    });
    live.followChange?.(2);
    await waitFor(() => expect(api.readGame).toHaveBeenCalledTimes(2));
    rerender(<DirtsideView {...props} />);
    await waitFor(() =>
      expect((screen.getByLabelText('Repair reaches') as HTMLInputElement).value).toBe('typed value'),
    );
  });

  it('test_09_escape_calls_onCloseSheet', async () => {
    const onCloseSheet = vi.fn();
    await renderView({ sheet: 'tables', onCloseSheet });
    // The view's keydown listener is a passive effect: let it attach before pressing the key.
    await act(async () => {});
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onCloseSheet).toHaveBeenCalledOnce();
  });
});
