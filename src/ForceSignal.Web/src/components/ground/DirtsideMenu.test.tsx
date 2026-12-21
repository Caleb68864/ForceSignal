// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey } from '../../constants.ts';
import type { GroundStatus } from '../../lib/screen.ts';
import * as format from '../../lib/format.ts';
import type { DirtsideSnapshot, GameHandle } from '../../types.ts';
import { DirtsideView } from './DirtsideView.tsx';

const api = vi.hoisted(() => ({ readGame: vi.fn(), endGame: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/dirtsideApi.ts', () => ({ ...api }));
const handle: GameHandle = { gameId: 'game-test', token: 'invented-test-token' };
// Invented roster state is used only to check that platoons with a surviving element are counted.
function platoon(id: string, side: string, remaining = 1) {
  return {
    id,
    name: `${side} platoon`,
    side,
    kind: 'Armour',
    isCybertank: false,
    confidence: 'Invented test state',
    isUnderFire: false,
    isDisorganised: false,
    hasActivated: false,
    canActivate: true,
    elements: Array.from({ length: remaining }, (_, index) => ({
      id: `${id}-${index}`,
      name: `${side} element ${index}`,
      isDestroyed: false,
      isDamaged: false,
      isSystemsDown: false,
      movedOverHalf: false,
      areaDefenceSensorsLive: false,
      movement: 1,
      hasChosen: false,
      hasMoved: false,
      hasTakenCombatAction: false,
      hasStoodDown: false,
      weapons: [],
    })),
  };
}
function snapshot(
  options: { concluded?: { concludedBy: string }; activeSide?: string; turnNumber?: number } = {},
): DirtsideSnapshot {
  return {
    gameId: handle.gameId,
    name: 'Hill & Vale',
    turnNumber: options.turnNumber ?? 1,
    phase: options.turnNumber === 0 ? 'NotStarted' : 'Activating',
    sides: ['blue', 'red'],
    activeSide: options.activeSide ?? 'red',
    units: [platoon('blue-1', 'blue'), platoon('red-1', 'red')],
    elementsStillToChoose: [],
    canEndActivation: false,
    profile: { fireControl: [], posture: [], signature: [] },
    log: ['A test log entry.'],
    joinCode: 'cobalt raven nova iron',
    ...(options.concluded ? { concluded: options.concluded } : {}),
  } as unknown as DirtsideSnapshot;
}
async function open(
  current = snapshot(),
  props: { menuOpen?: boolean; onHome?: () => void; onStatus?: (status: GroundStatus | null) => void } = {},
) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  api.readGame.mockResolvedValue(current);
  render(<DirtsideView {...props} />);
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

describe('Dirtside menu, side and debrief', () => {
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
    expect(await screen.findByRole('heading', { name: 'Game over' })).toBeTruthy();
  });
  it('test_04_leave_asks_forgets_the_game_and_goes_home', async () => {
    const onHome = vi.fn();
    const onStatus = vi.fn();
    localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
    api.readGame.mockResolvedValue(snapshot());
    render(<DirtsideView menuOpen onHome={onHome} onStatus={onStatus} />);
    await screen.findByText('Reopened Hill & Vale.', { selector: '.next-step-notice span' });
    await screen.findByText('Leave game on this device');
    fireEvent.click(button('Leave game on this device'));
    expect(window.confirm).toHaveBeenCalledWith(
      'Leave this game on this device? It stays on the server, but this device will not find it again.',
    );
    expect(localStorage.getItem(dirtsideGameKey)).toBeNull();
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
    expect((screen.getByLabelText('Activate red platoon') as HTMLButtonElement).disabled).toBe(false);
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
    expect(screen.getByText(/Chit pot:/)).toBeTruthy();
    expect(screen.getByText(/Die tables:/)).toBeTruthy();
    expect(screen.getByText(/Firer walk:/)).toBeTruthy();
    expect(screen.getByText('This phone plays')).toBeTruthy();
    expect(screen.queryByText(/undo/i)).toBeNull();
    expect(screen.getByText(/Chit pot:/).className).not.toContain('warning');
    expect(screen.getByText(/Die tables:/).className).toContain('warning');
    expect(screen.getByText(/Firer walk:/).className).toContain('warning');
  });
});
