import { describe, expect, it } from 'vitest';
import type { MatchSnapshot } from '../types.ts';
import { phaseTabKind, playPhaseKey, playTabLabel, playTabOrder, tabAfterChange, type PhaseTabKind, type PlayTab } from './playTabs.ts';

// This fixture contains only invented identifiers and values; none are rules data.
function snapshot(phase: string, firingParticipantId?: string | null): MatchSnapshot {
  return {
    matchId: 'match-test', joinCode: 'TEST', name: 'Test match', phase, turnNumber: 3,
    rulesProfileKey: 'invented', tableWidth: 1, tableDepth: 1, participants: [], fleets: [], ships: [],
    orderStatuses: [], revealedOrders: [], movementResults: [], firingResults: [], ordnanceMarkers: [],
    matchLog: [], version: 1, pointsLimit: 1, firingParticipantId,
  };
}

describe('play tabs', () => {
  it('test_01_tab_order', () => {
    expect(playTabOrder).toEqual(['phase', 'map', 'ships', 'log']);
  });

  it('test_02_firing_is_the_fire_tab', () => {
    const kind: PhaseTabKind = phaseTabKind('Firing');
    expect(kind).toBe('fire');
  });

  it('test_03_every_other_phase_is_orders', () => {
    for (const phase of ['OrderEntry', 'OrdersLocked', 'Reveal', 'Movement', 'Whatever']) {
      expect(phaseTabKind(phase)).toBe('orders');
    }
  });

  it('test_04_labels', () => {
    const tabs: PlayTab[] = ['phase', 'map', 'ships', 'log'];
    expect(tabs.map((tab) => playTabLabel(tab, 'OrderEntry'))).toEqual(['Orders', 'Play Map', 'Ships', 'Log']);
    expect(playTabLabel('phase', 'Firing')).toBe('Fire');
  });

  it('test_05_key_outside_firing', () => {
    expect(playPhaseKey(snapshot('Movement'), 'player')).toBe('match-test:3:Movement');
  });

  it('test_06_key_in_firing_mine_and_other', () => {
    expect(playPhaseKey(snapshot('Firing', 'player'), 'player')).toBe('match-test:3:Firing:mine');
    expect(playPhaseKey(snapshot('Firing', 'opponent'), 'player')).toBe('match-test:3:Firing:other');
    expect(playPhaseKey(snapshot('Firing', null), 'player')).toBe('match-test:3:Firing:other');
  });

  it('test_07_a_new_key_selects_the_phase_tab', () => {
    expect(tabAfterChange('ships', 'a', 'b')).toBe('phase');
  });

  it('test_08_the_same_key_keeps_the_players_tab', () => {
    expect(tabAfterChange('map', 'a', 'a')).toBe('map');
  });

  it('test_09_first_render_selects_the_phase_tab', () => {
    expect(tabAfterChange('log', null, 'a')).toBe('phase');
  });
});
