import { describe, expect, it } from 'vitest';
import { Libraries, exportLibrary } from './library-io';

const full: Libraries = { medications: [{ id: 'g1', kind: 'generic', name: 'Amoxicillin' }], allergies: [{ id: 'a1', name: 'Penicillin', medicationId: 'g1' }], templates: [] };

describe('exportLibrary', () => {
  it('writes the format, version and timestamp', () => {
    expect(exportLibrary(['medications', 'allergies', 'templates'], full, '1', 'now')).toMatchObject({ format: 'dontalist.library', schemaVersion: 1, exportedAt: 'now', appVersion: '1', contents: ['medications', 'allergies', 'templates'] });
  });
  it('exports only the chosen parts', () => {
    const p = exportLibrary(['allergies'], full, '1', 'now');
    expect(p.medications).toEqual([]);
    expect(p.allergies).toHaveLength(1);
  });
});
