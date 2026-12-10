// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { starGruntGameKey } from '../../constants.ts';
import type { GameHandle, StarGruntSnapshot } from '../../types.ts';
import { ApiRequestError } from '../../lib/api.ts';
import { StarGruntView } from './StarGruntView.tsx';

const api = vi.hoisted(() => ({ read: vi.fn(), fire: vi.fn(), begin: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({ readGame: api.read, fire: api.fire, beginActivation: api.begin }));

const handle: GameHandle = { gameId: 'invented-game', token: 'invented-test-token' };
// These fixture values are invented test data, not a rules profile.
const unit = (id: string, name: string, side: string) => ({
  id,
  name,
  side,
  level: 'Squad',
  qualityDie: 8,
  leadershipValue: 2,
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
  hasActivated: true,
  weapons: [
    {
      name: 'Rifles',
      impactDie: 8,
      isSupport: false,
      isCloseRange: false,
      supportFirepowerDie: 6,
      neverJoinsSquadFire: false,
    },
  ],
  canActivate: true,
  activationBlocker: null,
  weaponLegality: [{ name: 'Rifles', canFire: true, blocker: null }],
});
const snapshot = (active = 'alpha'): StarGruntSnapshot =>
  ({
    gameId: handle.gameId,
    name: 'Test field',
    joinCode: null,
    turnNumber: 1,
    phase: 'Activating',
    sides: ['blue', 'red'],
    activeSide: 'blue',
    activatingUnitId: active,
    units: [unit('alpha', 'Alpha', 'blue'), unit('bravo', 'Bravo', 'red')],
    profile: { bandWidths: [], rangeDice: [] },
    log: ['Invented log entry'],
    version: 1,
  }) as unknown as StarGruntSnapshot;

beforeEach(() => {
  localStorage.clear();
  api.read.mockReset();
  api.fire.mockReset();
  api.begin.mockReset();
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  api.read.mockResolvedValue(snapshot());
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});
async function open() {
  render(<StarGruntView />);
  await screen.findByText('Reopened Test field.', { selector: '.next-step-notice span' });
}
function choose(label: string) {
  fireEvent.click(screen.getByRole('button', { name: label }));
}
function submitFire() {
  fireEvent.click(document.querySelector('.ground-action-submit button') as HTMLButtonElement);
}

describe('StarGrunt activation screen', () => {
  it('test_01_an_activated_unit_shows_the_activation_screen_with_its_summary', async () => {
    await open();
    expect(screen.getByLabelText('Alpha activation').textContent).toContain('blue · Squad · 1 of 1 figures');
    expect(screen.getByLabelText('Alpha activation').textContent).toContain('Confident');
  });
  it('test_02_actions_is_the_default_and_only_it_is_mounted', async () => {
    await open();
    expect(screen.getByRole('button', { name: 'Actions' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.queryByLabelText('Range')).toBeNull();
    expect(screen.queryByLabelText('Close assault')).toBeNull();
  });
  it('test_03_choosing_fire_mounts_only_the_fire_form', async () => {
    await open();
    choose('Fire');
    expect(screen.getByLabelText('Range')).toBeTruthy();
    expect(screen.queryByLabelText('Close assault')).toBeNull();
  });
  it('test_04_choosing_close_assault_mounts_only_the_assault_form', async () => {
    await open();
    choose('Close assault');
    expect(screen.getByLabelText('Close assault')).toBeTruthy();
    expect(screen.queryByLabelText('Range')).toBeNull();
  });
  it('test_05_typed_fire_inputs_survive_switching_forms', async () => {
    await open();
    choose('Fire');
    const range = screen.getByLabelText('Range') as HTMLInputElement;
    fireEvent.change(range, { target: { value: '17' } });
    choose('Actions');
    choose('Fire');
    expect((screen.getByLabelText('Range') as HTMLInputElement).value).toBe('17');
  });
  it('test_06_a_refused_shot_shows_beside_the_fire_button', async () => {
    await open();
    choose('Fire');
    api.fire.mockRejectedValueOnce(new ApiRequestError('Invented refusal.', 400));
    submitFire();
    const refusal = await screen.findByText('Invented refusal.', { selector: '.ground-refusal' });
    expect(refusal.previousElementSibling?.classList.contains('ground-action-submit')).toBe(true);
  });
  it('test_07_the_refusal_clears_on_switching_form_and_on_success', async () => {
    await open();
    choose('Fire');
    api.fire.mockRejectedValueOnce(new ApiRequestError('Invented refusal.', 400));
    submitFire();
    await screen.findByText('Invented refusal.', { selector: '.ground-refusal' });
    choose('Actions');
    expect(screen.queryByText('Invented refusal.', { selector: '.ground-refusal' })).toBeNull();
    choose('Fire');
    api.fire.mockRejectedValueOnce(new ApiRequestError('Invented refusal.', 400));
    submitFire();
    await screen.findByText('Invented refusal.', { selector: '.ground-refusal' });
    api.fire.mockResolvedValueOnce(snapshot());
    submitFire();
    await waitFor(() => expect(screen.queryByText('Invented refusal.', { selector: '.ground-refusal' })).toBeNull());
  });
  it('test_08_the_form_resets_to_actions_when_another_unit_is_activated', async () => {
    await open();
    choose('Fire');
    api.begin.mockResolvedValue(snapshot('bravo'));
    fireEvent.click(screen.getByLabelText('Activate Bravo'));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Actions' }).getAttribute('aria-pressed')).toBe('true'),
    );
  });
  it('test_09_roster_is_the_default_tab_and_only_the_active_tab_is_mounted', async () => {
    await open();
    expect(screen.getByRole('tab', { name: 'Roster' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.queryByLabelText('StarGrunt log')).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Numbers' }));
    expect(screen.getByText(/This game's numbers/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Log' }));
    expect(screen.getByLabelText('StarGrunt log')).toBeTruthy();
    expect(screen.getByText('Invented log entry')).toBeTruthy();
  });
  it('test_10_with_nobody_activated_there_is_no_activation_screen', async () => {
    api.read.mockResolvedValue(snapshot(''));
    await open();
    expect(screen.queryByLabelText('Alpha activation')).toBeNull();
  });
});
