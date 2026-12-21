// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GroundNextStep } from './GroundNextStep.tsx';
import { StarGruntView } from './StarGruntView.tsx';
import { DirtsideView } from './DirtsideView.tsx';
import { starGruntGameKey, dirtsideGameKey } from '../../constants.ts';
import { ApiRequestError } from '../../lib/api.ts';
import type { GameHandle, StarGruntSnapshot, DirtsideSnapshot } from '../../types.ts';

const api = vi.hoisted(() => ({ starRead: vi.fn(), fire: vi.fn(), addUnit: vi.fn(), dsRead: vi.fn(), begin: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => ({ readGame: api.starRead, fire: api.fire, addUnit: api.addUnit }));
vi.mock('../../lib/dirtsideApi.ts', () => ({ readGame: api.dsRead, beginTurn: api.begin }));

const handle: GameHandle = { gameId: 'game-1', token: 'token-1' };
const star: StarGruntSnapshot = {
  gameId: 'game-1',
  name: 'Hill',
  turnNumber: 1,
  phase: 'Activations',
  sides: ['blue', 'red'],
  activatingUnitId: 'alpha',
  units: [
    {
      id: 'alpha',
      name: 'Alpha',
      side: 'blue',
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
    },
    {
      id: 'bravo',
      name: 'Bravo',
      side: 'red',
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
      hasActivated: false,
      weapons: [],
      canActivate: false,
      activationBlocker: null,
      weaponLegality: [],
    },
  ],
  log: [],
  version: 1,
  profile: { bandWidths: [], rangeDice: [] },
} as StarGruntSnapshot;
const dirt: DirtsideSnapshot = {
  gameId: 'game-1',
  name: 'Ridge',
  turnNumber: 1,
  phase: 'NotStarted',
  sides: ['blue', 'red'],
  units: [],
  elementsStillToChoose: [],
  canEndActivation: false,
  log: [],
  version: 1,
} as DirtsideSnapshot;

describe('ground feedback bar', () => {
  beforeEach(() => {
    localStorage.clear();
    Object.values(api).forEach((mock) => mock.mockReset());
  });
  afterEach(cleanup);
  const step = { heading: 'Turn 1', you: 'Continue.', primary: null } as const;

  it('test_01_no_notice_renders_no_notice_text', () => {
    render(<GroundNextStep step={step} />);
    expect(document.querySelector('.next-step-notice')?.textContent).toBe('');
  });
  it('test_02_a_status_renders_as_a_status_role_inside_the_bar', () => {
    render(<GroundNextStep step={step} notice={{ text: 'Ready.', isError: false }} />);
    expect(withinBar('status').querySelector('span')?.textContent).toBe('Ready.');
  });
  it('test_03_a_refusal_renders_as_an_alert_role_inside_the_bar', () => {
    render(<GroundNextStep step={step} notice={{ text: 'No.', isError: true }} />);
    expect(withinBar('alert').querySelector('span')?.textContent).toBe('No.');
  });
  it('test_04_a_refused_shot_shows_its_sentence_inside_the_bar', async () => {
    openStar();
    api.fire.mockRejectedValueOnce(new ApiRequestError('No range die was entered for that band.', 400));
    await clickStarFire();
    expect(
      (await screen.findByText('No range die was entered for that band.', { selector: '.next-step-notice span' }))
        .textContent,
    ).toContain('No range die was entered for that band.');
  });
  it('test_05_a_refused_shot_is_announced_in_the_bar_and_beside_its_submit', async () => {
    openStar();
    api.fire.mockRejectedValueOnce(new ApiRequestError('No range die.', 400));
    await clickStarFire();
    await screen.findByText('No range die.', { selector: '.next-step-notice span' });
    expect(screen.getAllByRole('alert')).toHaveLength(2);
    expect(document.querySelector('.next-step-notice[role="alert"]')).not.toBeNull();
  });
  it('test_06_the_game_view_has_no_in_place_status_copy', async () => {
    openStar();
    await screen.findByText('Reopened Hill.', { selector: '.next-step-notice span' });
    expect(document.querySelector('.ground-status')).toBeNull();
  });
  it('test_07_a_following_success_replaces_the_refusal_in_the_bar', async () => {
    openStar();
    api.fire
      .mockRejectedValueOnce(new ApiRequestError('No range die.', 400))
      .mockResolvedValueOnce({ ...star, log: ['Shot logged.'] });
    await clickStarFire();
    await screen.findByText('No range die.', { selector: '.next-step-notice span' });
    await clickStarFire();
    expect((await screen.findByText('Shot logged.', { selector: '.next-step-notice span' })).textContent).toContain(
      'Shot logged.',
    );
  });
  it('test_08_a_command_with_no_note_and_no_log_leaves_the_bar_without_a_notice', async () => {
    openStar();
    api.fire.mockResolvedValueOnce(star);
    await clickStarFire();
    await waitFor(() => expect(document.querySelector('.next-step-notice')?.textContent).toBe(''));
  });
  it('test_09_the_setup_screen_alert_is_unchanged', async () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
    api.starRead.mockRejectedValueOnce(new ApiRequestError('Setup refusal.', 400));
    render(<StarGruntView />);
    expect((await screen.findByRole('alert')).textContent).toContain('Setup refusal.');
  });
  it('test_10_a_refused_dirtside_command_shows_inside_the_bar', async () => {
    openDirt();
    api.begin.mockRejectedValueOnce(new ApiRequestError('Begin refused.', 400));
    fireEvent.click(await screen.findByText('Begin Turn', { selector: 'button' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Begin refused.');
  });
  it('test_11_the_dirtside_game_view_has_no_in_place_status_copy', async () => {
    openDirt();
    await screen.findByText('Reopened Ridge.', { selector: '.next-step-notice span' });
    expect(document.querySelector('.ground-status')).toBeNull();
  });
  it('test_12_the_dirtside_setup_screen_alert_is_unchanged', async () => {
    localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
    api.dsRead.mockRejectedValueOnce(new ApiRequestError('Setup refusal.', 400));
    render(<DirtsideView />);
    expect((await screen.findByRole('alert')).textContent).toContain('Setup refusal.');
  });
  it('test_13_refusals_appear_once_in_each_engine_bar', async () => {
    openStar();
    api.fire.mockRejectedValueOnce(new ApiRequestError('Star refusal.', 400));
    await clickStarFire();
    await screen.findByText('Star refusal.', { selector: '.next-step-notice span' });
    const starAlert = document.querySelector('.next-step-notice[role="alert"]') as HTMLElement;
    expect(document.querySelectorAll('.next-step-notice span')).toHaveLength(1);
    expect(starAlert.closest('[aria-label="What to do next"]')).not.toBeNull();
    cleanup();
    openDirt();
    api.begin.mockRejectedValueOnce(new ApiRequestError('Dirtside refusal.', 400));
    fireEvent.click(await screen.findByText('Begin Turn', { selector: 'button' }));
    await screen.findByText('Dirtside refusal.', { selector: '.next-step-notice span' });
    const dirtAlert = document.querySelector('.next-step-notice[role="alert"]') as HTMLElement;
    expect(document.querySelectorAll('.next-step-notice span')).toHaveLength(1);
    expect(dirtAlert.closest('[aria-label="What to do next"]')).not.toBeNull();
  });
});

function withinBar(role: 'status' | 'alert') {
  return screen.getByRole(role);
}
function openStar() {
  localStorage.setItem(starGruntGameKey, JSON.stringify(handle));
  api.starRead.mockResolvedValue(star);
  render(<StarGruntView />);
}
async function clickStarFire() {
  if (document.querySelector('.ground-action-picker button[aria-pressed="true"]')?.textContent !== 'Fire')
    fireEvent.click(await screen.findByRole('button', { name: 'Fire', pressed: false }));
  await screen.findByLabelText('Alpha fire');
  fireEvent.click(document.querySelector('.ground-action-submit button') as HTMLButtonElement);
}
function openDirt() {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  api.dsRead.mockResolvedValue(dirt);
  render(<DirtsideView />);
}
