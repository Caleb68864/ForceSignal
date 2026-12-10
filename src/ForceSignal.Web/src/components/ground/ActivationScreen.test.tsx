// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ActionForm, ActivationScreen } from './ActivationScreen.tsx';

describe('ActivationScreen and ActionForm', () => {
  afterEach(cleanup);

  it('test_05_it_names_the_unit_and_shows_the_summary', () => {
    render(
      <ActivationScreen name="Blue squad" summary={<p>Ready state</p>} choices={[]} chosen="" onChoose={vi.fn()}>
        Form
      </ActivationScreen>,
    );
    expect(screen.getByRole('heading', { name: 'Blue squad is activated' })).toBeTruthy();
    expect(screen.getByText('Ready state')).toBeTruthy();
  });
  it('test_06_the_chosen_action_is_pressed_and_only_its_form_is_mounted', () => {
    const Wrapper = ({ chosen }: { chosen: string }) => (
      <ActivationScreen
        name="Unit"
        summary="Summary"
        choices={[
          { id: 'fire', label: 'Fire' },
          { id: 'move', label: 'Move' },
        ]}
        chosen={chosen}
        onChoose={vi.fn()}
      >
        {chosen === 'fire' ? <p>Fire form</p> : <p>Move form</p>}
      </ActivationScreen>
    );
    render(<Wrapper chosen="fire" />);
    expect(screen.getByText('Fire').getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Fire form')).toBeTruthy();
    expect(screen.queryByText('Move form')).toBeNull();
  });
  it('test_07_choosing_calls_onChoose_and_a_disabled_choice_shows_its_hint', () => {
    const onChoose = vi.fn();
    render(
      <ActivationScreen
        name="Unit"
        summary="Summary"
        choices={[
          { id: 'fire', label: 'Fire' },
          { id: 'move', label: 'Move', disabled: true, hint: 'No movement left' },
        ]}
        chosen="fire"
        onChoose={onChoose}
      >
        Form
      </ActivationScreen>,
    );
    fireEvent.click(screen.getByText('Fire'));
    expect(onChoose).toHaveBeenCalledWith('fire');
    expect(screen.getByText('Move').hasAttribute('disabled')).toBe(true);
    expect(screen.getByText('No movement left').tagName).toBe('SMALL');
  });
  it('test_08_the_refusal_follows_the_submit_button_in_the_same_container', () => {
    const { container } = render(
      <ActionForm submitLabel="Submit" onSubmit={vi.fn()} refusal="Server refused">
        Fields
      </ActionForm>,
    );
    const submit = container.querySelector('.ground-action-submit');
    expect(submit?.nextElementSibling?.getAttribute('role')).toBe('alert');
    expect(submit?.nextElementSibling?.parentElement?.className).toBe('ground-action-form');
  });
  it('test_09_submit_calls_onSubmit_and_disabled_blocks_it', () => {
    const onSubmit = vi.fn();
    const { rerender } = render(
      <ActionForm submitLabel="Submit" onSubmit={onSubmit}>
        Fields
      </ActionForm>,
    );
    fireEvent.click(screen.getByText('Submit'));
    expect(onSubmit).toHaveBeenCalledOnce();
    rerender(
      <ActionForm submitLabel="Submit" onSubmit={onSubmit} disabled>
        Fields
      </ActionForm>,
    );
    fireEvent.click(screen.getByText('Submit'));
    expect(onSubmit).toHaveBeenCalledOnce();
  });
});
