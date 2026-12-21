// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey, dirtsideGameKey } from '../../constants.ts';
import type { GameHandle } from '../../types.ts';
import { StarGruntView } from './StarGruntView.tsx';
import { DirtsideView } from './DirtsideView.tsx';

const api = vi.hoisted(() => ({ starRead: vi.fn(), dirtRead: vi.fn() }));
const live = vi.hoisted(() => ({ link: 'offline' as 'live' | 'reconnecting' | 'offline' }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => live.link }));
vi.mock('../../lib/starGruntApi.ts', () => ({ readGame: api.starRead }));
vi.mock('../../lib/dirtsideApi.ts', () => ({ readGame: api.dirtRead }));

const handle: GameHandle = { gameId: 'game-1', token: 'invented-test-token' };
const starSnapshot = (extra: Record<string, unknown> = {}) => ({
  gameId: handle.gameId,
  name: 'Hill 43',
  joinCode: null,
  turnNumber: 1,
  phase: 'Activating',
  sides: ['blue', 'red'],
  activeSide: 'blue',
  units: [],
  profile: { bandWidths: [], rangeDice: [] },
  log: [],
  ...extra,
});
const dirtSnapshot = (extra: Record<string, unknown> = {}) => ({
  gameId: handle.gameId,
  name: 'Hill 43',
  joinCode: null,
  turnNumber: 1,
  phase: 'Activating',
  sides: ['blue', 'red'],
  units: [],
  elementsStillToChoose: [],
  canEndActivation: false,
  profile: { fireControl: [], posture: [], signature: [] },
  log: [],
  ...extra,
});

beforeEach(() => {
  localStorage.clear();
  live.link = 'offline';
  api.starRead.mockReset();
  api.dirtRead.mockReset();
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function stored(system: 'stargrunt' | 'dirtside') {
  localStorage.setItem(system === 'stargrunt' ? starGruntGameKey : dirtsideGameKey, JSON.stringify(handle));
}

describe('ground shell status', () => {
  it('test_01_stargrunt_reports_its_game_once_the_snapshot_loads', async () => {
    stored('stargrunt');
    api.starRead.mockResolvedValue(starSnapshot());
    const onStatus = vi.fn();
    render(<StarGruntView onStatus={onStatus} />);
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith({
        system: 'stargrunt',
        handle,
        name: 'Hill 43',
        joinCode: null,
        turnNumber: 1,
        phase: 'Activating',
        concluded: false,
        link: 'offline',
      }),
    );
  });
  it('test_02_dirtside_reports_its_game_once_the_snapshot_loads', async () => {
    stored('dirtside');
    api.dirtRead.mockResolvedValue(dirtSnapshot());
    const onStatus = vi.fn();
    render(<DirtsideView onStatus={onStatus} />);
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith(
        expect.objectContaining({ system: 'dirtside', handle, name: 'Hill 43', phase: 'Activating' }),
      ),
    );
  });
  it('test_03_no_stored_game_reports_null', async () => {
    const onStatus = vi.fn();
    render(<StarGruntView onStatus={onStatus} />);
    await waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(null));
  });
  it('test_04_a_concluded_game_reports_concluded_true', async () => {
    stored('stargrunt');
    api.starRead.mockResolvedValue(starSnapshot({ concluded: { concludedBy: 'test player' } }));
    const onStatus = vi.fn();
    render(<StarGruntView onStatus={onStatus} />);
    await waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(expect.objectContaining({ concluded: true })));
  });
  it('test_05_the_link_state_and_the_join_code_pass_through', async () => {
    live.link = 'live';
    stored('dirtside');
    api.dirtRead.mockResolvedValue(dirtSnapshot({ joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA' }));
    const onStatus = vi.fn();
    render(<DirtsideView onStatus={onStatus} />);
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith(
        expect.objectContaining({ link: 'live', joinCode: 'ALPHA-BRAVO-CHARLIE-DELTA' }),
      ),
    );
  });
  it('test_06_leaving_the_game_reports_null', async () => {
    stored('stargrunt');
    api.starRead.mockResolvedValue(starSnapshot());
    const onStatus = vi.fn();
    render(<StarGruntView onStatus={onStatus} menuOpen />);
    await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
    await screen.findByText('Leave game on this device');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByText('Leave game on this device', { selector: 'button' }));
    await waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(null));
  });
  it('test_07_unmounting_does_not_report_null', async () => {
    stored('stargrunt');
    api.starRead.mockResolvedValue(starSnapshot());
    const onStatus = vi.fn();
    const view = render(<StarGruntView onStatus={onStatus} />);
    await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
    await waitFor(() =>
      expect(onStatus).toHaveBeenLastCalledWith(
        expect.objectContaining({
          system: 'stargrunt',
          handle,
          name: 'Hill 43',
        }),
      ),
    );
    const status = onStatus.mock.lastCall?.[0];
    view.unmount();
    expect(onStatus).toHaveBeenLastCalledWith(status);
  });
  it('test_08_the_bar_is_the_action_bar', async () => {
    stored('stargrunt');
    api.starRead.mockResolvedValue(starSnapshot());
    render(<StarGruntView />);
    const bar = await screen.findByTestId('next-step');
    expect(bar.classList.contains('action-bar')).toBe(true);
    expect(screen.getByText(/^Next:/, { selector: 'button' })).toBeTruthy();
    // Phase 5 changed this on purpose: the notice used to be undismissable, and as a toast above the bar it
    // sat over the control the player was about to press (seen in the browser), so it now has a dismiss button.
    expect(
      screen
        .getByText('Reopened Hill 43.', { selector: '.next-step-notice span' })
        .parentElement?.querySelector('[aria-label="Dismiss message"]'),
    ).not.toBeNull();
  });
});
