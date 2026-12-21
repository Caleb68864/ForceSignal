// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dirtsideGameKey } from '../../constants.ts';
import type {
  DirtsideAssaultState,
  DirtsideElementState,
  DirtsidePlatoonState,
  DirtsideSnapshot,
  GameHandle,
} from '../../types.ts';
import { DirtsideView } from './DirtsideView.tsx';

const mocks = vi.hoisted(() => ({
  readGame: vi.fn(),
  addPlatoon: vi.fn(),
  recoverSystems: vi.fn(),
  fire: vi.fn(),
  launchAssault: vi.fn(),
  standAgainstAssault: vi.fn(),
  fightAssaultRound: vi.fn(),
  resolveAssaultAftermath: vi.fn(),
  followThrough: vi.fn(),
  endActivation: vi.fn(),
  endTurn: vi.fn(),
  takeConfidenceTest: vi.fn(),
  takeReactionTest: vi.fn(),
  declareAdvance: vi.fn(),
  setDisorganised: vi.fn(),
  moveElement: vi.fn(),
  firefight: vi.fn(),
  answerOpportunityFire: vi.fn(),
  declineOpportunityFire: vi.fn(),
}));
// The live link to other devices is covered in groundLive.test.ts. Here it must not reach for a
// server: in jsdom a real SignalR start fails and logs after the test has ended.
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/dirtsideApi.ts', () => mocks);

const handle: GameHandle = { gameId: 'game-1', token: 'token-1' };

function element(id: string, name: string, extra: Partial<DirtsideElementState> = {}): DirtsideElementState {
  return {
    id,
    name,
    isDestroyed: false,
    isDamaged: false,
    isSystemsDown: false,
    movedOverHalf: false,
    areaDefenceSensorsLive: false,
    movement: 12,
    hasChosen: false,
    hasMoved: false,
    hasTakenCombatAction: false,
    hasStoodDown: false,
    weapons: ['Main Gun'],
    hasBackupSystems: false,
    assaultChits: 3,
    killThreshold: 6,
    canRecoverSystems: false,
    whyItCannotRecoverSystems: 'Nothing is activated.',
    ...extra,
  };
}

function platoon(
  id: string,
  name: string,
  side: string,
  elements: DirtsideElementState[],
  extra: Partial<DirtsidePlatoonState> = {},
): DirtsidePlatoonState {
  return {
    id,
    name,
    side,
    kind: 'Armour',
    isCybertank: false,
    confidence: 'Confident',
    isUnderFire: false,
    isDisorganised: false,
    hasActivated: false,
    canActivate: true,
    whyItCannotActivate: null,
    qualityDie: 'D8',
    leadershipValue: 2,
    elements,
    ...extra,
  };
}

const alpha = platoon('alpha', 'Alpha Troop', 'blue', [element('alpha-1', 'Tank 1'), element('alpha-2', 'Tank 2')], {
  hasActivated: true,
});
const bravo = platoon('bravo', 'Bravo Troop', 'red', [element('bravo-1', 'Gun 1'), element('bravo-2', 'Gun 2')]);

function snapshotWith(overrides: Partial<DirtsideSnapshot> = {}): DirtsideSnapshot {
  return {
    gameId: 'game-1',
    name: 'Ridge Line',
    turnNumber: 1,
    phase: 'Activations',
    sides: ['blue', 'red'],
    activeSide: 'blue',
    activatingUnitId: 'alpha',
    elementsStillToChoose: ['alpha-1', 'alpha-2'],
    canEndActivation: false,
    whyActivationCannotEnd: 'Every element must say what it is doing.',
    assault: null,
    // 2 to 5, invented, and deliberately backwards from the bound the other engine used to hold:
    // this panel took any number from 0 to 9 and the server took whatever arrived, so 99 and -4
    // both went onto a command marker. What a Leadership Value is comes off this profile now.
    profile: {
      fireControl: [],
      posture: [],
      signature: [],
      systemsDownRecoveryRoll: 0,
      systemsDownRecoveryRollWithBackup: 0,
      areaDefenceReach: 0,
      lowestLeadershipValue: 2,
      highestLeadershipValue: 5,
    },
    units: [alpha, bravo],
    log: [],
    version: 3,
    ...overrides,
  };
}

function assaultAt(stage: string, overrides: Partial<DirtsideAssaultState> = {}): DirtsideAssaultState {
  return {
    attackerUnitId: 'alpha',
    defenderUnitId: 'bravo',
    stage,
    round: 1,
    attackerElementIds: ['alpha-1', 'alpha-2'],
    defenderElementIds: [],
    ...overrides,
  };
}
async function open(snapshot: DirtsideSnapshot) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(handle));
  mocks.readGame.mockResolvedValue(snapshot);
  render(<DirtsideView />);
  await screen.findByText('Reopened Ridge Line.');
  fireEvent.click(screen.getByRole('button', { name: 'Assault' }));
}

describe('Dirtside close assault, keyboard focus', () => {
  beforeEach(() => {
    localStorage.clear();
    for (const mock of Object.values(mocks)) {
      mock.mockReset();
    }
  });

  afterEach(cleanup);

  const panel = () => screen.getByLabelText('Close assault');
  const focusOn = (button: HTMLElement) => {
    button.focus();
    expect(document.activeElement).toBe(button);
    return button;
  };

  it('test_01_launch_hands_focus_to_the_panel', async () => {
    mocks.launchAssault.mockResolvedValue(snapshotWith({ assault: assaultAt('AwaitingDefender') }));
    await open(snapshotWith());
    fireEvent.click(screen.getByLabelText('Tank 1'));
    const launch = focusOn(screen.getByRole('button', { name: 'Launch Assault' }));
    fireEvent.click(launch);
    await screen.findByRole('button', { name: 'Stand' });
    expect(document.activeElement).toBe(panel());
  });

  it('test_02_stand_hands_focus_to_the_panel', async () => {
    mocks.standAgainstAssault.mockResolvedValue(
      snapshotWith({ assault: assaultAt('AwaitingRound', { defenderElementIds: ['bravo-2'] }) }),
    );
    await open(snapshotWith({ assault: assaultAt('AwaitingDefender') }));
    fireEvent.click(screen.getByLabelText('Gun 2'));
    const stand = focusOn(screen.getByRole('button', { name: 'Stand' }));
    fireEvent.click(stand);
    await screen.findByRole('button', { name: 'Fight Round 1' });
    expect(document.activeElement).toBe(panel());
  });

  it('test_03_fight_round_hands_focus_to_the_panel', async () => {
    mocks.fightAssaultRound.mockResolvedValue(snapshotWith({ assault: assaultAt('AwaitingAftermath') }));
    await open(snapshotWith({ assault: assaultAt('AwaitingRound') }));
    const fight = focusOn(screen.getByRole('button', { name: 'Fight Round 1' }));
    fireEvent.click(fight);
    await screen.findByRole('button', { name: 'Resolve Aftermath' });
    expect(document.activeElement).toBe(panel());
  });

  it('test_04_aftermath_hands_focus_to_the_panel', async () => {
    mocks.resolveAssaultAftermath.mockResolvedValue(snapshotWith({ assault: assaultAt('AwaitingFollowThrough') }));
    await open(snapshotWith({ assault: assaultAt('AwaitingAftermath') }));
    const resolve = focusOn(screen.getByRole('button', { name: 'Resolve Aftermath' }));
    fireEvent.click(resolve);
    await screen.findByRole('button', { name: 'Follow Through' });
    expect(document.activeElement).toBe(panel());
  });

  it('test_05_follow_through_hands_focus_to_the_panel', async () => {
    mocks.followThrough.mockResolvedValue(
      snapshotWith({ assault: null, canEndActivation: true, whyActivationCannotEnd: null }),
    );
    await open(snapshotWith({ assault: assaultAt('AwaitingFollowThrough') }));
    const follow = focusOn(screen.getByRole('button', { name: 'Follow Through' }));
    fireEvent.click(follow);
    await screen.findByRole('button', { name: 'Launch Assault' });
    expect(document.activeElement).toBe(panel());
  });

  it('test_06_a_stage_that_does_not_change_keeps_focus_on_its_button', async () => {
    mocks.fightAssaultRound.mockResolvedValue(snapshotWith({ assault: assaultAt('AwaitingRound', { round: 2 }) }));
    await open(snapshotWith({ assault: assaultAt('AwaitingRound', { round: 1 }) }));
    const fight = focusOn(screen.getByRole('button', { name: 'Fight Round 1' }));
    fireEvent.click(fight);
    const next = await screen.findByRole('button', { name: 'Fight Round 2' });
    expect(document.activeElement).toBe(next);
  });

  it('test_07_does_not_take_focus_when_the_screen_first_renders', async () => {
    await open(snapshotWith({ assault: assaultAt('AwaitingRound') }));
    expect(document.activeElement).toBe(document.body);
  });

  it('test_08_does_not_take_focus_from_a_control_outside_the_panel', async () => {
    mocks.fightAssaultRound.mockResolvedValue(snapshotWith({ assault: assaultAt('AwaitingAftermath') }));
    await open(snapshotWith({ assault: assaultAt('AwaitingRound') }));
    const outside = screen
      .getAllByRole('button')
      .find(
        (button) =>
          !panel().contains(button) &&
          !(button as HTMLButtonElement).disabled &&
          button.getAttribute('aria-label') !== 'Dismiss message',
      );
    expect(outside).toBeTruthy();
    if (!outside) {
      throw new Error('Expected an enabled button outside the assault panel.');
    }
    focusOn(outside);
    fireEvent.click(screen.getByRole('button', { name: 'Fight Round 1' }));
    await screen.findByRole('button', { name: 'Resolve Aftermath' });
    expect(document.activeElement).toBe(outside);
  });
});
