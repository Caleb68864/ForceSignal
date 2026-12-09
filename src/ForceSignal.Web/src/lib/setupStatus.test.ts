import { describe, expect, it } from 'vitest';
import { gapsIn } from './rulesProfile.ts';
import { setupStatus } from './setupStatus.ts';
import { inventedRules, makeFleet, makeShip, makeSnapshot } from '../test/setupFixtures.ts';
import { blankRulesProfile } from '../types.ts';

const card = (snapshot: ReturnType<typeof makeSnapshot>, id: string, me = 'p1') => {
  const found = setupStatus(snapshot, me).cards.find((entry) => entry.id === id);
  if (!found) throw new Error(`Missing setup card: ${id}`);
  return found;
};

describe('setupStatus', () => {
  it('test_01_four_cards_in_order_with_their_titles', () => {
    const result = setupStatus(makeSnapshot(), 'p1');
    expect(result.cards.map(({ id, title }) => [id, title])).toEqual([
      ['rules', 'Rules numbers'], ['table', 'Table and points'], ['force', 'Your force'], ['players', 'Players'],
    ]);
  });

  it('test_02_rules_todo_for_a_host_with_a_blank_profile', () => {
    expect(card(makeSnapshot({ rules: blankRulesProfile }), 'rules')).toMatchObject({ state: 'todo', summary: 'Not entered yet', warnings: ['The rules numbers are not complete.'] });
  });

  it('test_03_rules_waiting_for_a_guest_names_the_host', () => {
    expect(card(makeSnapshot({ rules: blankRulesProfile }), 'rules', 'p2')).toMatchObject({ state: 'waiting', summary: 'Waiting for Host to enter them' });
  });

  it('test_04_rules_done_for_the_host_and_locked_for_a_guest_once_complete', () => {
    expect(gapsIn(inventedRules)).toEqual([]);
    expect(card(makeSnapshot(), 'rules')).toMatchObject({ state: 'done', summary: 'Invented', warnings: [] });
    expect(card(makeSnapshot(), 'rules', 'p2')).toMatchObject({ state: 'locked', summary: 'Invented' });
  });

  it('test_05_table_summary_with_and_without_a_points_limit_and_locked_for_a_guest', () => {
    expect(card(makeSnapshot({ pointsLimit: 100 }), 'table')).toMatchObject({ state: 'done', summary: '30 by 20, 100 points each' });
    expect(card(makeSnapshot(), 'table')).toMatchObject({ summary: '30 by 20, no points limit' });
    expect(card(makeSnapshot(), 'table', 'p2').state).toBe('locked');
  });

  it('test_06_force_todo_with_no_ships_and_its_warning', () => {
    expect(card(makeSnapshot(), 'force')).toMatchObject({ state: 'todo', summary: 'No ships yet', warnings: ['You have no ships yet.'] });
  });

  it('test_07_force_done_summary_counts_ships_and_points_of_my_ships_only', () => {
    const snapshot = makeSnapshot({ fleets: [makeFleet(), makeFleet({ id: 'f2', ownerParticipantId: 'p2' })], ships: [makeShip(), makeShip({ id: 's2', fleetId: 'f2', pointsValue: 80 })], pointsLimit: 50 });
    expect(card(snapshot, 'force')).toMatchObject({ state: 'done', summary: '1 ship, 10 points of 50', warnings: [] });
  });

  it('test_08_over_the_limit_warning', () => {
    expect(card(makeSnapshot({ fleets: [makeFleet()], ships: [makeShip({ pointsValue: 60 })], pointsLimit: 50 }), 'force').warnings).toContain('Your fleet is 60 points, over the 50-point limit.');
  });

  it('test_09_hull_zero_and_thrust_zero_without_weapons_warn_but_thrust_zero_with_a_weapon_does_not', () => {
    const snapshot = makeSnapshot({ fleets: [makeFleet()], ships: [makeShip({ hullMax: 0 }), makeShip({ id: 's2', name: 'Unarmed', thrustRating: 0, weapons: [] }), makeShip({ id: 's3', name: 'Station', thrustRating: 0 })] });
    expect(card(snapshot, 'force').warnings).toEqual(['Test ship has hull 0.', 'Unarmed has thrust 0 and no weapons.']);
  });

  it('test_10_players_card_todo_waiting_and_done', () => {
    expect(card(makeSnapshot(), 'players').state).toBe('todo');
    expect(card(makeSnapshot({ participants: [makeSnapshot().participants[0].isReady ? makeSnapshot().participants[0] : { ...makeSnapshot().participants[0], isReady: true }, makeSnapshot().participants[1]] }), 'players').state).toBe('waiting');
    expect(card(makeSnapshot({ participants: makeSnapshot().participants.map((participant) => ({ ...participant, isReady: true })) }), 'players').state).toBe('done');
  });

  it('test_11_players_list_flags_and_the_other_players_warnings', () => {
    const snapshot = makeSnapshot({ fleets: [makeFleet({ id: 'f2', ownerParticipantId: 'p2' })], ships: [makeShip({ id: 's2', fleetId: 'f2', pointsValue: 70 })], pointsLimit: 50 });
    const result = setupStatus(snapshot, 'p1');
    expect(result.players).toMatchObject([{ id: 'p1', name: 'Host', role: 'Owner', isMe: true, ready: false, online: true, shipCount: 0, points: 0 }, { id: 'p2', name: 'Guest', isMe: false, shipCount: 1, points: 70 }]);
    expect(card(snapshot, 'players').warnings).toEqual(['Guest is 20 points over the 50-point limit.']);
  });

  it('test_12_warnings_are_deduplicated_and_never_change_a_state_to_blocked', () => {
    const snapshot = makeSnapshot({ rules: blankRulesProfile, pointsLimit: 5, fleets: [makeFleet()], ships: [makeShip({ hullMax: 0, pointsValue: 10 })] });
    const result = setupStatus(snapshot, 'unknown');
    expect(Object.keys(result)).toEqual(['cards', 'players', 'warnings', 'isHost', 'ready']);
    expect(result.cards).toHaveLength(4);
    expect(result.cards.every(({ state }) => ['todo', 'done', 'locked', 'waiting'].includes(state))).toBe(true);
    expect(result.warnings).toEqual([...new Set(result.cards.flatMap(({ warnings }) => warnings))]);
    expect(result.cards[2].state).toBe('todo');
  });
});
