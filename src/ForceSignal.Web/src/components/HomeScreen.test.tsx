// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HomeScreen } from './HomeScreen.tsx';
import { describeRecent, type RecentGame } from '../lib/recentGames.ts';

afterEach(cleanup);
const games: RecentGame[] = [
  { system: 'fullthrust', key: 'ABCD', name: 'ABCD', seat: 'Host', phase: 'FleetSetup', turnNumber: 0, updatedAt: 1_000, handle: null },
  { system: 'stargrunt', key: 'game-1', name: 'Test Hills', seat: null, phase: 'NotStarted', turnNumber: 0, updatedAt: 1_000, handle: { gameId: 'game-1', token: 'invented-token' } },
];
function props(overrides: Partial<React.ComponentProps<typeof HomeScreen>> = {}): React.ComponentProps<typeof HomeScreen> {
  return { recents: [], onOpenRecent: vi.fn(), onForgetRecent: vi.fn(), onNewGame: vi.fn(), onJoin: vi.fn(), onExportBackup: vi.fn(), onRestoreBackup: vi.fn(), ...overrides };
}

describe('HomeScreen', () => {
  it('test_01_no_recent_games_says_so', () => {
    render(<HomeScreen {...props()} />);
    expect(screen.getByText('No games on this device yet.')).toBeTruthy();
  });
  it('test_02_each_recent_game_shows_its_title_and_detail', () => {
    const now = 2_000;
    render(<HomeScreen {...props({ recents: games, now })} />);
    for (const game of games) {
      const { title, detail } = describeRecent(game, now);
      expect(screen.getByText(title)).toBeTruthy();
      expect(screen.getByText(detail)).toBeTruthy();
    }
  });
  it('test_03_open_and_forget_call_back_with_that_game', () => {
    const open = vi.fn(); const forget = vi.fn();
    render(<HomeScreen {...props({ recents: [games[0]], onOpenRecent: open, onForgetRecent: forget })} />);
    fireEvent.click(screen.getByText('Open', { selector: 'button' }));
    fireEvent.click(screen.getByText('Forget', { selector: 'button' }));
    expect(open).toHaveBeenCalledWith(games[0]); expect(forget).toHaveBeenCalledWith(games[0]);
  });
  it('test_04_start_and_join_are_two_separate_buttons', () => {
    const start = vi.fn(); const join = vi.fn();
    render(<HomeScreen {...props({ onNewGame: start, onJoin: join })} />);
    fireEvent.click(screen.getByText('Start a new game', { selector: 'button' }));
    fireEvent.click(screen.getByText('Join with a room code', { selector: 'button' }));
    expect(start).toHaveBeenCalledOnce(); expect(join).toHaveBeenCalledOnce();
  });
  it('test_05_the_backup_tools_are_under_more_and_call_back', () => {
    const exportBackup = vi.fn(); const restoreBackup = vi.fn();
    render(<HomeScreen {...props({ onExportBackup: exportBackup, onRestoreBackup: restoreBackup })} />);
    const more = screen.getByText('More', { selector: 'summary' }).parentElement as HTMLElement;
    fireEvent.click(within(more).getByText('Export Last Device Backup', { selector: 'button' }));
    fireEvent.click(within(more).getByText('Restore Match From Backup', { selector: 'button' }));
    expect(exportBackup).toHaveBeenCalledOnce(); expect(restoreBackup).toHaveBeenCalledOnce();
  });
  it('test_06_a_message_renders_as_an_alert_or_a_status_by_tone', () => {
    const { rerender } = render(<HomeScreen {...props({ message: { text: 'Problem', tone: 'error' } })} />);
    expect(screen.getByRole('alert').textContent).toBe('Problem');
    rerender(<HomeScreen {...props({ message: { text: 'Saved', tone: 'success' } })} />);
    expect(screen.getByRole('status').textContent).toBe('Saved');
  });
  it('test_07_busy_disables_open', () => {
    render(<HomeScreen {...props({ recents: [games[0]], busy: true })} />);
    expect((screen.getByText('Open', { selector: 'button' }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('test_08_the_legal_notice_is_on_home', () => {
    render(<HomeScreen {...props()} />);
    expect(screen.getByLabelText('Unofficial companion notice', { selector: 'section' })).toBeTruthy();
  });
});
