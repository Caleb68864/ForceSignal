// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey, starGruntGameKey } from '../../constants.ts';
import type { GameHandle } from '../../types.ts';
import { DirtsideView } from './DirtsideView.tsx';
import { StarGruntView } from './StarGruntView.tsx';

const dirt = vi.hoisted(() => ({ read: vi.fn(), assault: vi.fn(), fire: vi.fn(), begin: vi.fn(), end: vi.fn() }));
const star = vi.hoisted(() => ({ read: vi.fn(), fire: vi.fn(), begin: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/dirtsideApi.ts', () => ({
  readGame: dirt.read,
  launchAssault: dirt.assault,
  fire: dirt.fire,
  beginActivation: dirt.begin,
  endActivation: dirt.end,
}));
vi.mock('../../lib/starGruntApi.ts', () => ({ readGame: star.read, fire: star.fire, beginActivation: star.begin }));

const handle: GameHandle = { gameId: 'invented-game', token: 'invented-token' };
const dirtsideSnapshot = (active = 'alpha') => ({
  gameId: handle.gameId,
  name: 'Invented field',
  turnNumber: 1,
  phase: 'Activations',
  sides: ['blue', 'red'],
  activeSide: 'blue',
  activatingUnitId: active,
  elementsStillToChoose: [],
  canEndActivation: true,
  whyActivationCannotEnd: null,
  assault: null,
  profile: {
    fireControl: [],
    posture: [],
    signature: [],
    systemsDownRecoveryRoll: 0,
    systemsDownRecoveryRollWithBackup: 0,
    areaDefenceReach: 0,
    lowestLeadershipValue: 0,
    highestLeadershipValue: 0,
  },
  units: ['alpha', 'bravo'].map((id) => ({
    id,
    name: id,
    side: id === 'alpha' ? 'blue' : 'red',
    kind: 'Armour',
    isCybertank: false,
    confidence: 'Confident',
    isUnderFire: false,
    isDisorganised: false,
    hasActivated: id !== active,
    canActivate: true,
    whyItCannotActivate: null,
    qualityDie: 'D8',
    leadershipValue: 0,
    elements: ['one', 'two'].map((elementId) => ({
      id: `${id}-${elementId}`,
      name: elementId,
      isDestroyed: false,
      isDamaged: false,
      isSystemsDown: false,
      movedOverHalf: false,
      areaDefenceSensorsLive: false,
      movement: 0,
      hasChosen: false,
      hasMoved: false,
      hasTakenCombatAction: false,
      hasStoodDown: false,
      weapons: ['invented weapon'],
      hasBackupSystems: false,
      assaultChits: 0,
      killThreshold: 0,
      canRecoverSystems: false,
      whyItCannotRecoverSystems: null,
    })),
  })),
  log: [],
  version: 1,
});
const starSnapshot = (active = 'alpha') => ({
  gameId: handle.gameId,
  name: 'Invented field',
  joinCode: null,
  turnNumber: 1,
  phase: 'Activating',
  sides: ['blue', 'red'],
  activeSide: 'blue',
  activatingUnitId: active,
  units: ['alpha', 'bravo'].map((id) => ({
    id,
    name: id,
    side: 'blue',
    level: 'Squad',
    qualityDie: 0,
    leadershipValue: 0,
    fatigue: 'Fresh',
    figures: [],
    figuresAlive: 0,
    fullStrength: 0,
    figuresWounded: 0,
    isLeaderDown: false,
    suppressionMarkers: 0,
    confidence: 'Confident',
    isDisorganised: false,
    isInCover: false,
    nextMoveLeavesCover: false,
    reactionTestCleared: false,
    hasActivated: id !== active,
    weapons: [],
    canActivate: true,
    activationBlocker: null,
    weaponLegality: [],
  })),
  profile: { bandWidths: [], rangeDice: [] },
  log: [],
  version: 1,
});

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  for (const mock of [...Object.values(dirt), ...Object.values(star)]) mock.mockReset();
  dirt.read.mockResolvedValue(dirtsideSnapshot());
  star.read.mockResolvedValue(starSnapshot());
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('Dirtside activation reset', () => {
  it('test_01_dirtside_a_choice_made_right_after_the_activation_appears_sticks', async () => {
    render(<DirtsideView />);
    fireEvent.click(await screen.findByText('Reopened Invented field.'));
    fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
    expect(screen.getByLabelText('Close assault')).toBeTruthy();
  });
  it('test_02_dirtside_a_new_activating_unit_resets_to_moves', async () => {
    render(<DirtsideView />);
    await screen.findByText('Reopened Invented field.');
    fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
    dirt.begin.mockResolvedValue(dirtsideSnapshot('bravo'));
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    expect((await screen.findByRole('button', { name: 'Moves' })).getAttribute('aria-pressed')).toBe('true');
  });
  it('test_03_dirtside_a_refusal_clears_when_the_unit_changes', async () => {
    render(<DirtsideView />);
    await screen.findByText('Reopened Invented field.');
    dirt.begin.mockRejectedValueOnce(new Error('Invented refusal.'));
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    await screen.findByText('Invented refusal.');
    dirt.begin.mockResolvedValueOnce(dirtsideSnapshot('bravo'));
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    expect(await screen.findByLabelText('bravo activation')).toBeTruthy();
    expect(screen.queryByText('Invented refusal.')).toBeNull();
  });
  it('test_06_neither_view_resets_the_form_when_the_same_unit_stays_active_across_a_refresh', async () => {
    render(<DirtsideView />);
    await screen.findByText('Reopened Invented field.');
    fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
    dirt.begin.mockResolvedValueOnce(dirtsideSnapshot());
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    expect((await screen.findByRole('button', { name: 'Assault' })).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText('Close assault')).toBeTruthy();

    cleanup();
    render(<StarGruntView />);
    await screen.findByText('Reopened Invented field.');
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
    star.begin.mockResolvedValueOnce(starSnapshot());
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    await screen.findByLabelText('Range');
    expect(
      screen.getByRole('group', { name: 'Choose an action' }).querySelector('button[aria-pressed="true"]')?.textContent,
    ).toBe('Fire');
    expect(screen.getByLabelText('Range')).toBeTruthy();
  });
});

describe('StarGrunt activation reset', () => {
  it('test_04_stargrunt_a_choice_made_right_after_the_activation_appears_sticks', async () => {
    render(<StarGruntView />);
    fireEvent.click(await screen.findByText('Reopened Invented field.'));
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
    expect(screen.getByLabelText('Range')).toBeTruthy();
  });
  it('test_05_stargrunt_a_new_activating_unit_resets_to_actions', async () => {
    render(<StarGruntView />);
    await screen.findByText('Reopened Invented field.');
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
    star.begin.mockResolvedValue(starSnapshot('bravo'));
    fireEvent.click(screen.getByLabelText('Activate bravo'));
    expect((await screen.findByRole('button', { name: 'Actions' })).getAttribute('aria-pressed')).toBe('true');
  });
});
