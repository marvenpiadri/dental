import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ClinicDatabase } from '../services/clinic-database.service';
import { DentalStore } from '../services/dental-store.service';
import { Documents } from './documents.service';
import { PRESETS } from './doc-engine';

describe('Documents in server mode', () => {
  it('reads templates from the clinic settings once they arrive, and saves them there', async () => {
    const locations = signal<unknown[]>([]);
    const saved: any[] = [];
    TestBed.configureTestingModule({ providers: [
      { provide: DentalStore, useValue: { server: true, locations, saveLocations: async (l: unknown[]) => { saved.push(l); locations.set(l); } } },
      { provide: ClinicDatabase, useValue: { loadSetting: () => { throw new Error('browser storage must not be read'); }, saveSetting: () => { throw new Error('browser storage must not be written'); } } },
    ] });
    const docs = TestBed.inject(Documents);
    TestBed.tick();
    expect(docs.custom()).toEqual([]);
    const mine = { ...PRESETS[0], id: 'mine', name: 'Mine' };
    locations.set([{ id: 'c', name: 'C', code: 'MAIN', timezone: 'UTC', active: true, docTemplates: [mine], docDefaults: { invoice: 'mine', retiredKind: 'x' } }]);
    TestBed.tick(); await new Promise((r) => setTimeout(r)); TestBed.tick();
    expect(docs.custom().map((t) => t.id)).toEqual(['mine']);
    expect(docs.defaults()['invoice' as never]).toBe('mine');
    await docs.remove('mine');
    expect(saved.at(-1)[0].docTemplates).toEqual([]);
  });
});
