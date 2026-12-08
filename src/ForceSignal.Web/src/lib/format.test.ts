import { describe, expect, it } from 'vitest';
import { describeActivity } from './format.ts';

describe('activity sentences added for the workflow redesign', () => {
  it('test_31_fleet_removed', () => {
    expect(describeActivity('FleetRemoved')).toBe('A fleet was removed.');
  });

  it('test_31_fleet_updated', () => {
    expect(describeActivity('FleetUpdated')).toBe('A fleet was renamed or updated.');
  });

  it('test_31_match_started', () => {
    expect(describeActivity('MatchStarted')).toBe('The host started the battle.');
  });

  it('test_31_setup_reopened', () => {
    expect(describeActivity('SetupReopened')).toBe('The host sent the table back to setup.');
  });

  it('test_31_ship_removed', () => {
    expect(describeActivity('ShipRemoved')).toBe('A ship was removed.');
  });
});
