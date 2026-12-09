// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defaultShipForm } from '../constants.ts';
import { makeShip } from '../test/setupFixtures.ts';
import type { ShipForm } from '../types.ts';
import { captureShipState, ShipHullFields, ShipIdentityFields, ShipProfileFields, ShipStartFields, ShipWeaponFields, shipFormFromShip } from './ShipCard.tsx';

afterEach(cleanup);
const unchanged = () => undefined;
const fighterForm = { ...defaultShipForm, iconKey: 'fighter-group' as const };

describe('ship field groups', () => {
  it('test_01_the_identity_group_has_name_class_icon_points_thrust_and_the_presets', () => {
    render(<ShipIdentityFields form={defaultShipForm} onChange={unchanged} />);
    for (const label of ['Ship name', 'Class', 'Ship icon', 'Points (NPV)', 'Thrust', 'Presets']) expect(screen.getByText(label)).toBeTruthy();
  });

  it('test_02_the_hull_group_has_hull_armor_screens_firecons_point_defence_bays_and_damage_control', () => {
    render(<ShipHullFields form={defaultShipForm} onChange={unchanged} />);
    for (const label of ['Hull boxes', 'Armor boxes', 'Screens', 'Firecons', 'Point defence', 'Fighter bays', 'Damage control']) expect(screen.getByText(label)).toBeTruthy();
  });

  it('test_03_fighter_group_fields_show_only_for_a_fighter_group_form', () => {
    const { rerender } = render(<ShipHullFields form={fighterForm} onChange={unchanged} />);
    expect(screen.getByText('Fighter status')).toBeTruthy();
    expect(screen.getByText('Endurance used')).toBeTruthy();
    expect(screen.getByText('Endurance max')).toBeTruthy();
    expect(screen.getByText('Max range')).toBeTruthy();
    rerender(<ShipHullFields form={defaultShipForm} onChange={unchanged} />);
    for (const label of ['Fighter status', 'Endurance used', 'Endurance max', 'Max range']) {
      expect(screen.queryByText(label)).toBeNull();
    }
  });

  it('test_04_the_weapon_group_adds_and_removes_a_mount', () => {
    let form = { ...defaultShipForm };
    const viewRef: { current: ReturnType<typeof render> | null } = { current: null };
    const onChange = (next: ShipForm) => {
      form = next;
      viewRef.current?.rerender(<ShipWeaponFields form={form} onChange={onChange} />);
    };
    viewRef.current = render(<ShipWeaponFields form={form} onChange={onChange} />);
    fireEvent.click(screen.getByText('Add', { selector: 'button' }));
    expect(form.weapons).toHaveLength(defaultShipForm.weapons.length + 1);
    viewRef.current.rerender(<ShipWeaponFields form={form} onChange={onChange} />);
    fireEvent.click(screen.getAllByText('Remove', { selector: 'button' })[0]);
    expect(form.weapons).toHaveLength(defaultShipForm.weapons.length);
  });

  it('test_05_the_start_group_has_velocity_course_and_both_positions', () => {
    render(<ShipStartFields form={defaultShipForm} onChange={unchanged} />);
    for (const label of ['Start velocity', 'Course', 'Position X', 'Position Y']) expect(screen.getByText(label)).toBeTruthy();
  });

  it('test_06_a_group_change_calls_on_change_with_the_whole_form_merged', () => {
    const onChange = vi.fn();
    render(<ShipIdentityFields form={defaultShipForm} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText('Ship name'), { target: { value: 'Changed' } });
    expect(onChange).toHaveBeenCalledWith({ ...defaultShipForm, name: 'Changed' });
  });

  it('test_07_the_full_form_still_shows_every_label_the_four_groups_show', () => {
    render(<ShipProfileFields form={fighterForm} onChange={unchanged} />);
    for (const label of ['Ship name', 'Class', 'Ship icon', 'Points (NPV)', 'Thrust', 'Start velocity', 'Course', 'Position X', 'Position Y', 'Hull boxes', 'Armor boxes', 'Screens', 'Firecons', 'Point defence', 'Fighter bays', 'Damage control', 'Fighter status', 'Endurance used', 'Endurance max', 'Max range', 'Weapons', 'Add']) expect(screen.getByText(label)).toBeTruthy();
  });

  it('test_08_shipFormFromShip_maps_the_ship_and_defaults_one_blank_mount_when_it_has_none', () => {
    const ship = makeShip({ weapons: [], currentVelocity: 7 });
    const form = shipFormFromShip(ship);
    expect(form).toMatchObject({
      fleetName: '', faction: '', fleetColor: '#47f1ff', name: ship.name,
      className: ship.className, iconKey: ship.iconKey, thrustRating: ship.thrustRating,
      currentVelocity: ship.currentVelocity, currentCourse: ship.currentCourse,
      positionX: ship.positionX, positionY: ship.positionY, hullMax: ship.hullMax,
      armorMax: ship.armorMax, screenRating: ship.screenRating,
      fireControlMax: ship.fireControlMax, pointDefenseSystems: ship.pointDefenseSystems ?? 0,
      fighterBays: ship.fighterBays ?? 0, damageControlParties: ship.damageControlParties ?? 0,
      fighterEnduranceMax: ship.fighterEnduranceMax,
      fighterEnduranceUsed: ship.fighterEnduranceUsed, fighterMaxRange: ship.fighterMaxRange,
      fighterStatus: ship.fighterStatus, homeCarrierShipId: '', pointsValue: ship.pointsValue,
    });
    expect(form.weapons).toHaveLength(1);
    // This is the existing unfilled mount shape, not a player-entered weapon profile.
    expect(form.weapons[0]).toMatchObject({ name: 'Unnamed Mount', attackDice: 1, maxRange: 1, arcs: ['Fore'], ammoMax: 0, ammoUsed: 0, reloadTurns: 0 });
    expect(captureShipState(ship)).not.toEqual(captureShipState({ ...ship, currentVelocity: 8 }));
  });
});
