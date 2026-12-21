// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey } from '../../constants.ts';
import type { DirtsideSnapshot, GameHandle } from '../../types.ts';
import { DirtsideView } from './DirtsideView.tsx';

const mocks = vi.hoisted(() => ({ readGame: vi.fn(), fire: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/dirtsideApi.ts', () => mocks);

const handle: GameHandle = { gameId: 'game-activation', token: 'invented-test-token' };
function makeSnapshot(options: { kind?: string; activated?: boolean; opportunity?: boolean } = {}): DirtsideSnapshot {
  const element = {
    id: 'blue-1',
    name: 'Blue Vehicle',
    isDestroyed: false,
    isDamaged: false,
    isSystemsDown: false,
    movedOverHalf: false,
    areaDefenceSensorsLive: false,
    movement: 7,
    hasChosen: false,
    hasMoved: false,
    hasTakenCombatAction: false,
    hasStoodDown: false,
    weapons: ['Invented Weapon'],
    canRecoverSystems: false,
    canIntercept: false,
  };
  const blue = {
    id: 'blue',
    name: 'Blue Platoon',
    side: 'blue',
    kind: options.kind ?? 'Armour',
    isCybertank: false,
    confidence: 'Confident',
    isUnderFire: false,
    isDisorganised: false,
    hasActivated: Boolean(options.activated),
    canActivate: !options.activated,
    elements: [element],
  };
  const red = {
    ...blue,
    id: 'red',
    name: 'Red Platoon',
    side: 'red',
    hasActivated: false,
    canActivate: true,
    elements: [{ ...element, id: 'red-1', name: 'Red Vehicle' }],
  };
  return {
    gameId: handle.gameId,
    name: 'Invented Test Game',
    turnNumber: 1,
    phase: options.activated ? 'Activating' : 'Activations',
    sides: ['blue', 'red'],
    activeSide: 'blue',
    activatingUnitId: options.activated ? 'blue' : null,
    elementsStillToChoose: options.activated ? ['blue-1'] : [],
    canEndActivation: false,
    whyActivationCannotEnd: 'Invented test refusal.',
    units: [blue, red],
    log: [],
    version: 1,
    ...(options.opportunity
      ? { opportunityWindow: { moverUnitId: 'blue', moverElementId: 'blue-1', yetToAnswer: ['red'] } }
      : {}),
  } as DirtsideSnapshot;
}
async function open(options: { kind?: string; activated?: boolean; opportunity?: boolean } = {}) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  mocks.readGame.mockResolvedValue(makeSnapshot(options));
  render(<DirtsideView />);
  await screen.findByText('Reopened Invented Test Game.');
}

describe('Dirtside activation screen', () => {
  beforeEach(() => {
    localStorage.clear();
    mocks.readGame.mockReset();
    mocks.fire.mockReset();
  });
  afterEach(() => {
    cleanup();
    window.history.replaceState(null, '', '/');
  });

  it('test_01_an_activated_platoon_shows_the_activation_screen_and_the_waiting_line', async () => {
    await open({ activated: true });
    expect(screen.getByRole('region', { name: 'Blue Platoon activation' })).toBeTruthy();
    expect(screen.getByText('blue · Armour · 1 of 1 elements')).toBeTruthy();
    expect(screen.getByText('Waiting on: Blue Vehicle.')).toBeTruthy();
  });

  it('test_02_moves_is_the_default_and_only_it_is_mounted', async () => {
    await open({ activated: true });
    expect(screen.getByText('That move covers over half its movement')).toBeTruthy();
    expect(screen.queryByLabelText('Firing element')).toBeNull();
    expect(screen.queryByLabelText('Close assault')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Firefight' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Moves' }).getAttribute('aria-pressed')).toBe('true');
  });

  it('test_03_choosing_direct_fire_mounts_only_the_fire_form', async () => {
    await open({ activated: true });
    fireEvent.click(screen.getByRole('button', { name: 'Direct fire' }));
    expect(screen.getByLabelText('Target platoon')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Fire' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move Blue Vehicle' })).toBeNull();
    expect(screen.queryByLabelText('Close assault')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Firefight' })).toBeNull();
  });

  it('test_04_firefight_is_offered_only_for_dismounted_infantry', async () => {
    await open({ activated: true });
    expect(screen.queryByRole('button', { name: 'Firefight' })).toBeNull();
    cleanup();
    await open({ activated: true, kind: 'DismountedInfantry' });
    expect(screen.getByRole('button', { name: 'Firefight' })).toBeTruthy();
  });

  it('test_05_choosing_assault_mounts_only_the_assault_panel', async () => {
    await open({ activated: true });
    fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
    expect(screen.getByLabelText('Close assault')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Move Blue Vehicle' })).toBeNull();
    expect(screen.queryByLabelText('Firing element')).toBeNull();
    expect(screen.queryByRole('group', { name: 'Firefight' })).toBeNull();
  });

  it('test_06_typed_fire_inputs_survive_switching_forms', async () => {
    await open({ activated: true });
    fireEvent.click(screen.getByRole('button', { name: 'Direct fire' }));
    fireEvent.change(screen.getByLabelText('Target posture'), { target: { value: 'HullDown' } });
    fireEvent.click(screen.getByRole('button', { name: 'Moves' }));
    fireEvent.click(screen.getByRole('button', { name: 'Direct fire' }));
    expect((screen.getByLabelText('Target posture') as HTMLSelectElement).value).toBe('HullDown');
  });

  it('test_07_a_refused_shot_shows_beside_the_fire_button_and_clears_on_switching', async () => {
    await open({ activated: true });
    mocks.fire.mockRejectedValue(new Error('Invented refusal sentence.'));
    fireEvent.click(screen.getByRole('button', { name: 'Direct fire' }));
    fireEvent.click(screen.getByRole('button', { name: 'Fire' }));
    const refusal = await screen.findByText('Invented refusal sentence.', { selector: '.ground-refusal' });
    const fireButton = screen.getByRole('button', { name: 'Fire' });
    expect(refusal.parentElement).toBe(fireButton.parentElement?.parentElement);
    fireEvent.click(screen.getByRole('button', { name: 'Moves' }));
    expect(screen.queryByText('Invented refusal sentence.', { selector: '.ground-refusal' })).toBeNull();
  });

  it('test_08_the_opportunity_fire_group_shows_on_every_choice_while_a_window_is_open', async () => {
    await open({ activated: true, opportunity: true });
    expect(screen.getByRole('group', { name: 'Opportunity fire' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Direct fire' }));
    expect(screen.getByRole('group', { name: 'Opportunity fire' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
    expect(screen.getByRole('group', { name: 'Opportunity fire' })).toBeTruthy();
    cleanup();
    await open({ activated: true, kind: 'DismountedInfantry', opportunity: true });
    fireEvent.click(screen.getByRole('button', { name: 'Firefight' }));
    expect(screen.getByRole('group', { name: 'Opportunity fire' })).toBeTruthy();
  });

  it('test_09_platoons_is_the_default_tab_and_only_the_active_tab_is_mounted', async () => {
    await open({ activated: true });
    expect(screen.getByRole('tab', { name: 'Platoons' }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByText('Blue Platoon')).toBeTruthy();
    expect(screen.queryByText("This game's numbers")).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Numbers' }));
    expect(screen.getByText("This game's numbers")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Activate Blue Platoon' })).toBeNull();
  });

  it('test_10_with_nobody_activated_there_is_no_activation_screen', async () => {
    await open();
    expect(screen.queryByLabelText('Blue Platoon activation')).toBeNull();
  });
});
