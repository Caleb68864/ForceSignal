import type { DirtsideSnapshot, StarGruntSnapshot } from '../../types.ts';
import type { GroundSystem } from '../../lib/screen.ts';

export type DebriefUnit = { id: string; name: string; remaining: number; total: number; out: boolean };
export type DebriefSide = { side: string; units: DebriefUnit[]; unitsRemaining: number; unitsTotal: number };
export type GroundDebrief = {
  system: GroundSystem;
  name: string;
  turnNumber: number;
  concludedBy: string;
  concludedAt: string;
  sides: DebriefSide[];
  log: string[];
  logStart: number;
};

type SideUnit = DebriefUnit & { side: string };
function sidesFrom(
  system: GroundSystem,
  name: string,
  turnNumber: number,
  sides: readonly string[],
  units: SideUnit[],
  concluded?: { concludedBy: string; concludedAt: string } | null,
  log: string[] = [],
  logStart = 0,
): GroundDebrief {
  const names = [...sides];
  for (const unit of units) if (!names.includes(unit.side)) names.push(unit.side);
  const grouped = new Map<string, DebriefUnit[]>();
  for (const unit of units) {
    const list = grouped.get(unit.side) ?? [];
    const { side, ...entry } = unit;
    list.push(entry);
    grouped.set(side, list);
  }
  return {
    system,
    name,
    turnNumber,
    concludedBy: concluded?.concludedBy ?? '',
    concludedAt: concluded?.concludedAt ?? '',
    log,
    logStart,
    sides: names.map((side) => {
      const entries = grouped.get(side) ?? [];
      return {
        side,
        units: entries,
        unitsRemaining: entries.filter((unit) => !unit.out).length,
        unitsTotal: entries.length,
      };
    }),
  };
}

export function debriefFromStarGrunt(snapshot: StarGruntSnapshot): GroundDebrief {
  const units = snapshot.units.map((unit) => ({
    id: unit.id,
    side: unit.side,
    name: unit.name,
    remaining: unit.figuresAlive,
    total: unit.fullStrength,
    out: unit.figuresAlive <= 0,
  }));
  return sidesFrom(
    'stargrunt',
    snapshot.name,
    snapshot.turnNumber,
    snapshot.sides,
    units,
    snapshot.concluded,
    snapshot.log,
    snapshot.logStart ?? 0,
  );
}
export function debriefFromDirtside(snapshot: DirtsideSnapshot): GroundDebrief {
  const units = snapshot.units.map((unit) => {
    const remaining = unit.elements.filter((element) => !element.isDestroyed).length;
    return {
      id: unit.id,
      side: unit.side,
      name: unit.name,
      remaining,
      total: unit.elements.length,
      out: remaining === 0,
    };
  });
  return sidesFrom(
    'dirtside',
    snapshot.name,
    snapshot.turnNumber,
    snapshot.sides,
    units,
    snapshot.concluded,
    snapshot.log,
    snapshot.logStart ?? 0,
  );
}
export function logExportName(debrief: GroundDebrief): string {
  const slug =
    debrief.name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'ground-game';
  return `${slug}-log.txt`;
}
export function logExportText(debrief: GroundDebrief): string {
  const lines = [
    debrief.name,
    `${debrief.system === 'stargrunt' ? 'StarGrunt II' : 'Dirtside II'} - turn ${debrief.turnNumber}`,
  ];
  if (debrief.concludedBy) lines.push(`Ended by ${debrief.concludedBy}`);
  lines.push('', ...debrief.log);
  return `${lines.join('\n')}\n`;
}
