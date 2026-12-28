// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DirtsideSnapshot, GameHandle, StarGruntSnapshot } from './types.ts';
import { dirtsideGameKey, gameModeKey, starGruntGameKey } from './constants.ts';

const readFeatures = vi.fn<() => Promise<{ starGrunt: boolean; dirtside: boolean }>>(() => Promise.resolve({ starGrunt: true, dirtside: true }));
vi.mock('./lib/starGruntApi.ts', () => ({
  readFeatures: () => readFeatures(),
  readGame: () => readStarGame(),
  setProfile: (...args: unknown[]) => saveStarProfile(...args),
  endGame: vi.fn(),
}));
const readStarGame = vi.fn<() => Promise<StarGruntSnapshot>>();
const saveStarProfile = vi.fn<(...args: unknown[]) => Promise<StarGruntSnapshot>>();
const readDirtGame = vi.fn<() => Promise<DirtsideSnapshot>>();
vi.mock('./lib/dirtsideApi.ts', () => ({ readGame: () => readDirtGame(), endGame: vi.fn() }));
vi.mock('./lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('@microsoft/signalr', () => ({ HubConnectionBuilder: class { withUrl() { return this; } withAutomaticReconnect() { return this; } build() { return { on: () => undefined, onreconnecting: () => undefined, onclose: () => undefined, onreconnected: () => undefined, start: () => Promise.resolve(), stop: () => Promise.resolve(), invoke: () => Promise.resolve() }; } } }));
const mountedRoots: Root[] = [];
vi.mock('react-dom/client', async (actual) => {
  const source = await actual<typeof import('react-dom/client')>();
  return { ...source, createRoot: (...args: Parameters<typeof source.createRoot>) => { const root = source.createRoot(...args); mountedRoots.push(root); return root; } };
});
function unmountApps() { act(() => { for (const root of mountedRoots.splice(0)) root.unmount(); }); }
const handle: GameHandle = { gameId: 'invented-route-game', token: 'invented-route-token' };
const starSnapshot = (): StarGruntSnapshot => ({ gameId: handle.gameId, name: 'Invented Test Game', joinCode: 'PIVOT-VIOLET-SEVEN-INDIGO', turnNumber: 0, phase: 'NotStarted', sides: ['blue', 'red'], units: [], profile: { bandWidths: [], rangeDice: [] }, log: [], version: 1 });
const dirtSnapshot = (): DirtsideSnapshot => ({ gameId: handle.gameId, name: 'Invented Dirtside Game', turnNumber: 0, phase: 'NotStarted', sides: ['blue', 'red'], elementsStillToChoose: [], canEndActivation: false, units: [], log: [], version: 1, profile: null, chitPot: null });
function storedStar() { localStorage.setItem(gameModeKey, JSON.stringify('stargrunt')); localStorage.setItem(starGruntGameKey, JSON.stringify(handle)); }
function storedDirt() { localStorage.setItem(gameModeKey, JSON.stringify('dirtside')); localStorage.setItem(dirtsideGameKey, JSON.stringify(handle)); }
async function openApp() { document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx'); }
beforeAll(async () => { localStorage.clear(); document.body.innerHTML = '<div id="app"></div>'; await import('./main.tsx'); await screen.findByText('Start a new game', { selector: 'button' }, { timeout: 60_000 }); unmountApps(); vi.resetModules(); document.body.innerHTML = ''; }, 120_000);
beforeEach(() => {
  window.history.replaceState(null, '', '/'); vi.resetModules(); localStorage.clear();
  readFeatures.mockReset().mockResolvedValue({ starGrunt: true, dirtside: true });
  readStarGame.mockReset().mockResolvedValue(starSnapshot()); saveStarProfile.mockReset().mockResolvedValue(starSnapshot());
  readDirtGame.mockReset().mockResolvedValue(dirtSnapshot());
});
afterEach(() => { unmountApps(); window.history.replaceState(null, '', '/'); document.body.innerHTML = ''; vi.restoreAllMocks(); });

describe('ground route wiring', () => {
  it('test_01_opening_a_stargrunt_card_puts_the_sheet_in_the_hash', async () => { storedStar(); await openApp(); fireEvent.click(await screen.findByLabelText('Edit Forces')); expect(await screen.findByRole('dialog', { name: 'Forces' })).toBeTruthy(); expect(window.location.hash).toBe('#/setup/forces'); });
  it('test_02_browser_back_closes_the_sheet_and_shows_the_board', async () => { storedStar(); await openApp(); fireEvent.click(await screen.findByLabelText('Edit Forces')); await screen.findByRole('dialog', { name: 'Forces' }); window.history.back(); await waitFor(() => expect(window.location.hash).toBe('#/setup')); expect(await screen.findByRole('region', { name: 'Invented Test Game' })).toBeTruthy(); });
  it('test_03_the_header_back_arrow_closes_the_sheet_too', async () => { storedStar(); await openApp(); fireEvent.click(await screen.findByLabelText('Edit Forces')); await screen.findByRole('dialog', { name: 'Forces' }); fireEvent.click(screen.getByLabelText('Close')); await waitFor(() => expect(window.location.hash).toBe('#/setup')); });
  it('test_04_a_reload_at_a_sheet_hash_keeps_the_sheet', async () => { storedStar(); window.history.replaceState(null, '', '#/setup/forces'); await openApp(); expect(await screen.findByRole('dialog', { name: 'Forces' })).toBeTruthy(); expect(document.querySelector('main')?.getAttribute('data-screen')).toBe('setup'); });
  it('test_05_an_invalid_sub_route_falls_back_to_the_screen_root', async () => { storedStar(); window.history.replaceState(null, '', '#/setup/bogus'); await openApp(); expect(await screen.findByRole('region', { name: 'Invented Test Game' })).toBeTruthy(); await waitFor(() => expect(window.location.hash).toBe('#/setup')); unmountApps(); window.history.replaceState(null, '', '#/setup/tables'); vi.resetModules(); await openApp(); expect(await screen.findByRole('region', { name: 'Invented Test Game' })).toBeTruthy(); await waitFor(() => expect(window.location.hash).toBe('#/setup')); });
  it('test_06_dirtside_tables_and_chitpot_are_routes', async () => { storedDirt(); await openApp(); fireEvent.click(await screen.findByLabelText('Edit Die tables')); expect(await screen.findByRole('dialog', { name: 'Die tables' })).toBeTruthy(); expect(window.location.hash).toBe('#/setup/tables'); window.history.back(); await waitFor(() => expect(window.location.hash).toBe('#/setup')); fireEvent.click(await screen.findByLabelText('Edit Chit pot')); expect(await screen.findByRole('dialog', { name: 'Chit pot' })).toBeTruthy(); expect(window.location.hash).toBe('#/setup/chitpot'); });
  it('test_07_a_full_thrust_sheet_name_is_not_a_ground_route', async () => { storedDirt(); window.history.replaceState(null, '', '#/setup/fleet'); await openApp(); expect(await screen.findByRole('region', { name: 'Invented Dirtside Game' })).toBeTruthy(); await waitFor(() => expect(window.location.hash).toBe('#/setup')); });
  it('test_08_save_numbers_closes_the_sheet_and_the_hash_returns_to_setup', async () => { storedStar(); await openApp(); fireEvent.click(await screen.findByLabelText('Edit Numbers')); await screen.findByRole('dialog', { name: 'Numbers' }); fireEvent.click(await screen.findByText('Save numbers', { selector: 'button' })); await waitFor(() => expect(window.location.hash).toBe('#/setup')); });
  it('test_09_menu_over_a_sheet_keeps_the_unsaved_input_and_returns_to_the_sheet', async () => {
    storedStar(); await openApp();
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    const dialog = await screen.findByRole('dialog', { name: 'Numbers' });
    const band = within(dialog).getByLabelText(/Band for D6 troops/) as HTMLInputElement;
    fireEvent.change(band, { target: { value: '17' } });
    expect(band.value).toBe('17');
    fireEvent.click(screen.getByLabelText('Game menu'));
    await screen.findByRole('dialog', { name: 'Game menu' });
    // Only the menu is exposed as a modal dialog while it is over the sheet.
    expect(screen.queryByRole('dialog', { name: 'Numbers' })).toBeNull();
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect((within((document.querySelector('[role="dialog"][aria-label="Numbers"]') as HTMLElement)).getByLabelText(/Band for D6 troops/) as HTMLInputElement).value).toBe('17');
    fireEvent.click(screen.getByLabelText('Close menu'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup/numbers'));
    expect(screen.queryByRole('dialog', { name: 'Game menu' })).toBeNull();
    expect((within((document.querySelector('[role="dialog"][aria-label="Numbers"]') as HTMLElement)).getByLabelText(/Band for D6 troops/) as HTMLInputElement).value).toBe('17');
    fireEvent.click(screen.getByLabelText('Back to the board'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    expect(screen.queryByRole('dialog', { name: 'Numbers' })).toBeNull();
  });
  it('test_10_help_over_a_sheet_keeps_the_unsaved_input_and_returns_to_the_sheet', async () => {
    storedStar(); await openApp();
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    const dialog = await screen.findByRole('dialog', { name: 'Numbers' });
    fireEvent.change(within(dialog).getByLabelText(/Band for D6 troops/), { target: { value: '23' } });
    fireEvent.click(screen.getByLabelText('How to play'));
    await waitFor(() => expect(window.location.hash).toBe('#/setup/help'));
    expect((within((document.querySelector('[role="dialog"][aria-label="Numbers"]') as HTMLElement)).getByLabelText(/Band for D6 troops/) as HTMLInputElement).value).toBe('23');
    window.history.back();
    await waitFor(() => expect(window.location.hash).toBe('#/setup/numbers'));
    expect((within((document.querySelector('[role="dialog"][aria-label="Numbers"]') as HTMLElement)).getByLabelText(/Band for D6 troops/) as HTMLInputElement).value).toBe('23');
  });
  it('test_11_escape_with_the_menu_over_a_sheet_closes_only_the_menu', async () => {
    storedStar(); await openApp();
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    const dialog = await screen.findByRole('dialog', { name: 'Numbers' });
    fireEvent.change(within(dialog).getByLabelText(/Band for D6 troops/), { target: { value: '31' } });
    fireEvent.click(screen.getByLabelText('Game menu'));
    await screen.findByRole('dialog', { name: 'Game menu' });
    const goSpy = vi.spyOn(window.history, 'go');
    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Game menu' })).toBeNull());
    await waitFor(() => expect(window.location.hash).toBe('#/setup/numbers'));
    expect(goSpy).toHaveBeenCalledTimes(1);
    expect((within((document.querySelector('[role="dialog"][aria-label="Numbers"]') as HTMLElement)).getByLabelText(/Band for D6 troops/) as HTMLInputElement).value).toBe('31');
  });
  it('test_12_closing_the_menu_over_a_sheet_puts_focus_back_on_the_control_that_opened_it', async () => {
    storedStar(); await openApp();
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    await screen.findByRole('dialog', { name: 'Numbers' });
    const opener = screen.getByLabelText('Game menu');
    opener.focus();
    fireEvent.click(opener);
    await screen.findByRole('dialog', { name: 'Game menu' });
    expect(document.activeElement).toBe(screen.getByLabelText('Close menu'));
    fireEvent.click(screen.getByLabelText('Close menu'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Game menu' })).toBeNull());
    await waitFor(() => expect(window.location.hash).toBe('#/setup/numbers'));
    expect(document.activeElement).toBe(screen.getByLabelText('Game menu'));
  });
  it('test_13_end_game_from_the_menu_over_a_sheet_does_not_bring_the_sheet_back', async () => {
    storedStar(); await openApp();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    await screen.findByRole('dialog', { name: 'Numbers' });
    fireEvent.click(screen.getByLabelText('Game menu'));
    fireEvent.click(await screen.findByText('End game', { selector: 'button' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Game menu' })).toBeNull());
    await waitFor(() => expect(window.location.hash).toBe('#/setup'));
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(window.location.hash).toBe('#/setup');
    expect(screen.queryByRole('dialog', { name: 'Numbers' })).toBeNull();
  });
  it('test_14_a_save_finishing_while_the_menu_is_open_does_not_close_the_menu', async () => {
    storedStar(); await openApp();
    let finish: (snapshot: StarGruntSnapshot) => void = () => undefined;
    saveStarProfile.mockReturnValue(new Promise<StarGruntSnapshot>((resolve) => { finish = resolve; }));
    fireEvent.click(await screen.findByLabelText('Edit Numbers'));
    await screen.findByRole('dialog', { name: 'Numbers' });
    fireEvent.click(await screen.findByText('Save numbers', { selector: 'button' }));
    fireEvent.click(screen.getByLabelText('Game menu'));
    await screen.findByRole('dialog', { name: 'Game menu' });
    await act(async () => { finish(starSnapshot()); });
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(screen.getByRole('dialog', { name: 'Game menu' })).toBeTruthy();
    expect(window.location.hash).toBe('#/setup/menu');
  });
});
