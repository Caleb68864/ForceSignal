import { useId, type ReactElement } from 'react';
import { bothSides, type GroundSide } from '../../lib/groundSide.ts';

export function GroundSidePicker(props: {
  sides: readonly string[];
  choice: GroundSide;
  onChange: (choice: GroundSide) => void;
}): ReactElement {
  const groupId = useId();
  return (
    <fieldset className="ground-side-picker">
      <legend>This phone plays</legend>
      {props.sides.map((side, index) => (
        <label
          key={`${index}-${side}`}
          style={{ minHeight: '44px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
        >
          <input
            type="radio"
            name={groupId}
            checked={props.choice.kind === 'side' && props.choice.side === side}
            onChange={() => props.onChange({ kind: 'side', side })}
          />
          {side}
        </label>
      ))}
      <label style={{ minHeight: '44px', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        <input
          type="radio"
          name={groupId}
          checked={props.choice.kind === 'both'}
          onChange={() => props.onChange(bothSides)}
        />
        Both sides
      </label>
      <small>Only changes what this phone's bar says. Anyone can still press anything.</small>
    </fieldset>
  );
}
