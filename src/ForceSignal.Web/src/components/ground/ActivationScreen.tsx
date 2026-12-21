import type { ReactElement, ReactNode } from 'react';
import './ActivationScreen.css';

export type ActivationChoice = { id: string; label: string; disabled?: boolean; hint?: string | null };

export function ActivationScreen(props: {
  name: string;
  summary: ReactNode;
  choices: ActivationChoice[];
  chosen: string;
  onChoose: (id: string) => void;
  children: ReactNode;
  footer?: ReactNode;
}): ReactElement {
  return (
    <section className="ground-activation" aria-label={`${props.name} activation`}>
      <h2>{props.name} is activated</h2>
      <div className="ground-activation-summary">{props.summary}</div>
      <div className="ground-action-picker" role="group" aria-label="Choose an action">
        {props.choices.map((choice) => (
          <button
            key={choice.id}
            type="button"
            aria-pressed={choice.id === props.chosen}
            disabled={choice.disabled}
            onClick={() => props.onChoose(choice.id)}
          >
            {choice.label}
            {choice.disabled && choice.hint ? <small>{choice.hint}</small> : null}
          </button>
        ))}
      </div>
      {props.children}
      {props.footer}
    </section>
  );
}

export function ActionForm(props: {
  submitLabel: string;
  onSubmit: () => void;
  disabled?: boolean;
  refusal?: string | null;
  extra?: ReactNode;
  children: ReactNode;
}): ReactElement {
  return (
    <div className="ground-action-form">
      {props.children}
      <div className="ground-action-submit">
        <button type="button" disabled={props.disabled} onClick={props.onSubmit}>
          {props.submitLabel}
        </button>
        {props.extra}
      </div>
      {props.refusal ? (
        <p role="alert" className="ground-refusal">
          {props.refusal}
        </p>
      ) : null}
    </div>
  );
}
