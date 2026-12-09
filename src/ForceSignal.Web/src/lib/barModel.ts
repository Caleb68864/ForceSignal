import type { MatchCommands } from './nextStep.ts';

export type BarCommandId = 'ready' | 'unready' | 'start' | 'lock' | 'resume' | 'reveal' | 'advance';
export type BarCommand = { id: BarCommandId; label: string; blocked: boolean };
export type BarModel = { primary: BarCommand | null; secondary: BarCommand | null; hint: string | null; menu: BarCommand[] };

export function barModel(commands: MatchCommands, context: { phase: string; ordersComplete: boolean; plotted?: { plotted: number; total: number } }): BarModel {
  let primary: BarCommand | null = null;
  let hint: string | null = null;

  if (commands.ready === 'primary') {
    primary = { id: 'ready', label: 'Ready', blocked: false };
  } else if (commands.ready === 'secondary') {
    primary = { id: 'ready', label: 'Ready', blocked: true };
    hint = commands.readyBlocker;
  } else if (commands.start === 'primary') {
    primary = { id: 'start', label: 'Start battle', blocked: false };
    hint = commands.startLockLine;
  } else if (commands.start === 'secondary') {
    primary = { id: 'start', label: 'Start battle', blocked: true };
    hint = commands.startBlocker;
  } else if (commands.lock === 'primary') {
    const label = context.plotted && context.plotted.total > 0
      ? `Lock Fleet Orders (${context.plotted.plotted} of ${context.plotted.total} plotted)`
      : 'Lock Fleet Orders';
    primary = { id: 'lock', label, blocked: false };
  } else if (commands.reveal === 'primary') {
    primary = { id: 'reveal', label: 'Reveal Fleet Orders', blocked: false };
  } else if (commands.advance === 'primary') {
    primary = { id: 'advance', label: 'Advance Turn', blocked: false };
  }

  const secondary: BarCommand | null = commands.unready !== null
    ? { id: 'unready', label: 'Not ready', blocked: false }
    : context.ordersComplete && context.phase === 'OrderEntry'
      ? { id: 'resume', label: 'Unlock and change', blocked: false }
      : null;
  const menu: BarCommand[] = commands.advance === 'secondary'
    ? [{ id: 'advance', label: 'Advance Turn', blocked: false }]
    : [];

  return { primary, secondary, hint, menu };
}
