import { TestBed } from '@angular/core/testing';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicDatabase } from '../services/clinic-database.service';
import { DentalStore } from '../services/dental-store.service';
import { InsuranceCatalog } from './insurance.service';

describe('InsuranceCatalog in server mode', () => {
  const setup = (save: () => Promise<void>) => {
    const saved: unknown[] = [];
    const store = { server: true, locations: () => [{ id: 'c', name: 'C', code: 'MAIN', timezone: 'UTC', active: true, customProviders: [{ id: 'x1', name: 'Mutual X', kind: 'other' }] }], saveLocations: async (l: unknown) => { saved.push(l); await save(); } };
    TestBed.configureTestingModule({ providers: [
      { provide: DentalStore, useValue: store }, { provide: AuthService, useValue: { can: () => true } },
      { provide: ClinicDatabase, useValue: { loadSetting: () => { throw new Error('browser storage must not be read'); }, saveSetting: () => { throw new Error('browser storage must not be written'); } } },
    ] });
    return { catalog: TestBed.inject(InsuranceCatalog), saved };
  };

  it('reads the clinic settings and saves new providers there, not in the browser', async () => {
    const { catalog, saved } = setup(async () => undefined);
    await catalog.ensure();
    expect(catalog.custom().map((p) => p.name)).toEqual(['Mutual X']);
    const p = await catalog.addCustom('Insurer Y');
    expect(typeof p).toBe('object');
    expect(catalog.custom()).toHaveLength(2);
    expect((saved[0] as { customProviders: unknown[] }[])[0].customProviders).toHaveLength(2);
  });

  it('keeps the list unchanged when the server refuses', async () => {
    const { catalog } = setup(async () => { throw new Error('403'); });
    await catalog.ensure();
    expect(await catalog.addCustom('Insurer Y')).toBe('denied');
    expect(catalog.custom()).toHaveLength(1);
  });
});
