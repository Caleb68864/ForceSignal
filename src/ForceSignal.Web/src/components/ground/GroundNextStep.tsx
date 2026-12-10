import type { GroundStep } from '../../lib/groundNextStep.ts';
import { useState } from 'react';
import { ActionBar } from '../ActionBar.tsx';

/**
 * Where the turn has got to and what the table does next, in the same sticky line Full Thrust uses,
 * so it stays in view while the buttons it points at are scrolled to.
 */
export type GroundAction = { label: string; onClick: () => void; disabled: boolean };

/**
 * The same banner as Full Thrust's, with the one command to press now in it (design suggestion 1):
 * on a phone the banner is under the thumb at the bottom while the turn buttons are at the top. The
 * action says "Next:" so it is never mistaken for the turn button it repeats.
 */
export function GroundNextStep({
  step,
  action,
  notice,
}: {
  step: GroundStep;
  action?: GroundAction | null;
  notice?: { text: string; isError: boolean } | null;
}) {
  const [noticeKey, setNoticeKey] = useState(0);
  const noticeIdentity = `${notice?.text ?? ''}\u0000${notice?.isError ?? false}`;
  const [previousNotice, setPreviousNotice] = useState(noticeIdentity);
  if (previousNotice !== noticeIdentity) {
    setPreviousNotice(noticeIdentity);
    setNoticeKey((key) => key + 1);
  }
  // The notice is a toast over the page just above the bar. Left up for good (as it was when ground
  // views first used the bar) it sat over the control the player was about to press, so it goes after
  // a few seconds like Full Thrust's, or on the x; a refusal stays until dismissed or replaced.
  const [dismissed, setDismissed] = useState<string | null>(null);
  const shown = notice?.text && dismissed !== noticeIdentity ? notice : null;
  return (
    <ActionBar
      heading={step.heading}
      you={step.you}
      yourMove={step.yourMove ?? true}
      waiting={step.waiting ?? null}
      action={action ? { ...action, label: `Next: ${action.label}` } : null}
      notice={shown ? { text: shown.text, tone: shown.isError ? 'error' : 'info', key: noticeKey, at: 0 } : undefined}
      onDismiss={() => setDismissed(noticeIdentity)}
    />
  );
}

/** The class a turn button wears: the plain (filled) button when it is the one to press, else ghost. */
export function primaryWhen(isPrimary: boolean) {
  return isPrimary ? undefined : 'ghost';
}
