// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundTabs } from './GroundTabs.tsx';

const tabs = [
  { id: 'roster', label: 'Roster', panel: <p>Roster panel</p> },
  { id: 'numbers', label: 'Numbers', panel: <p>Numbers panel</p> },
  { id: 'log', label: 'Log', panel: <p>Log panel</p> },
];

describe('GroundTabs', () => {
  afterEach(cleanup);

  it('test_01_only_the_active_panel_is_mounted', () => {
    render(<GroundTabs tabs={tabs} active="numbers" onChange={vi.fn()} label="Game views" />);
    expect(screen.getByText('Numbers panel')).toBeTruthy();
    expect(screen.queryByText('Roster panel')).toBeNull();
    expect(screen.queryByText('Log panel')).toBeNull();
  });
  it('test_02_clicking_a_tab_calls_onChange', () => {
    const onChange = vi.fn();
    render(<GroundTabs tabs={tabs} active="roster" onChange={onChange} label="Game views" />);
    const logTab = screen.getByText('Log');
    expect((logTab as HTMLButtonElement).style.minHeight).toBe('44px');
    fireEvent.click(logTab);
    expect(onChange).toHaveBeenCalledWith('log');
  });
  it('test_03_arrow_keys_move_the_selection', () => {
    const onChange = vi.fn();
    render(<GroundTabs tabs={tabs} active="roster" onChange={onChange} label="Game views" />);
    const roster = screen.getByText('Roster');
    fireEvent.keyDown(roster, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenCalledWith('numbers');
    expect(document.activeElement?.id).toBe('ground-tab-numbers');
  });
  it('test_04_an_unknown_active_id_shows_the_first_tab', () => {
    render(<GroundTabs tabs={tabs} active="missing" onChange={vi.fn()} label="Game views" />);
    expect(screen.getByText('Roster panel')).toBeTruthy();
    expect(screen.getByText('Roster').getAttribute('aria-selected')).toBe('true');
  });
});
