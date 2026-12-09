// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FiringDraft, FiringResult, FiringSolution, MatchSnapshot, Ship } from '../../types.ts';
import { FireScreen } from './FireScreen.tsx';

afterEach(() => { cleanup(); });

// Every fixture number here is invented for this component test; none represents a game rule.
function ship(id: string, name: string, fleetId: string, hasTargetOnMap = true): Ship {
  return { id, fleetId, name, className: 'Cruiser', thrustRating: 4, currentVelocity: 2, currentCourse: 1, positionX: 10, positionY: 10,
    hullMax: 10, hullDamage: 0, armorMax: 0, armorDamage: 0, fireControlMax: 2, fireControlDamage: 0, pointDefenseSystems: 0,
    fighterBays: 0, fighterBayDamage: 0, damageControlParties: 0, driveDamage: 0, weaponDamage: 0, screenRating: 0, screenDamage: 0,
    weapons: [{ id: `${id}-gun`, name: 'Test beam', attackDice: 2, maxRange: 30, arcs: ['Fore'], ammoMax: 0, ammoUsed: 0, reloadTurns: 0, kind: 'Beam' }],
    isDestroyed: false, iconKey: 'cruiser', fighterEnduranceMax: 0, fighterEnduranceUsed: 0, fighterMaxRange: 0, fighterStatus: 'Docked',
    pointsValue: 0, effectiveScreens: 0, workingFireControl: 2, fighterReach: 0, repairableSystems: [], hasTargetOnMap };
}
const redShip = ship('red-1', 'Red One', 'red-fleet');
const blueShip = ship('blue-1', 'Blue One', 'blue-fleet');
const lastShot: FiringResult = { attackerShipId: 'red-1', targetShipId: 'blue-1', weaponId: 'red-1-gun', weaponName: 'Test beam', turnNumber: 1,
  range: 10, rangeBand: 'invented', arc: 'Fore', rawDice: 1, rangePenalty: 0, screenReduction: 0, systemPenalty: 0, damage: 0,
  armorDamageApplied: 0, hullDamageApplied: 0, diceRolls: [4], isHit: false };
function snapshot(overrides: Partial<MatchSnapshot> = {}): MatchSnapshot {
  return { matchId: 'match', joinCode: 'code', name: 'Test', phase: 'Firing', turnNumber: 1, rulesProfileKey: '', tableWidth: 100,
    tableDepth: 100, participants: [{ id: 'red', displayName: 'Red', role: 'Owner', isReady: true }, { id: 'blue', displayName: 'Blue', role: 'Guest', isReady: true }],
    fleets: [{ id: 'red-fleet', ownerParticipantId: 'red' }, { id: 'blue-fleet', ownerParticipantId: 'blue' }], ships: [redShip, blueShip], orderStatuses: [],
    revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [], matchLog: [], version: 1, pointsLimit: 0,
    firingParticipantId: 'red', ...overrides } as MatchSnapshot;
}
const inventedSolution: FiringSolution = { attackerShipId: 'red-1', targetShipId: 'blue-1', canFire: true, targetArc: 'Fore', mapRange: 10,
  rangeDisagreesWithMap: false, workingFireControl: 2, engagedTargetCount: 0, targetScreens: 0, needleTargets: [] };
function renderFire(data = snapshot(), overrides: Partial<React.ComponentProps<typeof FireScreen>> = {}) {
  const props = { snapshot: data, meId: 'red', ownedShipIds: new Set(['red-1']), firingDrafts: {}, busy: false, publicMode: false,
    onFiringDraftChange: vi.fn(), onFire: vi.fn(), onCeaseFire: vi.fn(), onFiringSolution: vi.fn().mockResolvedValue(inventedSolution),
    onFocusShip: vi.fn(), ...overrides };
  return { ...render(<FireScreen {...props} />), props };
}

describe('FireScreen', () => {
  it('test_01_my_shot_lists_my_ships_target_ships_first', () => {
    const redTwo = ship('red-2', 'Red Two', 'red-fleet', false);
    const { container } = renderFire(snapshot({ ships: [redTwo, blueShip, redShip] }));
    const buttons = Array.from(container.querySelectorAll('[aria-label="Firing ship"] button'));
    expect(buttons.map((button) => button.querySelector('small')?.textContent ? `${button.firstChild?.textContent}${button.querySelector('small')?.textContent}` : button.textContent?.trim())).toEqual(['Red One', 'Red Twono target on the map']);
  });
  it('test_02_the_open_ship_is_selected', () => {
    renderFire(snapshot({ firingShipId: 'red-1' }));
    expect(screen.getByText('Red One', { selector: 'button' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByLabelText('Red One firing controls')).toBeTruthy();
  });
  it('test_03_choosing_another_ship_swaps_the_console', () => {
    const { props, rerender } = renderFire(snapshot({ ships: [redShip, ship('red-2', 'Red Two', 'red-fleet')] }));
    fireEvent.click(screen.getByText('Red Two', { selector: 'button' }));
    expect(screen.getByLabelText('Red Two firing controls')).toBeTruthy();
    expect(props.onFocusShip).toHaveBeenCalledWith('red-2');
    rerender(<FireScreen {...props} onFocusShip={vi.fn()} />);
    expect(screen.getByText('Red Two', { selector: 'button' }).getAttribute('aria-pressed')).toBe('true');
  });
  it('test_04_fire_posts_the_selected_ships_draft', async () => {
    const draft: FiringDraft = { targetShipId: 'blue-1', weaponId: 'red-1-gun', range: 10 };
    const { props } = renderFire(snapshot(), { firingDrafts: { 'red-1': draft } });
    await waitFor(() => expect(screen.getByText('target unscreened')).toBeTruthy());
    fireEvent.click(screen.getByText('Fire', { selector: 'button' }));
    expect(props.onFire).toHaveBeenCalledWith(redShip, draft);
  });
  it('test_05_done_firing_and_hold_fire', () => {
    const { props } = renderFire(snapshot({ ships: [redShip, ship('red-2', 'Red Two', 'red-fleet')], firingShipId: 'red-1' }));
    fireEvent.click(screen.getByText('Done Firing', { selector: 'button' }));
    expect(props.onCeaseFire).toHaveBeenCalledWith(redShip);
    fireEvent.click(screen.getByText('Red Two', { selector: 'button' }));
    expect(screen.getByText('Hold Fire', { selector: 'button' })).toBeTruthy();
    fireEvent.click(screen.getByText('Hold Fire', { selector: 'button' }));
    expect(props.onCeaseFire).toHaveBeenCalledWith(expect.objectContaining({ id: 'red-2' }));
  });
  it('test_06_the_result_card_sits_under_the_console', () => {
    const { container } = renderFire(snapshot({ firingResults: [lastShot] }));
    const consoleNode = container.querySelector('.firing-console');
    const resultNode = container.querySelector('[aria-label="Last shot"]');
    expect(consoleNode && resultNode && Boolean(consoleNode.compareDocumentPosition(resultNode) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
  });
  it('test_07_there_is_no_undo_for_a_shot', () => {
    renderFire();
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
    expect(screen.getByText(/A shot cannot be undone/)).toBeTruthy();
  });
  it('test_08_when_it_is_not_my_shot_it_names_the_shooter', () => {
    renderFire(snapshot({ firingParticipantId: 'blue', firingResults: [lastShot] }));
    expect(screen.getByText('Blue is firing.')).toBeTruthy();
    expect(screen.getByLabelText('Last shot')).toBeTruthy();
    expect(screen.queryByText('Fire', { selector: 'button' })).toBeNull();
  });
  it('test_09_finished_says_every_ship_has_fired', () => {
    renderFire(snapshot({ phase: 'Movement' }));
    expect(screen.getByText('Every ship has fired.')).toBeTruthy();
  });
  it('test_10_public_mode_is_read_only', () => {
    renderFire(snapshot(), { publicMode: true });
    expect(screen.getByText('Public display: firing is read-only.')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(document.querySelector('.firing-console')).toBeNull();
  });
  it('test_11_a_fired_ship_is_tagged_and_listed_last', () => {
    const { container } = renderFire(snapshot({ ships: [redShip, ship('red-2', 'Red Two', 'red-fleet')], activatedShipIds: ['red-1'] }));
    const buttons = Array.from(container.querySelectorAll('[aria-label="Firing ship"] button'));
    expect(buttons.at(-1)?.textContent).toContain('fired');
  });
});
