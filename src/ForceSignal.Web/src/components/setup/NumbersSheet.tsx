import { useState, type ReactElement } from 'react';
import type { RulesProfile } from '../../types.ts';
import { RulesProfileEditor } from '../RulesProfileEditor.tsx';
import { SetupSheet } from './SetupSheet.tsx';
import './NumbersSheet.css';

export function NumbersSheet(props: { rules: RulesProfile; isHost: boolean; hostName: string; onApply: (rules: RulesProfile) => Promise<string | null>; onClose: () => void }): ReactElement {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function apply(rules: RulesProfile) {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      const result = await props.onApply(rules);
      if (result === null) props.onClose();
      else setError(result);
    } finally {
      setPending(false);
    }
  }

  return (
    <SetupSheet title="Rules numbers" onClose={props.onClose}>
      {!props.isHost ? <p className="privacy">Entered by {props.hostName}. You can read them here.</p> : null}
      {error ? <p role="alert" className="setup-error">{error}</p> : null}
      <fieldset className="numbers-sheet-editor" disabled={!props.isHost}>
        <RulesProfileEditor value={props.rules} editable={props.isHost} defaultOpen lockedReason={props.isHost ? undefined : 'The host sets these.'} onApply={apply} />
      </fieldset>
    </SetupSheet>
  );
}
