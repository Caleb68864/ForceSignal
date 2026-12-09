// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultShipForm } from '../../constants.ts';
import { blankRulesProfile } from '../../types.ts';
import { makeFleet, makeShip, makeSnapshot } from '../../test/setupFixtures.ts';
import type { SetupActions } from './types.ts';
import { SetupScreen } from './SetupScreen.tsx';

function setup(path: string[] = ['setup'], options: { snapshot?: ReturnType<typeof makeSnapshot>; meId?: string } = {}) {
  const actions: SetupActions = {
    applyRules: vi.fn().mockResolvedValue(null), saveTable: vi.fn().mockResolvedValue(null), savePointsLimit: vi.fn().mockResolvedValue(null), saveShip: vi.fn().mockResolvedValue(null),
    duplicateShip: vi.fn().mockResolvedValue(null), removeShip: vi.fn().mockResolvedValue(null), createFleet: vi.fn().mockResolvedValue(null), renameFleet: vi.fn().mockResolvedValue(null), removeFleet: vi.fn().mockResolvedValue(null), importFleet: vi.fn().mockResolvedValue(null), exportFleet: vi.fn(), saveFleetToLibrary: vi.fn(), bringLibraryFleet: vi.fn().mockResolvedValue(null), removeLibraryFleet: vi.fn(),
  };
  const openPath = vi.fn(); const up = vi.fn(); const closeSheet = vi.fn();
  render(<SetupScreen snapshot={options.snapshot ?? makeSnapshot({ rules: blankRulesProfile })} meId={options.meId ?? 'p1'} path={path} seed={defaultShipForm} library={[]} actions={actions} openPath={openPath} up={up} closeSheet={closeSheet} />);
  return { actions, openPath, up, closeSheet };
}

describe('SetupScreen', () => {
  afterEach(cleanup);
  it('test_01_the_board_shows_four_cards_with_no_sheet_at_the_setup_root', () => {
    setup(); expect(screen.getByTestId('setup-screen')).toBeTruthy(); expect(screen.getByRole('region', { name: 'Setup board' }).querySelectorAll('article')).toHaveLength(4); expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('test_02_a_board_open_button_asks_the_route_for_that_sheet', () => {
    const { openPath } = setup(); fireEvent.click(screen.getByText('Enter numbers', { selector: 'button' })); fireEvent.click(screen.getByText('Edit table and points', { selector: 'button' })); fireEvent.click(screen.getByText('Add ships', { selector: 'button' })); expect(openPath.mock.calls).toEqual([[['numbers']], [['table']], [['fleet']]]);
  });
  it('test_03_the_numbers_route_shows_the_numbers_sheet_over_the_board', async () => {
    setup(['setup', 'numbers']); expect(screen.getByRole('region', { name: 'Setup board' })).toBeTruthy(); expect(await screen.findByRole('dialog', { name: 'Rules numbers' })).toBeTruthy();
  });
  it('test_04_the_table_route_shows_the_table_sheet_with_the_snapshot_values', async () => {
    const snapshot = makeSnapshot({ pointsLimit: 55, ships: [makeShip({ pointsValue: 17 })], fleets: [makeFleet()] });
    setup(['setup', 'table'], { snapshot }); expect(await screen.findByRole('dialog', { name: 'Table and points' })).toBeTruthy(); expect(screen.getByLabelText('Width')).toHaveProperty('value', '30'); expect(screen.getByLabelText('Depth')).toHaveProperty('value', '20'); expect(screen.getByLabelText('Limit')).toHaveProperty('value', '55'); expect(screen.getByText('17')).toBeTruthy(); expect(screen.getByText('of 55')).toBeTruthy();
  });
  it('test_05_the_fleet_route_shows_my_ships_only', async () => {
    const mine = makeFleet(); const theirs = makeFleet({ id: 'f2', ownerParticipantId: 'p2', name: 'Other fleet' });
    const snapshot = makeSnapshot({ fleets: [mine, theirs], ships: [makeShip(), makeShip({ id: 's2', fleetId: 'f2', name: 'Other ship' })] });
    setup(['setup', 'fleet'], { snapshot }); await screen.findByRole('dialog', { name: 'Your force' }); expect(screen.getByText('Test ship')).toBeTruthy(); expect(screen.queryByText('Other ship')).toBeNull();
  });
  it('test_06_the_new_ship_route_shows_the_add_ship_editor', async () => { setup(['setup', 'fleet', 'ship', 'new']); expect(await screen.findByRole('dialog', { name: 'Add ship' })).toBeTruthy(); });
  it('test_13_leaving_the_editor_by_browser_back_keeps_the_draft_for_the_same_ship', async () => {
    const actions = setupActions(); const noop = vi.fn();
    const props = { snapshot: makeSnapshot({ rules: blankRulesProfile }), meId: 'p1', seed: defaultShipForm, library: [], actions, openPath: noop, up: noop, closeSheet: noop };
    const view = render(<SetupScreen {...props} path={['setup', 'fleet', 'ship', 'new']} />);
    await screen.findByRole('dialog', { name: 'Add ship' });
    fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Half typed' } });
    // The browser's back button changes the route without asking the editor anything.
    view.rerender(<SetupScreen {...props} path={['setup', 'fleet']} />);
    await screen.findByRole('dialog', { name: 'Your force' });
    view.rerender(<SetupScreen {...props} path={['setup', 'fleet', 'ship', 'new']} />);
    await screen.findByRole('dialog', { name: 'Add ship' });
    expect((screen.getByLabelText('Ship name') as HTMLInputElement).value).toBe('Half typed');
    expect(screen.getByText('Restored your unsaved changes to this ship.')).toBeTruthy();
  });
  it('test_07_an_existing_ship_route_shows_the_edit_ship_editor_with_its_name', async () => { setup(['setup', 'fleet', 'ship', 's1'], { snapshot: makeSnapshot({ fleets: [makeFleet()], ships: [makeShip({ name: 'Named ship' })] }) }); expect(await screen.findByRole('dialog', { name: 'Edit ship' })).toBeTruthy(); expect(screen.getByLabelText('Ship name')).toHaveProperty('value', 'Named ship'); });
  it('test_08_a_ship_route_for_a_missing_ship_calls_up', async () => { const { up } = setup(['setup', 'fleet', 'ship', 'missing']); await waitFor(() => expect(up).toHaveBeenCalled()); });
  it('test_09_a_ship_route_for_the_other_players_ship_calls_up', async () => { const { up } = setup(['setup', 'fleet', 'ship', 's2'], { snapshot: makeSnapshot({ fleets: [makeFleet({ id: 'f2', ownerParticipantId: 'p2' })], ships: [makeShip({ id: 's2', fleetId: 'f2' })] }) }); await waitFor(() => expect(up).toHaveBeenCalled()); });
  it('test_10_add_ship_and_edit_navigate_with_the_ship_path', async () => {
    const { openPath } = setup(['setup', 'fleet'], { snapshot: makeSnapshot({ fleets: [makeFleet()], ships: [makeShip({ id: 'ship-1' })] }) }); await screen.findByRole('dialog', { name: 'Your force' }); fireEvent.click(screen.getByText('Add ship', { selector: 'button' })); fireEvent.click(screen.getByLabelText('Edit Test ship')); expect(openPath.mock.calls).toEqual([[['fleet', 'ship', 'new']], [['fleet', 'ship', 'ship-1']]]);
  });
  it('test_11_saving_a_new_ship_calls_save_ship_with_null_ship_and_the_form', async () => {
    const { actions } = setup(['setup', 'fleet', 'ship', 'new']); fireEvent.click(await screen.findByText('Save ship', { selector: 'button' })); await waitFor(() => expect(actions.saveShip).toHaveBeenCalledWith(null, defaultShipForm, null));
  });
  it('test_12_menu_and_help_paths_show_the_board_alone', () => {
    const { rerender } = render(<SetupScreen snapshot={makeSnapshot()} meId="p1" path={['setup', 'menu']} seed={defaultShipForm} library={[]} actions={setupActions()} openPath={() => undefined} up={() => undefined} closeSheet={() => undefined} />);
    expect(screen.getByRole('region', { name: 'Setup board' })).toBeTruthy(); expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<SetupScreen snapshot={makeSnapshot()} meId="p1" path={['setup', 'help']} seed={defaultShipForm} library={[]} actions={setupActions()} openPath={() => undefined} up={() => undefined} closeSheet={() => undefined} />); expect(screen.getByRole('region', { name: 'Setup board' })).toBeTruthy(); expect(screen.queryByRole('dialog')).toBeNull();
  });
});

function setupActions(): SetupActions {
  return { applyRules: vi.fn().mockResolvedValue(null), saveTable: vi.fn().mockResolvedValue(null), savePointsLimit: vi.fn().mockResolvedValue(null), saveShip: vi.fn().mockResolvedValue(null), duplicateShip: vi.fn().mockResolvedValue(null), removeShip: vi.fn().mockResolvedValue(null), createFleet: vi.fn().mockResolvedValue(null), renameFleet: vi.fn().mockResolvedValue(null), removeFleet: vi.fn().mockResolvedValue(null), importFleet: vi.fn().mockResolvedValue(null), exportFleet: vi.fn(), saveFleetToLibrary: vi.fn(), bringLibraryFleet: vi.fn().mockResolvedValue(null), removeLibraryFleet: vi.fn() };
}
