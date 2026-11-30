import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from './api-config';
import { apiInterceptor } from './api.interceptor';
import { LibraryApi, toLibMedication, toPatientAllergy, toPatientMedication } from './library-api.service';

describe('LibraryApi (unit, mock HTTP)', () => {
  let api: LibraryApi, ctl: HttpTestingController;
  const R = 'https://api.example.test/v1';
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(LibraryApi); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());

  it('maps records and drops empty fields', () => {
    expect(toLibMedication({ id: 'm', kind: 'brand', name: 'B', genericId: 'g', reviewConditions: [], hidden: true })).toEqual({ id: 'm', kind: 'brand', name: 'B', genericId: 'g', hidden: true });
    expect(toPatientAllergy({ id: 'a', allergyId: 'd', label: 'Penicillin', active: true, createdAt: 'c', history: [{ at: 't', what: 'added', note: null }] })).toEqual({ id: 'a', allergyId: 'd', label: 'Penicillin', active: true, createdAt: 'c', history: [{ at: 't', what: 'added' }] });
    expect(toPatientMedication({ id: 'p', medicationId: 'm', label: 'X', active: false, createdAt: 'c', stop: '2026-11-01', source: 'prescribed' })).toMatchObject({ stop: '2026-11-01', source: 'prescribed', history: [] });
  });
  it('reads every page of the list, hidden entries included', async () => {
    const p = api.medications();
    const r1 = ctl.expectOne((q) => q.url === `${R}/library/medications` && !q.params.has('cursor')); expect(r1.request.params.get('hidden')).toBe('true'); r1.flush({ items: [{ id: 'a', kind: 'generic', name: 'A' }], nextCursor: 'c1' });
    await Promise.resolve();
    const r2 = ctl.expectOne((q) => q.url === `${R}/library/medications` && q.params.get('cursor') === 'c1'); r2.flush({ items: [{ id: 'b', kind: 'generic', name: 'B' }], nextCursor: null });
    expect((await p).map((m) => m.id)).toEqual(['a', 'b']);
  });
  it('creates with the app id and edits without changing kind', async () => {
    const c = api.saveMedication({ id: 'x', kind: 'generic', name: 'N' }, false); const rc = ctl.expectOne(`${R}/library/medications`);
    expect(rc.request.method).toBe('POST'); expect(rc.request.body).toMatchObject({ id: 'x', kind: 'generic', name: 'N' }); rc.flush({ id: 'x' }); await c;
    const u = api.saveMedication({ id: 'x', kind: 'brand', name: 'N', genericId: 'g' }, true); const ru = ctl.expectOne(`${R}/library/medications/x`);
    expect(ru.request.method).toBe('PATCH'); expect(ru.request.body).not.toHaveProperty('kind'); expect(ru.request.body).not.toHaveProperty('genericId'); expect(ru.request.body).not.toHaveProperty('notes'); ru.flush(null); await u;
  });
  it('adds a patient medication and leaves out a prescription the server does not know', async () => {
    const a = api.addMedication('p1', { id: 'r', medicationId: 'm', label: 'L', active: true, createdAt: 'c', history: [], prescriptionId: 'local' }, false); const r = ctl.expectOne(`${R}/patients/p1/medications`);
    expect(r.request.body).toEqual({ id: 'r', medicationId: 'm', label: 'L' }); r.flush({ id: 'r' }); await a;
  });
});
