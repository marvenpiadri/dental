import { AllergyDef, LibMedication, RxTemplate } from '../models/dental.models';

export const LIBRARY_FORMAT = 'dontalist.library';
export const LIBRARY_SCHEMA = 1;

export type LibraryPart = 'medications' | 'allergies' | 'templates';
export interface LibraryPackage {
  format: typeof LIBRARY_FORMAT; schemaVersion: number; exportedAt: string; appVersion: string;
  contents: LibraryPart[];
  medications: LibMedication[]; allergies: AllergyDef[]; templates: RxTemplate[];
}
export interface Libraries { medications: LibMedication[]; allergies: AllergyDef[]; templates: RxTemplate[] }

export function exportLibrary(parts: readonly LibraryPart[], data: Libraries, appVersion: string, now: string): LibraryPackage {
  const has = (p: LibraryPart) => parts.includes(p);
  return { format: LIBRARY_FORMAT, schemaVersion: LIBRARY_SCHEMA, exportedAt: now, appVersion, contents: [...parts],
    medications: has('medications') ? data.medications : [], allergies: has('allergies') ? data.allergies : [], templates: has('templates') ? data.templates : [] };
}
