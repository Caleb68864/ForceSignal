import { describe, expect, it } from 'vitest';
import { groundNextStep, phaseWords } from './groundNextStep.ts';
import { bothSides } from './groundSide.ts';

const base = { turnNumber: 1, sides: ['blue', 'red'], unitCount: 2 };

describe('where a ground turn has got to', () => {
  it('test_01_the_concluded_step_says_game_over_and_has_no_primary_action', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', concluded: { concludedBy: 'a device' } }, 'unit'))
      .toMatchObject({ heading: 'Game over', you: 'Ended by a device. Nothing more can be played; the log is still here to read.', primary: null });
  });
  it('names the phase in words, and shows a name it does not know as sent', () => {
    expect(phaseWords('ChoosingFirstActivator')).toBe('Choosing who goes first');
    expect(phaseWords('SomethingNew')).toBe('SomethingNew');
  });

  it('asks for a unit a side before the first turn', () => {
    const step = groundNextStep({ ...base, turnNumber: 0, phase: 'NotStarted', sides: ['blue'], unitCount: 1 }, 'platoon');
    expect(step.heading).toBe('Setting up');
    expect(step.you).toBe('Put a platoon on the table for each side, then Begin Turn.');
    expect(groundNextStep({ ...base, turnNumber: 0, phase: 'NotStarted' }, 'platoon').you).toContain('Begin Turn');
  });

  it('says who chooses who goes first when the game knows', () => {
    expect(groundNextStep({ ...base, phase: 'ChoosingFirstActivator', firstActivationChooser: 'red' }, 'unit').you)
      .toBe('red chooses who goes first.');
    expect(groundNextStep({ ...base, phase: 'ChoosingFirstActivator' }, 'platoon').you)
      .toBe('Choose which side goes first.');
  });

  it('names whose go it is, and the activation still open', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'blue' }, 'platoon').you)
      .toBe('blue activates a platoon, or passes.');
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'blue', activatingName: 'Anvil' }, 'platoon').you)
      .toBe("Finish Anvil's activation, then End Activation.");
  });

  it('points at the next turn once this one is over', () => {
    const step = groundNextStep({ ...base, turnNumber: 3, phase: 'TurnEnded' }, 'unit');
    expect(step.heading).toBe('Turn 3 · Turn over');
    expect(step.you).toBe('Begin Turn to start turn 4.');
  });
});

describe('which side this phone plays', () => {
  const side = (name: string) => ({ kind: 'side' as const, side: name });
  it('test_01_no_preference_is_always_your_move', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'red' }, 'unit').yourMove).toBe(true);
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'red' }, 'unit').waiting).toBeNull();
  });
  it('test_02_both_sides_is_always_your_move', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'red' }, 'unit', bothSides)).toMatchObject({ yourMove: true, waiting: null });
  });
  it('test_03_choose_first_names_the_chooser', () => {
    const turn = { ...base, phase: 'ChoosingFirstActivator', firstActivationChooser: 'red' };
    expect(groundNextStep(turn, 'unit', side('blue'))).toMatchObject({ yourMove: false, waiting: 'Waiting for red' });
    expect(groundNextStep(turn, 'unit', side('red'))).toMatchObject({ yourMove: true, waiting: null });
  });
  it('test_04_activate_and_pass_follow_the_active_side', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'red' }, 'unit', side('blue'))).toMatchObject({ yourMove: false, waiting: 'Waiting for red' });
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'red', units: [{ side: 'red', canActivate: false, hasActivated: true }, { side: 'blue', canActivate: true, hasActivated: false }] }, 'unit', side('blue'))).toMatchObject({ primary: 'pass', yourMove: false, waiting: 'Waiting for red' });
  });
  it('test_05_end_activation_follows_the_activating_side', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', activatingName: 'Anvil', activatingSide: 'red' }, 'unit', side('blue'))).toMatchObject({ primary: 'end-activation', yourMove: false, waiting: 'Waiting for red' });
  });
  it('test_06_begin_turn_and_end_turn_are_anyones', () => {
    expect(groundNextStep({ ...base, phase: 'NotStarted' }, 'unit', side('blue'))).toMatchObject({ yourMove: true, waiting: null });
    expect(groundNextStep({ ...base, phase: 'Activating', units: [{ side: 'blue', canActivate: false, hasActivated: true }] }, 'unit', side('blue'))).toMatchObject({ primary: 'end-turn', yourMove: true, waiting: null });
  });
  it('test_07_a_concluded_game_waits_for_nobody', () => {
    expect(groundNextStep({ ...base, phase: 'Activating', concluded: { concludedBy: 'red' } }, 'unit', side('blue'))).toMatchObject({ yourMove: true, waiting: null });
  });
  it('test_08_existing_wording_is_unchanged_with_a_preference', () => {
    const turn = { ...base, phase: 'Activating', activeSide: 'red' };
    const plain = groundNextStep(turn, 'unit');
    const preferred = groundNextStep(turn, 'unit', side('blue'));
    expect(preferred.heading).toBe(plain.heading);
    expect(preferred.you).toBe(plain.you);
  });
});

describe('the one button to press (playtest M9)', () => {
  const unit = (side: string, canActivate: boolean, hasActivated: boolean) => ({ side, canActivate, hasActivated });

  it('points at End Turn once every unit has gone, instead of "blue to act"', () => {
    const step = groundNextStep({ ...base, phase: 'Activating', activeSide: 'blue', units: [unit('blue', false, true), unit('red', false, true)] }, 'unit');
    expect(step.primary).toBe('end-turn');
    expect(step.you).toBe('Every unit has gone. End Turn.');
  });

  it('tells a side with nothing it can activate to pass', () => {
    const step = groundNextStep({ ...base, phase: 'Activating', activeSide: 'blue', units: [unit('blue', false, true), unit('red', false, false)] }, 'platoon');
    expect(step.primary).toBe('pass');
    expect(step.side).toBe('blue');
    expect(step.you).toBe('blue has nothing it can activate now: press blue passes.');
  });

  it('highlights Begin Turn, the first-activator choice, an activation and End Activation in their phases', () => {
    expect(groundNextStep({ ...base, turnNumber: 0, phase: 'NotStarted' }, 'unit').primary).toBe('begin-turn');
    expect(groundNextStep({ ...base, phase: 'ChoosingFirstActivator' }, 'unit').primary).toBe('choose-first');
    expect(groundNextStep({ ...base, phase: 'Activating', activeSide: 'blue', units: [unit('blue', true, false)] }, 'unit').primary).toBe('activate');
    expect(groundNextStep({ ...base, phase: 'Activating', activatingName: 'Anvil' }, 'unit').primary).toBe('end-activation');
    expect(groundNextStep({ ...base, phase: 'TurnEnded' }, 'unit').primary).toBe('begin-turn');
  });
});
