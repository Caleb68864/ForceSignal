// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey } from '../../constants.ts';
import type { GroundStatus } from '../../lib/screen.ts';
import * as format from '../../lib/format.ts';
import type { GameHandle, StarGruntSnapshot } from '../../types.ts';
import { StarGruntView } from './StarGruntView.tsx';

const api = vi.hoisted(() => ({ readGame: vi.fn(), endGame: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({
  ...api,
  createGame: vi.fn(),
  addUnit: vi.fn(),
  removeUnit: vi.fn(),
  replaceUnit: vi.fn(),
  setProfile: vi.fn(),
  beginTurn: vi.fn(),
  chooseFirstActivator: vi.fn(),
  pass: vi.fn(),
  endTurn: vi.fn(),
  endActivation: vi.fn(),
  takeStep: vi.fn(),
  setLeavesCover: vi.fn(),
  confidenceTest: vi.fn(),
  fire: vi.fn(),
  fightMelee: vi.fn(),
}));
const handle: GameHandle = { gameId: 'game-test', token: 'invented-test-token' };
// Invented roster values provide unit-count evidence without representing a rules profile.
const unit = (id: string, side: string, alive = 2) => ({
  id,
  name: `${side} unit`,
  side,
  level: 'test',
  qualityDie: 0,
  leadershipValue: 0,
  fatigue: '',
  figures: [],
  figuresAlive: alive,
  fullStrength: 2,
  figuresWounded: 0,
  isLeaderDown: false,
  suppressionMarkers: 0,
  confidence: '',
  isDisorganised: false,
  isInCover: false,
  nextMoveLeavesCover: false,
  reactionTestCleared: false,
  hasActivated: false,
  weapons: [],
  canActivate: true,
  activationBlocker: null,
  weaponLegality: [],
});
function snapshot(
  options: {
    concluded?: { concludedBy: string };
    turnNumber?: number;
    activeSide?: string;
    activatingUnitId?: string;
  } = {},
): StarGruntSnapshot {
  return {
    gameId: handle.gameId,
    name: 'Hill & Vale',
    turnNumber: options.turnNumber ?? 1,
    phase: options.turnNumber === 0 ? 'NotStarted' : 'Activating',
    sides: ['blue', 'red'],
    activeSide: options.activeSide ?? 'red',
    activatingUnitId: options.activatingUnitId,
    units: [unit('blue-1', 'blue'), unit('red-1', 'red')],
    profile: { bandWidths: [], rangeDice: [] },
    log: ['A test log entry.'],
    joinCode: 'cobalt raven nova iron',
    ...(options.concluded ? { concluded: options.concluded } : {}),
  } as unknown as StarGruntSnapshot;
}
async function open(
  current = snapshot(),
  props: { menuOpen?: boolean; onHome?: () => void; onStatus?: (status: GroundStatus | null) => void } = {},
) {
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  api.readGame.mockResolvedValue(current);
  render(<StarGruntView {...props} />);
  await screen.findByText('Reopened Hill & Vale.', { selector: '.next-step-notice span' });
}
const button = (name: string) => screen.getByText(name, { selector: 'button' });
beforeEach(() => {
  localStorage.clear();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('StarGrunt menu, side and debrief', () => {
  it('test_01_the_menu_is_not_shown_unless_menuOpen', async () => {
    await open();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('test_02_the_menu_lists_snapshot_log_end_and_leave', async () => {
    await open(snapshot({ turnNumber: 0 }), { menuOpen: true });
    await screen.findByText('Save snapshot');
    expect(document.querySelectorAll('.menu-actions button')).toHaveLength(4);
    expect(document.body.textContent).toContain('End game');
    expect(document.body.textContent).toContain('Leave game on this device');
  });
  it('test_03_end_game_asks_then_ends_the_game_and_closes', async () => {
    await open(snapshot(), { menuOpen: true });
    await screen.findByText('End game');
    api.endGame.mockResolvedValue(snapshot({ concluded: { concludedBy: 'a device' } }));
    fireEvent.click(button('End game'));
    expect(window.confirm).toHaveBeenCalledWith('End this game for everyone? Nothing more can be played in it.');
    expect(api.endGame).toHaveBeenCalledWith(handle, 'a device');
    expect(await screen.findByText('Game over')).toBeTruthy();
  });
  it('test_04_leave_asks_forgets_the_game_and_goes_home', async () => {
    const onHome = vi.fn();
    const onStatus = vi.fn();
    localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
    api.readGame.mockResolvedValue(snapshot());
    render(<StarGruntView menuOpen onHome={onHome} onStatus={onStatus} />);
    await screen.findByText('Reopened Hill & Vale.', { selector: '.next-step-notice span' });
    await screen.findByText('Leave game on this device');
    fireEvent.click(button('Leave game on this device'));
    expect(localStorage.getItem(starGruntGameKey)).toBeNull();
    expect(onHome).toHaveBeenCalledOnce();
    await waitFor(() => expect(onStatus).toHaveBeenLastCalledWith(null));
  });
  it('test_05_save_snapshot_and_export_log_download_files', async () => {
    const download = vi.spyOn(format, 'downloadText').mockImplementation(() => {});
    await open(snapshot(), { menuOpen: true });
    await screen.findByText('Save snapshot');
    fireEvent.click(button('Save snapshot'));
    fireEvent.click(button('Export log'));
    expect(download).toHaveBeenCalledWith(
      'hill-vale-snapshot.json',
      'application/json',
      expect.stringContaining('"name": "Hill & Vale"'),
    );
    expect(download).toHaveBeenCalledWith(
      'hill-vale-log.txt',
      'text/plain',
      expect.stringContaining('A test log entry.'),
    );
  });
  it('test_06_the_page_has_no_finish_or_leave_button', async () => {
    await open(snapshot(), { menuOpen: true });
    await screen.findByText('Save snapshot');
    expect(screen.queryByText('Finish Game', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Leave Game', { selector: 'button' })).toBeNull();
  });
  it('test_07_a_phone_that_plays_blue_reads_waiting_for_red', async () => {
    await open(snapshot({ activeSide: 'red' }), { menuOpen: true });
    await screen.findByText('Save snapshot');
    fireEvent.click(screen.getByLabelText('blue', { selector: 'input' }));
    await screen.findByText('Waiting for red');
    expect(screen.getByLabelText('Activate red unit').hasAttribute('disabled')).toBe(false);
  });
  it('test_08_a_phone_that_plays_both_always_reads_your_move', async () => {
    await open(snapshot({ activeSide: 'red' }));
    expect(screen.getByText(/^Your move\./)).toBeTruthy();
  });
  it('test_09_a_concluded_game_shows_the_debrief_with_units_remaining', async () => {
    await open(snapshot({ concluded: { concludedBy: 'a device' } }));
    expect(await screen.findByRole('heading', { name: 'Game over' })).toBeTruthy();
    expect(screen.getAllByText('1 of 1 units remaining')).toHaveLength(2);
  });
  it('test_10_the_debrief_exports_the_log_and_goes_home', async () => {
    const download = vi.spyOn(format, 'downloadText').mockImplementation(() => {});
    const onHome = vi.fn();
    await open(snapshot({ concluded: { concludedBy: 'a device' } }), { onHome });
    await screen.findByRole('heading', { name: 'Game over' });
    fireEvent.click(button('Export log'));
    expect(download).toHaveBeenCalledWith(
      'hill-vale-log.txt',
      'text/plain',
      expect.stringContaining('A test log entry.'),
    );
    fireEvent.click(button('Back to Home'));
    expect(onHome).toHaveBeenCalledOnce();
  });
  it('test_11_the_menu_shows_the_numbers_and_the_side_picker_and_has_no_undo', async () => {
    await open(snapshot(), { menuOpen: true });
    await screen.findByText('Save snapshot');
    expect(screen.getByText(/Range table:/)).toBeTruthy();
    expect(screen.getByText('This phone plays')).toBeTruthy();
    expect(screen.queryByText(/undo/i)).toBeNull();
  });
});
