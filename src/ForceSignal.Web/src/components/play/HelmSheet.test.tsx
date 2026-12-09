// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HelmSheet } from './HelmSheet.tsx';
import { clampDraftForShip, createDraftOrder } from '../../lib/movement.ts';
import type { DraftOrder, Ship } from '../../types.ts';

// These invented fixture values exercise the component without encoding a rules profile.
function ship(): Ship {
  return { id: 'ship', fleetId: 'fleet', name: 'Valiant', className: 'Cruiser', thrustRating: 4, currentVelocity: 2, currentCourse: 1, positionX: 0, positionY: 0, hullMax: 1, hullDamage: 0, armorMax: 0, armorDamage: 0, fireControlMax: 1, fireControlDamage: 0, pointDefenseSystems: 0, fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, screenDamage: 0, weapons: [], isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked', pointsValue: 0, effectiveScreens: 0, workingFireControl: 1, fighterReach: 0, repairableSystems: [] };
}
const status = { shipId: 'ship', ownerParticipantId: 'player', isCommitted: true, isRevealed: false, verificationFailed: false };
function setup(overrides: Partial<React.ComponentProps<typeof HelmSheet>> = {}) {
  const callbacks = { onDraftChange: vi.fn<(patch: Partial<DraftOrder>) => void>(), onCopyToFleet: vi.fn(), onMaxAccel: vi.fn(), onMaxDecel: vi.fn(), onLock: vi.fn(), onReveal: vi.fn(), onClose: vi.fn() };
  render(<HelmSheet ship={ship()} draft={createDraftOrder()} status={undefined} phase="OrderEntry" canEdit={true} busy={false} {...callbacks} {...overrides} />);
  return callbacks;
}
afterEach(() => { cleanup(); window.history.replaceState(null, '', '/'); });

describe('HelmSheet', () => {
  it('test_01_it_is_a_dialog_named_for_the_ship', () => { setup(); expect(screen.getByRole('dialog', { name: 'Valiant helm' })).toBeTruthy(); });
  it('test_02_speed_change_clamps_through_onDraftChange', () => {
    const { onDraftChange } = setup(); const input = screen.getByLabelText('Speed change');
    fireEvent.change(input, { target: { value: '2' } }); expect(onDraftChange).toHaveBeenLastCalledWith(expect.objectContaining({ velocityDelta: 2 }));
    const draft = createDraftOrder(); draft.velocityDelta = 99;
    fireEvent.change(input, { target: { value: '99' } });
    const expected = clampDraftForShip(4, { ...draft, velocityDelta: 99 }, 2);
    expect(onDraftChange).toHaveBeenLastCalledWith(expect.objectContaining({ velocityDelta: expected.velocityDelta }));
  });
  it('test_03_turn_buttons_append_a_step', () => {
    const { onDraftChange } = setup(); fireEvent.click(screen.getByText('Port +1'));
    expect(onDraftChange).toHaveBeenCalledWith(expect.objectContaining({ turnManeuvers: [{ direction: 'Port', steps: 1 }] }));
    fireEvent.click(screen.getByText('Clear Turns')); expect(onDraftChange).toHaveBeenLastCalledWith(expect.objectContaining({ turnManeuvers: [] }));
  });
  it('test_04_quick_actions_use_their_callbacks', () => {
    const callbacks = setup(); for (const label of ['Drift', 'Max Accel', 'Max Decel', 'Copy Fleet']) fireEvent.click(screen.getByText(label));
    expect(callbacks.onDraftChange).toHaveBeenCalled(); expect(callbacks.onMaxAccel).toHaveBeenCalled(); expect(callbacks.onMaxDecel).toHaveBeenCalled(); expect(callbacks.onCopyToFleet).toHaveBeenCalled();
  });
  it('test_05_lock_is_offered_in_order_entry_only', () => {
    const callbacks = setup(); fireEvent.click(screen.getByText('Lock')); expect(callbacks.onLock).toHaveBeenCalled();
    cleanup(); setup({ phase: 'Reveal' }); expect(screen.queryByText('Lock')).toBeNull();
  });
  it('test_06_reveal_is_the_fallback', () => {
    const callbacks = setup({ phase: 'OrdersLocked', status }); fireEvent.click(screen.getByText('Reveal')); expect(callbacks.onReveal).toHaveBeenCalled();
    cleanup(); setup({ phase: 'OrdersLocked', status: { ...status, isRevealed: true } }); expect(screen.queryByText('Reveal')).toBeNull();
  });
  it('test_07_cannot_edit_disables_the_form', () => {
    setup({ canEdit: false }); for (const label of ['Speed change', 'Turn', 'Direction']) expect((screen.getByLabelText(label) as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByText('Port +1') as HTMLButtonElement).disabled).toBe(true); expect((screen.getByText('Starboard +1') as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_08_close_button_and_escape', () => {
    const first = setup(); fireEvent.click(screen.getByLabelText('Close helm')); expect(first.onClose).toHaveBeenCalledTimes(1);
    cleanup(); const second = setup(); fireEvent.keyDown(document, { key: 'Escape' }); expect(second.onClose).toHaveBeenCalledTimes(1);
  });
  it('test_09_the_browser_back_button_closes_it', async () => {
    const callbacks = setup(); window.history.back(); await waitFor(() => expect(callbacks.onClose).toHaveBeenCalledTimes(1));
  });
});
