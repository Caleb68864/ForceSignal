import { describe, expect, it } from 'vitest';
import { resolveRoute, screenFor, sheetsFor, systemFor, systemLabel, titleFor, type ShellState } from './screen.ts';

const empty: ShellState = { session: null, snapshot: null, groundSystem: null, groundStatus: null };
const session = (phase: string, turnNumber = 1, battleOver = false): ShellState => ({ ...empty, session: { matchId: 'invented' }, snapshot: { phase, turnNumber, battleOver } });
const ground = (phase: string, turnNumber: number, concluded = false): ShellState => ({ ...empty, groundSystem: 'stargrunt', groundStatus: { system: 'stargrunt', handle: { gameId: 'invented', token: 'invented' }, name: 'Game', joinCode: null, turnNumber, phase, concluded, link: 'live' } });

describe('screen helpers', () => {
  it('test_01_no_session_and_no_ground_system_is_home', () => expect(screenFor(empty)).toBe('home'));
  it('test_02_a_session_without_a_snapshot_is_setup_and_titled_loading', () => {
    const state = { ...empty, session: { matchId: 'invented' } };
    expect(screenFor(state)).toBe('setup'); expect(titleFor(state)).toBe('Loading');
  });
  it('test_03_fleet_setup_is_setup_and_every_other_phase_is_play', () => {
    expect(screenFor(session('FleetSetup'))).toBe('setup');
    for (const phase of ['OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Firing']) expect(screenFor(session(phase))).toBe('play');
  });
  it('test_04_battle_over_is_debrief_in_any_phase', () => expect(screenFor(session('OrderEntry', 1, true))).toBe('debrief'));
  it('test_05_a_session_wins_over_a_ground_system', () => expect(systemFor({ ...session('FleetSetup'), groundSystem: 'dirtside' })).toBe('fullthrust'));
  it('test_06_ground_with_no_status_is_setup_titled_new_game', () => {
    const state = { ...empty, groundSystem: 'dirtside' as const };
    expect(screenFor(state)).toBe('setup'); expect(titleFor(state)).toBe('New game');
  });
  it('test_07_ground_screens_follow_phase_and_conclusion', () => {
    expect(screenFor(ground('NotStarted', 0))).toBe('setup'); expect(screenFor(ground('Activating', 1))).toBe('play');
    expect(screenFor(ground('Activating', 1, true))).toBe('debrief'); expect(titleFor(ground('Activating', 1, true))).toBe('Game over');
  });
  it('test_08_titles_name_the_turn_and_the_phase', () => {
    expect(titleFor(session('Firing', 2))).toBe('Turn 2 · Firing'); expect(titleFor(session('OrderEntry', 3))).toBe('Turn 3 · Order Entry');
    expect(titleFor(ground('Activating', 1))).toBe('Turn 1 · Activations');
  });
  it('test_09_system_labels', () => {
    expect(systemLabel('fullthrust')).toBe('Full Thrust'); expect(systemLabel('stargrunt')).toBe('StarGrunt II');
    expect(systemLabel('dirtside')).toBe('Dirtside II'); expect(systemLabel(null)).toBeNull();
  });
  it('test_10_resolve_route_accepts_known_sheets_and_falls_back_for_everything_else', () => {
    expect(resolveRoute('setup', '#/setup/menu')).toEqual(['setup', 'menu']);
    for (const hash of ['#/play/menu', '#/setup/nope', '#/setup/menu/extra', '', '#/']) expect(resolveRoute('setup', hash)).toEqual(['setup']);
    expect(resolveRoute('home', '#/home/new')).toEqual(['home', 'new']); expect(resolveRoute('home', '#/home/menu')).toEqual(['home']);
    expect(sheetsFor('home')).toEqual(['new', 'join', 'help']);
  });
  it('test_21_setup_has_the_numbers_table_and_fleet_sheets', () => {
    expect(sheetsFor('setup')).toEqual(['menu', 'help', 'numbers', 'table', 'fleet']);
  });
  it('test_22_the_ship_sub_route_resolves_on_setup', () => {
    expect(resolveRoute('setup', '#/setup/fleet/ship/abc')).toEqual(['setup', 'fleet', 'ship', 'abc']);
    expect(resolveRoute('setup', '#/setup/fleet/ship/new')).toEqual(['setup', 'fleet', 'ship', 'new']);
  });
  it('test_23_the_ship_sub_route_needs_an_id_and_the_right_parents', () => {
    for (const hash of ['#/setup/fleet/ship', '#/setup/numbers/ship/abc', '#/setup/fleet/other/abc', '#/setup/fleet/ship/abc/extra']) {
      expect(resolveRoute('setup', hash)).toEqual(['setup']);
    }
  });
  it('test_24_other_screens_do_not_gain_the_ship_route', () => {
    expect(resolveRoute('play', '#/play/fleet/ship/abc')).toEqual(['play']);
    expect(resolveRoute('debrief', '#/play/fleet/ship/abc')).toEqual(['debrief']);
  });
  it('test_01_stargrunt_setup_sheets_are_the_readme_list', () => {
    expect(sheetsFor('setup', 'stargrunt')).toEqual(['menu', 'help', 'numbers', 'forces', 'device']);
  });
  it('test_02_dirtside_setup_sheets_are_the_readme_list', () => {
    expect(sheetsFor('setup', 'dirtside')).toEqual(['menu', 'help', 'numbers', 'tables', 'chitpot', 'forces', 'device']);
  });
  it('test_03_null_and_fullthrust_keep_the_old_setup_sheets', () => {
    const oldSheets = ['menu', 'help', 'numbers', 'table', 'fleet'];
    expect(sheetsFor('setup')).toEqual(oldSheets);
    expect(sheetsFor('setup', null)).toEqual(oldSheets);
    expect(sheetsFor('setup', 'fullthrust')).toEqual(oldSheets);
  });
  it('test_04_a_ground_sheet_resolves_under_its_own_system', () => {
    expect(resolveRoute('setup', '#/setup/forces', 'stargrunt')).toEqual(['setup', 'forces']);
    expect(resolveRoute('setup', '#/setup/tables', 'dirtside')).toEqual(['setup', 'tables']);
  });
  it('test_05_a_sheet_of_another_system_falls_back_to_the_root', () => {
    expect(resolveRoute('setup', '#/setup/tables', 'stargrunt')).toEqual(['setup']);
    expect(resolveRoute('setup', '#/setup/fleet', 'dirtside')).toEqual(['setup']);
    expect(resolveRoute('setup', '#/setup/numbers/x')).toEqual(['setup']);
  });
  it('test_06_the_ship_path_is_full_thrust_only', () => {
    const hash = '#/setup/fleet/ship/abc';
    expect(resolveRoute('setup', hash, 'fullthrust')).toEqual(['setup', 'fleet', 'ship', 'abc']);
    expect(resolveRoute('setup', hash, null)).toEqual(['setup', 'fleet', 'ship', 'abc']);
    expect(resolveRoute('setup', hash, 'dirtside')).toEqual(['setup']);
  });
  it('test_07_play_and_debrief_ignore_the_system', () => {
    expect(sheetsFor('play', 'stargrunt')).toEqual(sheetsFor('play'));
    expect(sheetsFor('debrief', 'dirtside')).toEqual(sheetsFor('debrief'));
    expect(resolveRoute('play', '#/play/menu', 'stargrunt')).toEqual(['play', 'menu']);
    expect(resolveRoute('debrief', '#/debrief/help', 'dirtside')).toEqual(['debrief', 'help']);
  });
});
