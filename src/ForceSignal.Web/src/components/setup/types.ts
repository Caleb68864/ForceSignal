import type { Fleet, RulesProfile, SavedFleet, Ship, ShipForm } from '../../types.ts';

export type SetupResult = string | null;
export type FleetActions = {
  duplicateShip: (ship: Ship) => Promise<SetupResult>;
  removeShip: (ship: Ship) => Promise<SetupResult>;
  createFleet: (input: { name: string; faction: string; fleetColor: string }) => Promise<SetupResult>;
  renameFleet: (fleet: Fleet, input: { name: string; faction: string }) => Promise<SetupResult>;
  removeFleet: (fleet: Fleet) => Promise<SetupResult>;
  importFleet: (file: File) => Promise<SetupResult>;
  exportFleet: (fleet: Fleet, format: 'json' | 'csv') => void;
  saveFleetToLibrary: (fleet: Fleet) => void;
  bringLibraryFleet: (entry: SavedFleet) => Promise<SetupResult>;
  removeLibraryFleet: (entry: SavedFleet) => void;
};
export type SetupActions = FleetActions & {
  applyRules: (rules: RulesProfile) => Promise<SetupResult>;
  saveTable: (width: number, depth: number) => Promise<SetupResult>;
  savePointsLimit: (limit: number) => Promise<SetupResult>;
  saveShip: (ship: Ship | null, form: ShipForm, fleetId: string | null) => Promise<SetupResult>;
};
