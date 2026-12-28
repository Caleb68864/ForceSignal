// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GroundSetupBoard, type BoardCard } from './GroundSetupBoard.tsx';

const cards: BoardCard[] = [
  { id: 'numbers', title: 'Numbers', state: 'Ready', tone: 'ready', onOpen: vi.fn() },
  { id: 'force', title: 'Force', state: 'Needs entries', tone: 'attention', onOpen: vi.fn() },
];

describe('GroundSetupBoard', () => {
  afterEach(cleanup);
  it('test_01_it_renders_each_card_with_its_state_and_an_open_button', () => {
    render(<GroundSetupBoard title="Setup" cards={cards} sheet={null} />);
    expect(screen.getByLabelText('Numbers').textContent).toContain('Ready');
    expect(screen.getByLabelText('Force').textContent).toContain('Needs entries');
    expect(screen.getByLabelText('Edit Numbers')).toBeTruthy();
  });

  it('test_02_the_open_button_calls_onOpen_with_a_name_that_includes_the_title', () => {
    const onOpen = vi.fn();
    render(
      <GroundSetupBoard
        title="Setup"
        cards={[{ id: 'numbers', title: 'Numbers', state: 'Ready', onOpen }]}
        sheet={null}
      />,
    );
    fireEvent.click(screen.getByLabelText('Edit Numbers'));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('test_focus_stays_in_a_sheet_input_when_the_sheet_rerenders', () => {
    const sheet = () => ({ title: 'Numbers', onClose: vi.fn(), children: <input aria-label="Invented value" /> });
    const { rerender } = render(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet()} />);
    const input = screen.getByLabelText('Invented value');
    input.focus();
    rerender(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet()} />);
    expect(document.activeElement).toBe(input);
  });

  it('test_03_a_card_without_onOpen_has_no_button', () => {
    render(
      <GroundSetupBoard title="Setup" cards={[{ id: 'numbers', title: 'Numbers', state: 'Ready' }]} sheet={null} />,
    );
    expect(screen.queryByLabelText('Edit Numbers')).toBeNull();
  });

  it('test_04_an_attention_card_carries_a_marker_besides_colour', () => {
    render(
      <GroundSetupBoard
        title="Setup"
        cards={[{ id: 'force', title: 'Force', state: 'Needs entries', tone: 'attention' }]}
        sheet={null}
      />,
    );
    expect(screen.getByLabelText('Force').querySelector('[aria-hidden="true"]')?.textContent).toContain('!');
  });

  it('test_05_with_a_sheet_the_cards_are_not_rendered', () => {
    render(
      <GroundSetupBoard
        title="Setup"
        cards={cards}
        sheet={{ title: 'Edit numbers', onClose: vi.fn(), children: <p>Editor</p> }}
      />,
    );
    expect(screen.getByRole('dialog', { name: 'Edit numbers' })).toBeTruthy();
    expect(screen.queryByLabelText('Numbers')).toBeNull();
  });

  it('test_06_back_to_the_board_and_escape_close_the_sheet', () => {
    const onClose = vi.fn();
    render(<GroundSetupBoard title="Setup" cards={[]} sheet={{ title: 'Editor', onClose, children: <p>Editor</p> }} />);
    expect(document.activeElement).toBe(screen.getByLabelText('Back to the board'));
    fireEvent.click(screen.getByLabelText('Back to the board'));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it('test_07_children_render_under_the_cards', () => {
    render(
      <GroundSetupBoard title="Setup" cards={cards} sheet={null}>
        <button>Begin</button>
      </GroundSetupBoard>,
    );
    expect(screen.getByText('Begin')).toBeTruthy();
    expect(
      screen.getByLabelText('Force').compareDocumentPosition(screen.getByText('Begin')) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  describe('with an overlay over the sheet', () => {
    const sheet = (covered: boolean, onClose = vi.fn()) => ({
      title: 'Numbers',
      onClose,
      covered,
      children: <input aria-label="Band" defaultValue="" />,
    });

    it('test_covered_01_escape_does_not_close_a_covered_sheet_but_does_when_uncovered', () => {
      const onClose = vi.fn();
      const { rerender } = render(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(true, onClose)} />);
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(onClose).not.toHaveBeenCalled();
      rerender(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(false, onClose)} />);
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(onClose).toHaveBeenCalledOnce();
    });

    it('test_covered_02_a_covered_sheet_is_hidden_and_inert_but_keeps_what_was_typed', () => {
      const { rerender } = render(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(false)} />);
      fireEvent.change(screen.getByLabelText('Band'), { target: { value: '17' } });
      rerender(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(true)} />);
      expect(screen.queryByRole('dialog', { name: 'Numbers' })).toBeNull();
      const hidden = document.querySelector('[aria-label="Numbers"][role="dialog"]') as HTMLElement;
      expect(hidden.getAttribute('aria-hidden')).toBe('true');
      expect(hidden.hasAttribute('inert')).toBe(true);
      expect((screen.getByLabelText('Band', { selector: 'input' }) as HTMLInputElement).value).toBe('17');
      rerender(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(false)} />);
      expect(screen.getByRole('dialog', { name: 'Numbers' }).hasAttribute('inert')).toBe(false);
      expect((screen.getByLabelText('Band') as HTMLInputElement).value).toBe('17');
    });

    it('test_covered_03_focus_goes_to_back_when_the_overlay_leaves_it_on_the_page', () => {
      const { rerender } = render(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(true)} />);
      (document.activeElement as HTMLElement | null)?.blur();
      rerender(<GroundSetupBoard title="Setup" cards={cards} sheet={sheet(false)} />);
      expect(document.activeElement).toBe(screen.getByLabelText('Back to the board'));
    });

    it('test_covered_04_focus_stays_where_the_overlay_put_it_when_that_is_a_real_control', () => {
      const { rerender } = render(
        <>
          <button type="button">Opener</button>
          <GroundSetupBoard title="Setup" cards={cards} sheet={sheet(true)} />
        </>,
      );
      screen.getByText('Opener').focus();
      rerender(
        <>
          <button type="button">Opener</button>
          <GroundSetupBoard title="Setup" cards={cards} sheet={sheet(false)} />
        </>,
      );
      expect(document.activeElement).toBe(screen.getByText('Opener'));
    });
  });
});
