import type { ReactElement } from 'react';
import { officialRulesUrl } from '../constants.ts';
import './LegalNotice.css';

export function LegalNotice(): ReactElement {
  return (
    <section className="legal-notice legal-notice-collapsed" aria-label="Unofficial companion notice">
      <p className="legal-line"><strong>Unofficial companion</strong> · not affiliated with Ground Zero Games.</p>
      <details className="legal-details">
        <summary>Details</summary>
        <p>ForceSignal is an unofficial tabletop companion. It is not affiliated with, endorsed by, or sponsored by Ground Zero Games.</p>
        <p>Full Thrust and Ground Zero Games are trademarks/property of their respective owners. Use your own legally obtained rules and fleet data.</p>
        {/* Creative Commons Attribution requires the artists to be credited wherever the work is
            distributed, and this project distributes the sheet in its source tree - so the credit
            stays whether or not a screen draws one. What changed is the claim: this used to read
            as though the app used the icons, and no screen does. `UnitIcon.tsx` is imported by
            nothing but its own test, so the set never reaches the bundle. Crediting artwork the
            app does not show is over-generous rather than false; saying it shows it would have
            been false. `unitIconCreditIsTrue` in UnitIcon.test.ts fails if either half of that
            stops being so - including on the day somebody wires the icons up and the sentence
            needs to go back to the stronger one. */}
        {/* The marker, not the prose, is what UnitIcon.test.ts reads. The first version of that
            guard matched on the sentence and was vacuous: JSX reflows, "no screen draws one yet"
            was split across two source lines, and both branches of the check passed against a
            string that appears nowhere. An attribute cannot be line-wrapped, so this says the
            same thing in a form a guard can actually see. Change it to "shipped-and-shown" on
            the day a screen renders one, and rewrite the sentence below to match. */}
        <p className="icon-credit" data-icon-status="shipped-not-shown">
          Ground unit artwork by Lorc, Delapouite, Skoll and sbed, from{' '}
          <a href="https://game-icons.net" target="_blank" rel="noreferrer">game-icons.net</a>
          {' '}under{' '}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">CC BY 3.0</a>.
          The set ships with this project and is credited as that licence requires; no screen draws
          one yet. Ship icons are original to ForceSignal.
        </p>
        <a href={officialRulesUrl} target="_blank" rel="noreferrer">Rules</a>
      </details>
    </section>
  );
}
