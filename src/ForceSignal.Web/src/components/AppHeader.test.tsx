// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppHeader } from './AppHeader.tsx';

afterEach(cleanup);

describe('AppHeader', () => {
  it('test_01_the_title_is_the_pages_only_h1', () => {
    render(<AppHeader title="Battle" />);
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Battle');
  });

  it('test_02_the_back_arrow_shows_with_its_label_and_calls_back', () => {
    const back = vi.fn();
    const view = render(<AppHeader title="Battle" onBack={back} />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(back).toHaveBeenCalledOnce();
    view.rerender(<AppHeader title="Battle" onBack={back} backLabel="Home" />);
    expect(screen.getByRole('button', { name: 'Home' })).toBeTruthy();
  });

  it('test_03_no_back_arrow_without_a_handler', () => {
    render(<AppHeader title="Battle" />);
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
  });

  it('test_04_the_room_chip_names_the_room_and_calls_back', () => {
    const click = vi.fn();
    const view = render(<AppHeader title="Battle" roomCode="ABC" onRoomChip={click} />);
    fireEvent.click(screen.getByRole('button', { name: 'Room ABC: show the code and invite link' }));
    expect(click).toHaveBeenCalledOnce();
    view.rerender(<AppHeader title="Battle" roomCode="XYZ" />);
    expect((screen.getByRole('button', { name: 'Room XYZ: show the code and invite link' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('test_05_the_link_chip_says_live_reconnecting_or_lost', () => {
    const view = render(<AppHeader title="Battle" linkState="live" />);
    expect(screen.getByText('Link live').getAttribute('title')).toBe('Realtime link live');
    view.rerender(<AppHeader title="Battle" linkState="reconnecting" />);
    expect(screen.getByText('Reconnecting').getAttribute('title')).toBe('Realtime link reconnecting');
    view.rerender(<AppHeader title="Battle" linkState="offline" />);
    expect(screen.getByText('Link lost').getAttribute('title')).toBe('Realtime link offline');
  });

  it('test_06_how_to_play_and_menu_appear_only_with_their_handlers', () => {
    const help = vi.fn();
    const menu = vi.fn();
    const view = render(<AppHeader title="Battle" />);
    expect(screen.queryByText('How to play')).toBeNull();
    expect(screen.queryByText('Menu')).toBeNull();
    view.rerender(<AppHeader title="Battle" onHelp={help} onMenu={menu} />);
    expect(screen.getByRole('button', { name: 'How to play' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'How to play' }));
    fireEvent.click(screen.getByRole('button', { name: 'Game menu' }));
    expect(help).toHaveBeenCalledOnce();
    expect(menu).toHaveBeenCalledOnce();
  });

  it('test_07_the_menu_button_reports_expanded', () => {
    const view = render(<AppHeader title="Battle" onMenu={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Game menu' }).getAttribute('aria-expanded')).toBe('false');
    view.rerender(<AppHeader title="Battle" onMenu={vi.fn()} menuOpen />);
    expect(screen.getByRole('button', { name: 'Game menu' }).getAttribute('aria-expanded')).toBe('true');
  });

  it('test_08_public_mode_shows_only_the_title_and_exit', () => {
    const exit = vi.fn();
    render(<AppHeader title="Display" publicMode onExitPublic={exit} onBack={vi.fn()} roomCode="ABC" onHelp={vi.fn()} onMenu={vi.fn()} />);
    fireEvent.click(screen.getByText('Exit Public Display', { selector: 'button' }));
    expect(exit).toHaveBeenCalledOnce();
    const header = within(screen.getByTestId('app-header'));
    expect(header.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(header.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(header.queryByRole('button', { name: /Room/ })).toBeNull();
    expect(header.queryByRole('button', { name: 'How to play' })).toBeNull();
    expect(header.queryByRole('button', { name: 'Game menu' })).toBeNull();
  });

  it('test_09_children_render_in_the_extra_row', () => {
    render(<AppHeader title="Battle"><span>Status</span></AppHeader>);
    expect(screen.getByTestId('app-header').querySelector('.app-header-extra')?.textContent).toBe('Status');
  });

  it('test_10_the_system_label_renders_above_the_title', () => {
    render(<AppHeader title="Battle" system="Full Thrust" />);
    const header = screen.getByTestId('app-header');
    expect(header.querySelector('.app-header-system')?.textContent).toBe('Full Thrust');
    expect(header.querySelector('.app-header-title h1')?.textContent).toBe('Battle');
  });

  it('test_11_the_controls_sit_in_one_nowrap_row_and_the_extra_note_is_outside_it', () => {
    render(<AppHeader title="Battle" onBack={vi.fn()} roomCode="alpha-bravo-charlie-delta-echo" linkState="live" onHelp={vi.fn()} onMenu={vi.fn()}><span>Status</span></AppHeader>);
    const header = screen.getByTestId('app-header');
    const row = header.querySelector('.app-header-row');
    expect(row).toBeTruthy();
    expect(row?.classList.contains('app-header-row')).toBe(true);
    expect(row?.querySelectorAll('button, .link-state')).toHaveLength(5);
    expect(header.querySelector('.app-header-extra')?.parentElement).toBe(header);
    expect(row?.className).toBe('app-header-row');
  });

  it('test_12_the_room_chip_carries_the_full_code_as_its_title', () => {
    const roomCode = 'alpha-bravo-charlie-delta-echo-foxtrot';
    render(<AppHeader title="Battle" roomCode={roomCode} onRoomChip={vi.fn()} />);
    expect(screen.getByRole('button', { name: `Room ${roomCode}: show the code and invite link` }).getAttribute('title')).toBe(roomCode);
  });

  it('test_13_the_help_and_link_controls_keep_their_accessible_names', () => {
    render(<AppHeader title="Battle" linkState="offline" onHelp={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'How to play' })).toBeTruthy();
    expect(screen.getByText('Link lost').getAttribute('title')).toBe('Realtime link offline');
  });
});
