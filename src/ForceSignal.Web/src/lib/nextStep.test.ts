/**
 * The next-step banner's words, phase by phase, from both seats at the table.
 */

import { describe, expect, it } from 'vitest';
import { matchCommands, nextStep, shipWarnings } from './nextStep.ts';
import { blankRulesProfile, type MatchSnapshot, type OrderStatus, type Participant, type RulesProfile, type Ship } from '../types.ts';

const playable: RulesProfile = {
  ...blankRulesProfile,
  name: 'Invented',
  dieFaces: 8,
  beamDamage: [{ dieFace: 8, screenLevel: 0, damage: 1 }],
  beamRangeBandWidth: 10,
  thresholdRowCount: 3,
};

function player(id: string, name: string, patch: Partial<Participant> = {}): Participant {
  return { id, displayName: name, role: id === 'blue' ? 'Owner' : 'Player', isReady: false, isConnected: true, ordersComplete: false, ...patch };
}

function ship(id: string, fleetId: string, patch: Partial<Ship> = {}): Ship {
  return { id, fleetId, name: id, isDestroyed: false, ...patch } as Ship;
}

function table(patch: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return {
    matchId: 'm', joinCode: 'CODE', name: 'Test', phase: 'FleetSetup', turnNumber: 1, rulesProfileKey: 'custom',
    tableWidth: 72, tableDepth: 48,
    participants: [player('blue', 'Blue'), player('red', 'Red')],
    fleets: [
      { id: 'fb', ownerParticipantId: 'blue', name: 'Blue fleet', fleetColor: '#3b82f6' },
      { id: 'fr', ownerParticipantId: 'red', name: 'Red fleet', fleetColor: '#ef4444' },
    ],
    ships: [ship('b1', 'fb'), ship('b2', 'fb'), ship('r1', 'fr')],
    orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [],
    version: 1, pointsLimit: 0, rules: playable,
    ...patch,
  };
}

const status = (shipId: string, owner: string, patch: Partial<OrderStatus> = {}): OrderStatus => ({
  shipId, ownerParticipantId: owner, isCommitted: true, isRevealed: false, verificationFailed: false, ...patch,
});

describe('fleet setup', () => {
  it('test_01_a_ready_player_is_offered_not_ready_and_told_how_to_change_the_fleet', () => {
    const snapshot = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red')] });
    expect(matchCommands(snapshot, 'blue').unready).toBe('secondary');
    expect(nextStep(snapshot, 'blue').you).toBe('You are ready. Tap Not ready to change your fleet.');
  });

  it('test_02_the_host_gets_start_battle_as_primary_once_everyone_is_ready', () => {
    const snapshot = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })] });
    const commands = matchCommands(snapshot, 'blue');
    expect(commands).toMatchObject({ start: 'primary', startBlocker: null, unready: 'secondary' });
    expect(nextStep(snapshot, 'blue').you).toBe('Everyone is ready. Press Start battle.');
    expect(nextStep({ ...snapshot, ships: [] }, 'blue').you).toBe('Everyone is ready. Press Start battle.');
  });

  it('test_03_start_is_secondary_with_the_names_of_who_is_not_ready', () => {
    const snapshot = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red')] });
    expect(matchCommands(snapshot, 'blue')).toMatchObject({ start: 'secondary', startBlocker: 'Waiting for Red to press Ready.' });
  });

  it('test_04_start_names_the_first_blocker_no_rules_then_no_ships_then_over_points', () => {
    const ready = [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })];
    expect(matchCommands(table({ participants: ready, rules: blankRulesProfile }), 'blue').startBlocker).toBe('Needs a rules profile first.');
    expect(matchCommands(table({ participants: ready, ships: [ship('b1', 'fb')], rules: playable }), 'blue').startBlocker).toBe('Red has no ships yet.');
    expect(matchCommands(table({ participants: ready, pointsLimit: 100, ships: [ship('b1', 'fb'), ship('r1', 'fr', { pointsValue: 130 })], rules: playable }), 'blue').startBlocker).toBe('Red is 30 points over the 100-point limit.');
  });

  it('test_05_a_guest_is_never_offered_start_and_is_told_who_will_start', () => {
    const snapshot = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })] });
    expect(matchCommands(snapshot, 'red').start).toBeNull();
    expect(nextStep(snapshot, 'red')).toMatchObject({ you: 'You are ready.', waiting: 'Waiting for Blue to start the battle.' });
    expect(nextStep({ ...snapshot, ships: [], rules: blankRulesProfile }, 'red')).toMatchObject({ you: 'You are ready.', waiting: 'Waiting for Blue to start the battle.' });
  });

  it('test_06_the_start_summary_says_what_locks_and_lists_ship_warnings', () => {
    const weak = ship('b1', 'fb', { name: 'Weakling', weapons: [], hullMax: 0, thrustRating: 0 });
    const snapshot = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })], ships: [weak, ship('r1', 'fr')] });
    expect(matchCommands(snapshot, 'blue').startSummary).toBe('Starting the battle locks the rules numbers and the table. Ship profiles lock when the first order is locked. You can still go back to setup until then.\nWarning: Weakling has no weapons.\nWarning: Weakling has hull 0.\nWarning: Weakling has thrust 0.\nWarning: r1 has no weapons.');
  });

  it('test_07_ship_warnings_name_no_weapons_hull_0_and_thrust_0_and_skip_wrecks', () => {
    const snapshot = table({ ships: [ship('b1', 'fb', { name: 'A', weapons: [], hullMax: -1, thrustRating: 0 }), ship('b2', 'fb', { name: 'Wreck', isDestroyed: true, weapons: [], hullMax: 0, thrustRating: 0 })] });
    expect(shipWarnings(snapshot)).toEqual(['A has no weapons.', 'A has hull 0.', 'A has thrust 0.']);
  });

  it('test_41_the_host_with_blank_rules_is_told_to_open_rules_numbers_on_the_board', () => {
    expect(nextStep(table({ rules: blankRulesProfile }), 'blue').you).toBe('Enter the rules numbers first: open Rules numbers on the board and type your rulebook\'s numbers, then save.');
  });

  it('test_42_a_guest_with_blank_rules_still_waits_for_the_host', () => {
    expect(nextStep(table({ rules: blankRulesProfile, ships: [] }), 'red')).toMatchObject({ you: 'Open Your force on the board and add your ships, then press Ready.', waiting: 'Waiting for Blue to set the rules profile.' });
  });

  it('test_43_no_ships_points_at_your_force_and_ready', () => {
    expect(nextStep(table({ ships: [] }), 'blue').you).toBe('Open Your force on the board and add your ships, then press Ready.');
  });

  it('test_44_ships_but_not_ready_says_press_ready', () => {
    expect(nextStep(table(), 'blue').you).toBe('You have 2 ships. When your force is complete, press Ready.');
  });

  it('test_45_start_lock_line_is_set_for_a_primary_and_a_secondary_start_and_null_otherwise', () => {
    const ready = [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })];
    const line = 'Start battle locks the rules numbers and the table. Ship profiles lock when the first order is locked.';
    expect(matchCommands(table({ participants: ready }), 'blue').startLockLine).toBe(line);
    expect(matchCommands(table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red')] }), 'blue').startLockLine).toBe(line);
    expect(matchCommands(table({ participants: ready }), 'red').startLockLine).toBeNull();
    expect(matchCommands(table(), 'blue').startLockLine).toBeNull();
    expect(matchCommands(table({ phase: 'Movement', participants: ready }), 'blue').startLockLine).toBeNull();
  });

  it('test_46_a_ship_with_hull_zero_does_not_change_the_start_command', () => {
    const participants = [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })];
    expect(matchCommands(table({ participants, ships: [ship('b1', 'fb', { hullMax: 0 }), ship('r1', 'fr')] }), 'blue').start).toBe('primary');
  });

  it('sends the host to the rules profile first, and tells the guest who it is waiting on', () => {
    const snapshot = table({ rules: blankRulesProfile, ships: [] });
    expect(nextStep(snapshot, 'blue')).toMatchObject({ yourMove: true, you: expect.stringContaining('Rules numbers on the board') });
    expect(nextStep(snapshot, 'red')).toMatchObject({ you: expect.stringContaining('Your force on the board'), waiting: 'Waiting for Blue to set the rules profile.' });
  });

  it('asks for ships, then for Ready, then names who has not pressed it', () => {
    expect(nextStep(table({ ships: [] }), 'blue').you).toContain('Your force on the board');
    expect(nextStep(table(), 'blue').you).toBe('You have 2 ships. When your force is complete, press Ready.');
    const ready = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red')] });
    expect(nextStep(ready, 'blue')).toEqual({ heading: 'Fleet setup', you: 'You are ready. Tap Not ready to change your fleet.', waiting: 'Waiting for Red to press Ready.', yourMove: false });
  });
});

describe('order entry', () => {
  it('test_04_orders_in_text_points_at_unlock', () => {
    const snapshot = table({ phase: 'OrderEntry', participants: [player('blue', 'Blue', { ordersComplete: true }), player('red', 'Red')] });
    expect(nextStep(snapshot, 'blue').you).toBe('Your orders are in. Tap Unlock and change to edit them until the phase turns.');
  });
  it('counts only this player\'s ships, and how many are locked', () => {
    const snapshot = table({ phase: 'OrderEntry', orderStatuses: [status('b1', 'blue'), status('r1', 'red')] });
    expect(nextStep(snapshot, 'blue').you).toContain('Plot your 2 ships (1 locked)');
    expect(nextStep(snapshot, 'red').you).toContain('Plot your 1 ship (1 locked)');
  });

  it('leaves out a destroyed ship', () => {
    const snapshot = table({ phase: 'OrderEntry', ships: [ship('b1', 'fb'), ship('b2', 'fb', { isDestroyed: true }), ship('r1', 'fr')] });
    expect(nextStep(snapshot, 'blue').you).toContain('Plot your 1 ship');
  });

  it('says whose plotting the table is waiting on once yours is in', () => {
    const snapshot = table({ phase: 'OrderEntry', participants: [player('blue', 'Blue', { ordersComplete: true }), player('red', 'Red')] });
    expect(nextStep(snapshot, 'blue')).toMatchObject({ you: 'Your orders are in. Tap Unlock and change to edit them until the phase turns.', waiting: 'Waiting for Red to finish plotting.', yourMove: false });
  });
});

describe('reveal', () => {
  it('test_05_reveal_text_says_it_is_automatic', () => {
    const snapshot = table({ phase: 'OrdersLocked', orderStatuses: [status('b1', 'blue', { isRevealed: true }), status('r1', 'red')] });
    expect(nextStep(snapshot, 'red')).toMatchObject({ you: 'Everyone has locked. Your orders reveal on their own; if that does not happen, press Reveal Fleet Orders.', yourMove: true });
  });
  it('asks the player with sealed orders to reveal, and the other to wait for them', () => {
    const snapshot = table({ phase: 'OrdersLocked', orderStatuses: [status('b1', 'blue', { isRevealed: true }), status('r1', 'red')] });
    expect(nextStep(snapshot, 'red')).toMatchObject({ you: 'Everyone has locked. Your orders reveal on their own; if that does not happen, press Reveal Fleet Orders.', yourMove: true });
    expect(nextStep(snapshot, 'blue')).toMatchObject({ waiting: 'Waiting for Red to reveal.', yourMove: false });
  });
});

describe('movement', () => {
  it('puts Advance Turn in the host\'s hands and tells the guest so', () => {
    const snapshot = table({ phase: 'Movement' });
    expect(nextStep(snapshot, 'blue')).toMatchObject({ you: expect.stringContaining('Press Advance Turn'), yourMove: true });
    expect(nextStep(snapshot, 'red')).toMatchObject({ waiting: 'Movement is resolving. If it does not move on, Blue can press Advance Turn.', yourMove: false });
  });
});

describe('firing', () => {
  it('tells the player with the initiative to fire, and the other who is firing', () => {
    const snapshot = table({ phase: 'Firing', firingParticipantId: 'red' });
    expect(nextStep(snapshot, 'red')).toMatchObject({ you: expect.stringContaining('Your turn to fire'), yourMove: true });
    expect(nextStep(snapshot, 'blue')).toMatchObject({ waiting: 'Waiting for Red to fire a ship.', yourMove: false });
  });

  it('names the ship whose volley is still open', () => {
    const snapshot = table({ phase: 'Firing', firingParticipantId: 'blue', firingShipId: 'b2' });
    expect(nextStep(snapshot, 'blue').you).toBe('b2 is firing. Fire its other weapons, then press Done Firing to hand over.');
  });

  it('test_08_either_seat_may_advance_once_every_ship_has_fired', () => {
    const snapshot = table({ phase: 'Firing', firingParticipantId: null, turnNumber: 3 });
    expect(nextStep(snapshot, 'blue').you).toBe('Every ship has fired. Press Advance Turn to start turn 4.');
    expect(nextStep(snapshot, 'red').you).toBe('Every ship has fired. Press Advance Turn to start turn 4.');
    expect(matchCommands(snapshot, 'blue').advance).toBe('primary');
    expect(matchCommands(snapshot, 'red').advance).toBe('primary');
  });
});

describe('every phase', () => {
  it('always tells each seat something to do or someone to wait for', () => {
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing']) {
      for (const seat of ['blue', 'red']) {
        const step = nextStep(table({ phase, firingParticipantId: 'red' }), seat);
        expect(step.you || step.waiting, `${phase} as ${seat}`).toBeTruthy();
        expect(step.yourMove || step.waiting !== null || step.you.length > 0).toBe(true);
      }
    }
  });

  it('test_12_every_seat_still_has_something_to_do_or_someone_to_wait_for', () => {
    const allReady = table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red', { isReady: true })] });
    expect(nextStep(allReady, 'blue').you).toContain('Start battle');
    expect(nextStep(allReady, 'red').waiting).toBe('Waiting for Blue to start the battle.');
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing']) {
      for (const seat of ['blue', 'red']) {
        const step = nextStep(table({ phase, firingParticipantId: 'red' }), seat);
        expect(step.you || step.waiting, `${phase} as ${seat}`).toBeTruthy();
      }
    }
  });
});

describe('the match commands on offer', () => {
  const primaries = (commands: ReturnType<typeof matchCommands>) => (['ready', 'unready', 'start', 'lock', 'reveal', 'advance'] as const).filter((key) => commands[key] === 'primary');

  it('test_11_at_most_one_command_is_primary_in_every_phase_for_both_seats', () => {
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing']) {
      for (const seat of ['blue', 'red']) {
        const commands = matchCommands(table({ phase, firingParticipantId: null }), seat);
        expect(primaries(commands).length, `${phase} as ${seat}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it('offers only what the phase allows, with at most one thing to press', () => {
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing']) {
      for (const seat of ['blue', 'red']) {
        const commands = matchCommands(table({ phase, firingParticipantId: null, orderStatuses: [status('b1', 'blue'), status('r1', 'red')] }), seat);
        expect(primaries(commands).length, `${phase} as ${seat}`).toBeLessThanOrEqual(1);
      }
    }

    expect(matchCommands(table(), 'blue')).toMatchObject({ ready: 'primary', lock: null, reveal: null, advance: null });
    expect(matchCommands(table({ phase: 'OrderEntry' }), 'blue')).toMatchObject({ ready: null, lock: 'primary', reveal: null, advance: null });
  });

  it('never offers Advance Turn to a guest', () => {
    for (const phase of ['FleetSetup', 'OrderEntry', 'OrdersLocked', 'Movement']) {
      expect(matchCommands(table({ phase, firingParticipantId: null }), 'red').advance, phase).toBeNull();
    }
  });

  it('test_09_a_guest_still_cannot_end_firing_early_or_advance_movement', () => {
    expect(matchCommands(table({ phase: 'Firing', firingParticipantId: 'blue' }), 'red').advance).toBeNull();
    expect(matchCommands(table({ phase: 'Movement' }), 'red').advance).toBeNull();
  });

  it('test_10_reopen_setup_is_offered_to_the_host_only_before_any_order_is_locked_on_turn_one', () => {
    const setup = table({ phase: 'OrderEntry', turnNumber: 1 });
    expect(matchCommands(setup, 'blue').reopenSetup).toBe(true);
    expect(matchCommands(setup, 'red').reopenSetup).toBe(false);
    expect(matchCommands({ ...setup, orderStatuses: [status('b1', 'blue')] }, 'blue').reopenSetup).toBe(false);
    const redCommitted = { ...setup, orderStatuses: [status('r1', 'red')] };
    expect(matchCommands(redCommitted, 'blue').reopenSetup).toBe(false);
    expect(matchCommands(redCommitted, 'red').reopenSetup).toBe(false);
    expect(matchCommands({ ...setup, turnNumber: 2 }, 'blue').reopenSetup).toBe(false);
    expect(matchCommands({ ...setup, battleOver: { reason: 'OneSideLeft', message: 'Red has no ships left. The battle is over.' } }, 'blue').reopenSetup).toBe(false);
  });

  it('says why Ready cannot be pressed yet', () => {
    expect(matchCommands(table({ rules: blankRulesProfile }), 'blue')).toMatchObject({ ready: 'secondary', readyBlocker: 'Needs a rules profile first.' });
    expect(matchCommands(table({ ships: [ship('r1', 'fr')] }), 'blue')).toMatchObject({ ready: 'secondary', readyBlocker: 'Add at least one ship first.' });
    expect(matchCommands(table({ participants: [player('blue', 'Blue', { isReady: true }), player('red', 'Red')] }), 'blue').ready).toBe('done');
  });

  it('makes moving the ships the host\'s one thing to press once orders are revealed', () => {
    expect(matchCommands(table({ phase: 'Movement' }), 'blue').advance).toBe('primary');
  });

  it('warns the host before ending firing with ships still to fire, naming them', () => {
    const armed = { weapons: [{ id: 'w', isDestroyed: false }] } as Partial<Ship>;
    const snapshot = table({
      phase: 'Firing',
      firingParticipantId: 'red',
      activatedShipIds: ['b1'],
      ships: [ship('b1', 'fb', armed), ship('b2', 'fb', armed), ship('r1', 'fr', armed), ship('r2', 'fr', { ...armed, isDestroyed: true })],
    });
    const commands = matchCommands(snapshot, 'blue');
    expect(commands.advance).toBe('secondary');
    expect(commands.advanceWarning).toContain('Not yet fired: b2 (Blue), r1 (Red).');
    expect(matchCommands({ ...snapshot, firingParticipantId: null }, 'blue')).toMatchObject({ advance: 'primary', advanceWarning: null });
  });
});

describe('a battle that is over (playtest M1)', () => {
  // With one side wiped out the loser was told to plot 0 ships and the winner to plot turn five.
  const over = { reason: 'OneSideLeft', message: 'Red has no ships left. The battle is over.' };

  it('says so on both screens, and offers nothing to press but keeping the record', () => {
    const snapshot = table({ phase: 'OrderEntry', battleOver: over, ships: [ship('b1', 'fb'), ship('r1', 'fr', { isDestroyed: true })] });

    for (const seat of ['blue', 'red']) {
      const step = nextStep(snapshot, seat);
      expect(step.heading).toBe('Battle over');
      expect(step.you).toContain('Red has no ships left.');
      expect(step.you).toContain('Export the log or save a snapshot');
      expect(step.yourMove).toBe(false);
      const commands = matchCommands(snapshot, seat);
      expect([commands.lock, commands.reveal, commands.advance, commands.ready]).toEqual([null, null, null, null]);
      expect(commands.endBattle).toBe(false);
    }
  });

  it('offers the host, and only the host, an End Battle once play has begun', () => {
    expect(matchCommands(table({ phase: 'OrderEntry' }), 'blue').endBattle).toBe(true);
    expect(matchCommands(table({ phase: 'OrderEntry' }), 'red').endBattle).toBe(false);
    expect(matchCommands(table({ phase: 'FleetSetup' }), 'blue').endBattle).toBe(false);
  });
});

describe('a fleet over the points limit (playtest m14)', () => {
  it('is said beside Ready, before it is pressed', () => {
    const over = table({ pointsLimit: 100, ships: [ship('b1', 'fb', { pointsValue: 80 }), ship('b2', 'fb', { pointsValue: 40 }), ship('r1', 'fr')] });

    const commands = matchCommands(over, 'blue');

    expect(commands.ready).toBe('secondary');
    expect(commands.readyBlocker).toBe('Your fleet is 120 points, over the 100-point limit.');
  });
});

describe('ships with nothing to shoot at (design suggestion 3)', () => {
  const firing = (patch: Partial<MatchSnapshot> = {}) => table({
    phase: 'Firing',
    firingParticipantId: 'blue',
    ships: [ship('b1', 'fb', { name: 'Valiant', hasTargetOnMap: true }), ship('b2', 'fb', { name: 'Vigilant', hasTargetOnMap: false }), ship('r1', 'fr', { hasTargetOnMap: true })],
    ...patch,
  });

  it('names the ships that have a shot, and the ones that have none on the map', () => {
    const step = nextStep(firing(), 'blue');
    expect(step.you).toContain('pick Valiant, choose a target and weapon on the Fire tab and press Fire');
    expect(step.you).toContain('Vigilant has nothing in arc and range on the map.');
  });

  it('says to hold fire when no ship still to fire has anything to shoot at', () => {
    const step = nextStep(firing({ activatedShipIds: ['b1'] }), 'blue');
    expect(step.you).toContain('None of your ships still to fire has a target in arc and range on the map (Vigilant)');
  });

  it('does not count a ship with nothing to shoot at as fire lost when the host ends the phase', () => {
    const commands = matchCommands(firing({ activatedShipIds: ['b1', 'r1'] }), 'blue');
    expect(commands.advanceWarning).not.toContain('Vigilant');
  });
});
