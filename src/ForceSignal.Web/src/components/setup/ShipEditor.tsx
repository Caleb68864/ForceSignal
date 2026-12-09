import { useEffect, useState, type ReactElement } from 'react';
import { ShipHullFields, ShipIdentityFields, ShipStartFields, ShipWeaponFields, captureShipState, shipFormFromShip } from '../ShipCard.tsx';
import { SetupSheet } from './SetupSheet.tsx';
import type { Fleet, RulesProfile, Ship, ShipForm } from '../../types.ts';
import './ShipEditor.css';

const steps = ['Identity and drive', 'Hull and systems', 'Weapons', 'Start position'];

export function ShipEditor({ ship, fleets, rules, seed, draft, onDraftChange, onSave, onClose }: {
  ship: Ship | null;
  fleets: Fleet[];
  rules?: RulesProfile;
  seed: ShipForm;
  /** Unsaved changes kept from an earlier visit to this same ship, so a browser back does not lose them. */
  draft?: ShipForm | null;
  /** Called with the unsaved form while it differs from what the editor opened with, and null once it matches or is discarded. */
  onDraftChange?: (form: ShipForm | null) => void;
  onSave: (form: ShipForm, fleetId: string | null) => Promise<string | null>;
  onClose: () => void;
}): ReactElement {
  const [form, setForm] = useState<ShipForm>(() => draft ?? (ship ? shipFormFromShip(ship) : seed));
  const [restored] = useState(() => draft != null);
  const [initialForm] = useState(() => ship ? shipFormFromShip(ship) : seed);
  const [step, setStep] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [fleetId, setFleetId] = useState<string | null>(() => fleets[0]?.id ?? null);
  const [openedWith] = useState(() => ship ? JSON.stringify(captureShipState(ship)) : '');
  const dirty = JSON.stringify(form) !== JSON.stringify(initialForm);
  const drifted = ship != null && JSON.stringify(captureShipState(ship)) !== openedWith;
  // Kept outside this component: the browser's back button leaves without asking, and the draft must survive that.
  useEffect(() => { onDraftChange?.(dirty ? form : null); }, [form, dirty, onDraftChange]);
  const close = () => {
    if (!dirty) { onClose(); return; }
    if (window.confirm('Discard your changes to this ship?')) { onDraftChange?.(null); onClose(); }
  };
  const save = async () => {
    if (pending) return;
    if (drifted && ship && !window.confirm(`${ship.name} has changed since you opened this. Save anyway and overwrite those changes?`)) return;
    setPending(true);
    setError('');
    try {
      const result = await onSave(form, fleets.length === 0 ? null : fleetId);
      if (result === null) { onDraftChange?.(null); onClose(); }
      else setError(result);
    } finally { setPending(false); }
  };
  const change = (next: ShipForm) => setForm(next);
  return <SetupSheet title={ship ? 'Edit ship' : 'Add ship'} onClose={close} closeLabel="Back to your force" footer={<div className="ship-editor-actions">
    <button className="ghost" type="button" disabled={step === 0 || pending} onClick={() => setStep(step - 1)}>Back</button>
    {step < 3 ? <button type="button" disabled={pending} onClick={() => setStep(step + 1)}>Next</button> : <button type="button" disabled={pending} onClick={() => void save()}>Save ship</button>}
    {step < 3 && (dirty || !ship) ? <button className="ghost" type="button" disabled={pending} onClick={() => void save()}>Save ship</button> : null}
  </div>}>
    <ol className="ship-steps" aria-label="Ship editor steps">{steps.map((name, index) => <li key={name}><button type="button" aria-current={step === index ? 'step' : undefined} onClick={() => setStep(index)}>{name}</button></li>)}</ol>
    {restored ? <p role="status" className="privacy">Restored your unsaved changes to this ship.</p> : null}
    {drifted ? <p className="editor-drift" role="alert">{ship?.name} changed while this was open - most likely damage resolving. Saving now writes the numbers as they were when you started editing and will undo those changes.</p> : null}
    {error ? <p role="alert" className="setup-error">{error}</p> : null}
    <div className="profile-fields ship-step-fields">
      {step === 0 ? <><ShipIdentityFields form={form} onChange={change} rules={rules} />
        {!ship && fleets.length === 0 ? <div className="ship-fleet-fields"><label>Fleet name<input value={form.fleetName} onChange={(event) => change({ ...form, fleetName: event.target.value })} /></label><label>Faction<input value={form.faction} onChange={(event) => change({ ...form, faction: event.target.value })} /></label><label>Fleet color<input type="color" value={form.fleetColor} onChange={(event) => change({ ...form, fleetColor: event.target.value })} /></label></div> : null}
        {!ship && fleets.length > 1 ? <label>Fleet<select aria-label="Fleet" value={fleetId ?? ''} onChange={(event) => setFleetId(event.target.value)}>{fleets.map((fleet) => <option key={fleet.id} value={fleet.id}>{fleet.name}</option>)}</select></label> : null}</> : null}
      {step === 1 ? <ShipHullFields form={form} onChange={change} rules={rules} /> : null}
      {step === 2 ? <ShipWeaponFields form={form} onChange={change} rules={rules} /> : null}
      {step === 3 ? <ShipStartFields form={form} onChange={change} rules={rules} /> : null}
    </div>
  </SetupSheet>;
}
