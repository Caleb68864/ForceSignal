// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GroundStep } from '../../lib/groundNextStep.ts';
import { GroundNextStep } from './GroundNextStep.tsx';

const step: GroundStep = {
  heading: 'Turn 2 · Activations',
  you: 'Blue activates a unit, or passes.',
  primary: 'activate',
  yourMove: true,
};

describe('ground side bar', () => {
  afterEach(cleanup);

  it('test_01_your_move_class_when_it_is_this_phones_move', () => {
    render(<GroundNextStep step={step} />);
    expect(document.querySelector('.action-bar.your-move')).not.toBeNull();
  });

  it('test_02_waiting_text_when_it_is_the_other_side', () => {
    render(<GroundNextStep step={{ ...step, yourMove: false, waiting: 'Waiting for red' }} />);
    expect(screen.getByText('Waiting for red')).toBeTruthy();
    expect(document.querySelector('.action-bar.your-move')).toBeNull();
  });

  it('test_03_the_button_stays_pressable_when_waiting', () => {
    const onClick = vi.fn();
    render(
      <GroundNextStep
        step={{ ...step, yourMove: false, waiting: 'Waiting for red' }}
        action={{ label: 'Begin Turn', onClick, disabled: false }}
      />,
    );
    fireEvent.click(screen.getByText('Next: Begin Turn', { selector: 'button' }));
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('test_04_a_step_without_the_new_fields_is_your_move', () => {
    const oldStep: GroundStep = { heading: 'Ready', you: 'Begin Turn.', primary: 'begin-turn' };
    render(<GroundNextStep step={oldStep} />);
    expect(document.querySelector('.action-bar.your-move')).not.toBeNull();
    expect(document.querySelector('.next-step-waiting')).toBeNull();
  });

  it('test_05_heading_and_you_line_are_unchanged', () => {
    render(<GroundNextStep step={step} />);
    expect(screen.getByText('Turn 2 · Activations')).toBeTruthy();
    expect(screen.getByText('Blue activates a unit, or passes.')).toBeTruthy();
  });
});
