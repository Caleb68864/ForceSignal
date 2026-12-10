import { describe, expect, it } from 'vitest';
import type { DirtsideSnapshot, StarGruntSnapshot } from '../../types.ts';
import { debriefFromDirtside, debriefFromStarGrunt, logExportName, logExportText } from './groundDebrief.ts';

const star = (overrides: Partial<StarGruntSnapshot> = {}) =>
  ({
    name: 'Test table',
    turnNumber: 3,
    sides: ['Blue', 'Red'],
    units: [
      { id: 'a', name: 'Alpha', side: 'Blue', figuresAlive: 2, fullStrength: 4 },
      { id: 'b', name: 'Beta', side: 'Red', figuresAlive: 0, fullStrength: 3 },
    ],
    log: ['first', 'second'],
    ...overrides,
  }) as StarGruntSnapshot;
const dirt = (overrides: Partial<DirtsideSnapshot> = {}) =>
  ({
    name: 'Test table',
    turnNumber: 2,
    sides: ['Red', 'Blue'],
    units: [
      { id: 'a', name: 'One', side: 'Red', elements: [{ isDestroyed: true }, { isDestroyed: false }] },
      { id: 'b', name: 'Two', side: 'Blue', elements: [{ isDestroyed: true }] },
    ],
    log: [],
    ...overrides,
  }) as DirtsideSnapshot;

describe('ground debrief', () => {
  it('test_01_stargrunt_units_remaining_count_the_living', () => {
    expect(debriefFromStarGrunt(star()).sides.map((side) => side.unitsRemaining)).toEqual([1, 0]);
  });
  it('test_02_dirtside_units_remaining_count_platoons_with_an_element_left', () => {
    expect(debriefFromDirtside(dirt()).sides.map((side) => side.unitsRemaining)).toEqual([1, 0]);
  });
  it('test_03_sides_keep_the_snapshot_order_and_include_a_stray_side', () => {
    expect(
      debriefFromStarGrunt(
        star({
          units: [{ id: 'x', name: 'X', side: 'Green', figuresAlive: 1, fullStrength: 1 }],
        } as Partial<StarGruntSnapshot>),
      ).sides.map((side) => side.side),
    ).toEqual(['Blue', 'Red', 'Green']);
  });
  it('test_04_log_export_name_is_a_slug', () => {
    const value = debriefFromStarGrunt(star({ name: '  Alpha & BETA! ' }));
    expect(logExportName(value)).toBe('alpha-beta-log.txt');
    expect(logExportName(debriefFromStarGrunt(star({ name: '!!!' })))).toBe('ground-game-log.txt');
  });
  it('test_05_log_export_text_has_the_header_then_every_log_line', () => {
    const value = debriefFromStarGrunt(star({ concluded: { concludedBy: 'Host', concludedAt: '' } }));
    expect(logExportText(value)).toBe('Test table\nStarGrunt II - turn 3\nEnded by Host\n\nfirst\nsecond\n');
  });
});
