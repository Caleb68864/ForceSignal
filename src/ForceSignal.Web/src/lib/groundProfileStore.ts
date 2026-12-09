import { emptyChitPotDraft, type ChitPotDraft } from './chitPot.ts';
import { emptyProfileDraft, type DirtsideProfileDraft } from './dirtsideProfile.ts';
import { emptyStarGruntProfileDraft, type StarGruntProfileDraft } from './starGruntProfile.ts';
import type { GroundSystem } from './screen.ts';
import type { DirtsideChitPot, DirtsideRulesProfile, StarGruntRulesProfile } from '../types.ts';

export type SavedGroundProfile = { name: string; savedAt: number; values: unknown };
export const groundProfilesKeyPrefix = 'forcesignal.ground-profiles';
export const maxSavedGroundProfiles = 20;
export type DirtsideSavedNumbers = { profile: DirtsideProfileDraft; chitPot: ChitPotDraft };

function key(system: GroundSystem): string { return `${groundProfilesKeyPrefix}.${system}`; }
function entries(system: GroundSystem): unknown[] {
  try {
    const raw = window.localStorage.getItem(key(system));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch { return []; }
}
function validEntry(value: unknown): value is SavedGroundProfile {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return typeof item.name === 'string' && !!item.name.trim() && typeof item.savedAt === 'number'
    && Number.isFinite(item.savedAt) && 'values' in item;
}
function sorted(values: SavedGroundProfile[]): SavedGroundProfile[] {
  return [...values].sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}
function write(system: GroundSystem, profiles: SavedGroundProfile[]): SavedGroundProfile[] {
  try { window.localStorage.setItem(key(system), JSON.stringify(profiles)); return profiles; }
  catch { return listGroundProfiles(system); }
}
export function listGroundProfiles(system: GroundSystem): SavedGroundProfile[] {
  return sorted(entries(system).filter(validEntry));
}
export function saveGroundProfile(system: GroundSystem, name: string, values: unknown): SavedGroundProfile[] {
  const normalized = name.trim().slice(0, 60);
  if (!normalized) return listGroundProfiles(system);
  const raw = entries(system);
  const existing = raw.filter(validEntry);
  const replaced = existing.some((entry) => entry.name.toLowerCase() === normalized.toLowerCase());
  if (!replaced && existing.length >= maxSavedGroundProfiles) return listGroundProfiles(system);
  const kept = raw.filter((entry) => !validEntry(entry) || entry.name.toLowerCase() !== normalized.toLowerCase());
  const updated = sorted([...kept.filter(validEntry), { name: normalized, savedAt: Date.now(), values }]);
  return write(system, updated);
}
export function forgetGroundProfile(system: GroundSystem, name: string): SavedGroundProfile[] {
  const target = name.trim().toLowerCase();
  return write(system, entries(system).filter((entry) => !validEntry(entry) || entry.name.toLowerCase() !== target)
    .filter(validEntry));
}

function record(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : null;
}
function stringRecord(value: unknown): Record<string, string> {
  const source = record(value);
  return source ? Object.fromEntries(Object.entries(source).filter((entry): entry is [string, string] => typeof entry[1] === 'string')) : {};
}
function copyStrings<T extends object>(empty: T, value: unknown, fields: readonly (keyof T)[]): T {
  const source = record(value);
  if (!source) return empty;
  const result = { ...empty };
  for (const field of fields) if (typeof source[String(field)] === 'string') Object.assign(result, { [field]: source[String(field)] });
  return result;
}
export function starGruntDraftFrom(values: unknown): StarGruntProfileDraft | null {
  const source = record(values);
  if (!source) return null;
  return {
    ...copyStrings(emptyStarGruntProfileDraft(), source, ['effectiveBands', 'softCoverShift', 'hardCoverShift', 'inPositionShift', 'meleeCoverShift', 'lowestLeadershipValue', 'highestLeadershipValue']),
    bandInches: stringRecord(source.bandInches), rangeDice: stringRecord(source.rangeDice),
  };
}
export function dirtsideNumbersFrom(values: unknown): DirtsideSavedNumbers | null {
  const source = record(values);
  if (!source) return null;
  const profile = record(source.profile) ?? {};
  const chit = record(source.chitPot) ?? {};
  const empty = emptyProfileDraft();
  const numbers = copyStrings(empty, profile, ['systemsDownRecoveryDie', 'systemsDownRecoveryRoll', 'systemsDownRecoveryRollWithBackup', 'areaDefenceReach', 'rungsLostUnderFire', 'lowestLeadershipValue', 'highestLeadershipValue', 'firerWalkUpAtClose', 'firerWalkDownAtLong', 'firerWalkDownMovingOverHalf']);
  numbers.fireControl = stringRecord(profile.fireControl); numbers.posture = stringRecord(profile.posture); numbers.signature = stringRecord(profile.signature);
  const numericals = Array.isArray(chit.numericals) ? chit.numericals.flatMap((row) => {
    const item = record(row); return item && typeof item.colour === 'string' && typeof item.value === 'string' && typeof item.count === 'string'
      ? [{ colour: item.colour, value: item.value, count: item.count }] : [];
  }) : [];
  return { profile: numbers, chitPot: { ...emptyChitPotDraft(), numericals, specials: stringRecord(chit.specials) } };
}
function decimal(value: number | null | undefined): string { return value == null ? '' : String(value); }
export function starGruntDraftFromProfile(profile: StarGruntRulesProfile | null | undefined): StarGruntProfileDraft {
  if (!profile) return emptyStarGruntProfileDraft();
  const draft = emptyStarGruntProfileDraft();
  for (const row of profile.bandWidths) if (typeof row.qualityDie === 'number' && typeof row.inches === 'number') draft.bandInches[String(row.qualityDie)] = decimal(row.inches);
  for (const row of profile.rangeDice) if (typeof row.bandsOut === 'number' && typeof row.die === 'number') draft.rangeDice[String(row.bandsOut)] = decimal(row.die);
  for (const field of ['effectiveBands', 'softCoverShift', 'hardCoverShift', 'inPositionShift', 'meleeCoverShift', 'lowestLeadershipValue', 'highestLeadershipValue'] as const) draft[field] = decimal(profile[field]);
  return draft;
}
export function dirtsideNumbersFromSnapshot(profile: DirtsideRulesProfile | null | undefined, chitPot: DirtsideChitPot | null | undefined): DirtsideSavedNumbers {
  const draft = emptyProfileDraft();
  if (profile) {
    for (const row of profile.fireControl) draft.fireControl[row.key] = row.die;
    for (const row of profile.posture) draft.posture[row.key] = row.die;
    for (const row of profile.signature) draft.signature[row.key] = row.die;
    draft.systemsDownRecoveryDie = profile.systemsDownRecoveryDie ?? '';
    draft.systemsDownRecoveryRoll = profile.systemsDownRecoveryRoll === 0 ? '' : decimal(profile.systemsDownRecoveryRoll);
    draft.systemsDownRecoveryRollWithBackup = profile.systemsDownRecoveryRollWithBackup === 0 ? '' : decimal(profile.systemsDownRecoveryRollWithBackup);
    draft.areaDefenceReach = profile.areaDefenceReach === 0 ? '' : decimal(profile.areaDefenceReach);
    draft.rungsLostUnderFire = decimal(profile.rungsLostUnderFire); draft.lowestLeadershipValue = decimal(profile.lowestLeadershipValue); draft.highestLeadershipValue = decimal(profile.highestLeadershipValue);
    if (profile.firerWalk) {
      draft.firerWalkUpAtClose = decimal(profile.firerWalk.rungsUpAtClose); draft.firerWalkDownAtLong = decimal(profile.firerWalk.rungsDownAtLong); draft.firerWalkDownMovingOverHalf = decimal(profile.firerWalk.rungsDownMovingOverHalf);
    }
  }
  const pot = emptyChitPotDraft();
  if (chitPot && !chitPot.isBuiltInDefaultGuess) {
    pot.numericals = chitPot.numericals.map((row) => ({ colour: row.colour, value: decimal(row.value), count: decimal(row.count) }));
    for (const row of chitPot.specials) pot.specials[row.special] = decimal(row.count);
  }
  return { profile: draft, chitPot: pot };
}
