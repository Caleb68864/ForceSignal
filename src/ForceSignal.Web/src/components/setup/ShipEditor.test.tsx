// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultShipForm } from '../../constants.ts';
import { makeFleet, makeShip } from '../../test/setupFixtures.ts';
import type { ShipForm } from '../../types.ts';
import { ShipEditor } from './ShipEditor.tsx';

function open(over: { ship?: ReturnType<typeof makeShip> | null; fleets?: ReturnType<typeof makeFleet>[]; seed?: ShipForm; onSave?: (form: ShipForm, fleetId: string | null) => Promise<string | null>; onClose?: () => void } = {}) {
  const onSave = over.onSave ?? vi.fn(async () => null);
  const onClose = over.onClose ?? vi.fn();
  const view = render(<ShipEditor ship={over.ship ?? null} fleets={over.fleets ?? []} rules={undefined} seed={over.seed ?? defaultShipForm} onSave={onSave} onClose={onClose} />);
  return { ...view, onSave, onClose };
}

describe('ShipEditor', () => {
  afterEach(() => cleanup());
  it('test_01_a_new_ship_opens_on_the_identity_step_titled_add_ship', () => { open(); expect(screen.getByRole('dialog', { name: 'Add ship' })).toBeTruthy(); expect(screen.getByLabelText('Ship editor steps').querySelector('[aria-current="step"]')?.textContent).toBe('Identity and drive'); });
  it('test_02_an_existing_ship_is_seeded_from_the_ship_and_titled_edit_ship', () => { open({ ship: makeShip({ name: 'Test vessel' }) }); expect(screen.getByRole('dialog', { name: 'Edit ship' })).toBeTruthy(); expect(screen.getByDisplayValue('Test vessel')).toBeTruthy(); });
  it('test_03_next_and_back_walk_the_four_steps_and_the_step_bar_marks_the_current_one', () => { open(); for (const name of ['Hull and systems', 'Weapons', 'Start position']) { fireEvent.click(screen.getByText('Next', { selector: 'button' })); expect(screen.getByLabelText('Ship editor steps').querySelector('[aria-current="step"]')?.textContent).toBe(name); } fireEvent.click(screen.getByText('Back', { selector: 'button' })); expect(screen.getByLabelText('Ship editor steps').querySelector('[aria-current="step"]')?.textContent).toBe('Weapons'); });
  it('test_04_a_step_button_jumps_straight_to_its_step_and_the_draft_survives_the_walk', () => { open(); fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Draft name' } }); fireEvent.click(screen.getByText('Start position')); fireEvent.click(screen.getByText('Identity and drive')); expect(screen.getByDisplayValue('Draft name')).toBeTruthy(); });
  it('test_05_save_ship_on_the_last_step_posts_the_form_and_the_fleet_id_and_closes_on_success', async () => { const fleet = makeFleet(); const { onSave, onClose } = open({ fleets: [fleet] }); fireEvent.click(screen.getByText('Start position')); fireEvent.click(screen.getByText('Save ship', { selector: 'button' })); await waitFor(() => expect(onSave).toHaveBeenCalledWith(defaultShipForm, fleet.id)); expect(onClose).toHaveBeenCalled(); });
  it('test_06_a_refusal_shows_an_alert_and_stays_open_and_a_second_save_is_ignored_while_pending', async () => { let resolve!: (value: string | null) => void; const onSave = vi.fn(() => new Promise<string | null>((done) => { resolve = done; })); open({ onSave }); fireEvent.click(screen.getByText('Save ship', { selector: 'button' })); fireEvent.click(screen.getByText('Save ship', { selector: 'button' })); expect(onSave).toHaveBeenCalledTimes(1); resolve('Try again'); expect((await screen.findByRole('alert')).textContent).toContain('Try again'); });
  it('test_07_fleet_inputs_show_only_for_a_new_ship_with_no_fleet_and_a_select_for_two_fleets', () => {
    const { unmount } = open();
    expect(screen.getByLabelText('Fleet name')).toBeTruthy();
    unmount();
    const oneFleet = makeFleet({ id: 'one' });
    const oneFleetView = open({ fleets: [oneFleet] });
    expect(screen.queryByLabelText('Fleet name')).toBeNull();
    expect(screen.queryByLabelText('Fleet')).toBeNull();
    oneFleetView.unmount();
    const twoFleetsView = open({ fleets: [oneFleet, makeFleet({ id: 'two' })] });
    expect(screen.getByLabelText('Fleet')).toBeTruthy();
    expect((screen.getByLabelText('Fleet') as HTMLSelectElement).value).toBe('one');
    expect(screen.queryByLabelText('Fleet name')).toBeNull();
    twoFleetsView.unmount();
    open({ ship: makeShip(), fleets: [] });
    expect(screen.queryByLabelText('Fleet name')).toBeNull();
    expect(screen.queryByLabelText('Fleet')).toBeNull();
  });
  it('test_08_closing_a_dirty_editor_asks_and_a_no_keeps_it_open', () => { const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false); open(); fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Changed' } }); fireEvent.click(screen.getByLabelText('Back to your force')); expect(confirm).toHaveBeenCalledWith('Discard your changes to this ship?'); expect(screen.getByRole('dialog')).toBeTruthy(); confirm.mockRestore(); });
  it('test_09_closing_a_clean_editor_does_not_ask', () => { const confirm = vi.spyOn(window, 'confirm'); const { onClose } = open(); fireEvent.click(screen.getByLabelText('Back to your force')); expect(confirm).not.toHaveBeenCalled(); expect(onClose).toHaveBeenCalled(); confirm.mockRestore(); });
  it('test_10_a_drifted_ship_shows_the_alert_and_asks_before_saving', () => { const ship = makeShip(); const changed = { ...ship, hullDamage: ship.hullDamage + 1 }; const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false); const { rerender, onSave } = open({ ship }); rerender(<ShipEditor ship={changed} fleets={[]} seed={defaultShipForm} onSave={onSave} onClose={() => undefined} />); expect(screen.getByRole('alert').textContent).toContain('changed while this was open'); fireEvent.click(screen.getByText('Start position')); fireEvent.click(screen.getByText('Save ship', { selector: 'button' })); expect(confirm).toHaveBeenCalledWith(`${ship.name} has changed since you opened this. Save anyway and overwrite those changes?`); confirm.mockRestore(); });
  it('test_11_the_editor_adds_no_value_the_seed_did_not_have', async () => { const { onSave } = open(); fireEvent.click(screen.getByText('Save ship', { selector: 'button' })); await waitFor(() => expect(onSave).toHaveBeenCalledWith(defaultShipForm, null)); });
  it('test_12_a_kept_draft_is_restored_with_a_note_and_changes_are_reported_to_the_owner', () => {
    const kept: ShipForm = { ...defaultShipForm, name: 'Half typed' };
    const onDraftChange = vi.fn();
    render(<ShipEditor ship={null} fleets={[]} seed={defaultShipForm} draft={kept} onDraftChange={onDraftChange} onSave={vi.fn(async () => null)} onClose={() => undefined} />);
    expect((screen.getByLabelText('Ship name') as HTMLInputElement).value).toBe('Half typed');
    expect(screen.getByText('Restored your unsaved changes to this ship.')).toBeTruthy();
    expect(onDraftChange).toHaveBeenLastCalledWith(kept);
    fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: defaultShipForm.name } });
    expect(onDraftChange).toHaveBeenLastCalledWith(null);
  });
  it('test_13_discarding_through_the_close_button_clears_the_kept_draft', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    const onDraftChange = vi.fn(); const onClose = vi.fn();
    render(<ShipEditor ship={null} fleets={[]} seed={defaultShipForm} onDraftChange={onDraftChange} onSave={vi.fn(async () => null)} onClose={onClose} />);
    fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Typed' } });
    fireEvent.click(screen.getByLabelText('Back to your force'));
    expect(onDraftChange).toHaveBeenLastCalledWith(null); expect(onClose).toHaveBeenCalled();
  });
});
