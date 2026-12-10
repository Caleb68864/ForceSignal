// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundDebriefScreen } from './GroundDebriefScreen.tsx';
import { debriefFromStarGrunt } from './groundDebrief.ts';
import type { StarGruntSnapshot } from '../../types.ts';

const snapshot = (concluded?: { concludedAt: string; concludedBy: string } | null) =>
  ({
    name: 'Test table',
    turnNumber: 4,
    sides: ['Blue', 'Red'],
    units: [
      { id: 'a', name: 'Alpha', side: 'Blue', figuresAlive: 2, fullStrength: 3 },
      { id: 'b', name: 'Beta', side: 'Red', figuresAlive: 0, fullStrength: 2 },
    ],
    log: ['event'],
    concluded,
  }) as StarGruntSnapshot;
const mount = (concluded?: { concludedAt: string; concludedBy: string } | null) =>
  render(
    <GroundDebriefScreen debrief={debriefFromStarGrunt(snapshot(concluded))} onExportLog={vi.fn()} onHome={vi.fn()} />,
  );

describe('GroundDebriefScreen', () => {
  afterEach(cleanup);
  it('test_06_it_reports_units_remaining_per_side', () => {
    mount({ concludedAt: '', concludedBy: 'Host' });
    expect(screen.getByText('1 of 1 units remaining')).toBeTruthy();
    expect(screen.getByText('0 of 1 units remaining')).toBeTruthy();
    expect(screen.getByText('Alpha: 2 of 3')).toBeTruthy();
    expect(screen.getByText('Beta: 0 of 2 out')).toBeTruthy();
  });
  it('test_07_it_says_the_rulebook_decides_and_never_names_a_winner', () => {
    mount();
    const text = document.querySelector('.ground-debrief')?.textContent ?? '';
    const required =
      "ForceSignal does not decide who won. Your rulebook's victory conditions do; count what is left on the table against them.";
    expect(text).toContain(required);
    expect(text.replace(required, '')).not.toMatch(/winner|victor|score|\bwins\b|\bwon\b/i);
  });
  it('test_08_export_log_and_back_to_home_call_their_handlers', () => {
    const onExportLog = vi.fn();
    const onHome = vi.fn();
    render(
      <GroundDebriefScreen debrief={debriefFromStarGrunt(snapshot())} onExportLog={onExportLog} onHome={onHome} />,
    );
    fireEvent.click(screen.getByText('Export log', { selector: 'button' }));
    fireEvent.click(screen.getByText('Back to Home', { selector: 'button' }));
    expect(onExportLog).toHaveBeenCalledOnce();
    expect(onHome).toHaveBeenCalledOnce();
  });
  it('test_09_the_log_is_in_a_closed_details', () => {
    mount();
    const details = screen.getByText('Game log').closest('details');
    expect(details?.open).toBe(false);
    expect(within(details as HTMLElement).getByText('event')).toBeTruthy();
  });
  it('test_10_a_game_ended_by_nobody_named_still_renders', () => {
    mount(null);
    expect(screen.getByText('Ended after turn 4.')).toBeTruthy();
  });
});
