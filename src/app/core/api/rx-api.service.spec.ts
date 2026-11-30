import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from './api-config';
import { apiInterceptor } from './api.interceptor';
import { RxApi, toPrescription, toTemplate } from './rx-api.service';

describe('RxApi (unit, mock HTTP)', () => {
  let api: RxApi, ctl: HttpTestingController;
  const R = 'https://api.example.test/v1';
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(RxApi); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());

  it('maps a prescription with its version and drops empty fields', () => {
    const p = toPrescription({ id: 'r1', status: 'draft', version: 3, createdAt: 'a', updatedAt: 'b', items: [{ id: 'i', name: 'X' }], notes: null, number: null });
    expect(p).toMatchObject({ id: 'r1', status: 'draft', version: 3, items: [{ id: 'i', name: 'X' }] });
    expect(p.number).toBeUndefined(); expect(p.notes).toBeUndefined();
    expect(toTemplate({ id: 't', name: 'N', version: 2, scope: 'clinic', updatedAt: 'u', items: [] })).toMatchObject({ version: 2, scope: 'clinic' });
  });
  it('lists whole prescriptions, newest 100', async () => {
    const p = api.list('p1'); const r = ctl.expectOne((q) => q.url === `${R}/patients/p1/prescriptions`);
    expect(r.request.params.get('full')).toBe('1'); expect(r.request.params.get('limit')).toBe('100');
    r.flush({ items: [{ id: 'r1', status: 'issued', number: 'RX-2026-0001', version: 2, createdAt: 'a', updatedAt: 'b', items: [] }] });
    expect((await p)[0].number).toBe('RX-2026-0001');
  });
  it('edits a draft against its version and issues with the acknowledged notes', async () => {
    const u = api.update({ id: 'r1', status: 'draft', createdAt: '', updatedAt: '', version: 4, items: [], notes: 'n' });
    const ru = ctl.expectOne(`${R}/prescriptions/r1`); expect(ru.request.method).toBe('PUT'); expect(ru.request.body).toMatchObject({ expectedVersion: 4, notes: 'n' }); ru.flush(null, { status: 204, statusText: 'No Content' }); await u;
    const i = api.issue('r1', 5, ['w1']); const ri = ctl.expectOne(`${R}/prescriptions/r1/issue`); expect(ri.request.body).toEqual({ expectedVersion: 5, acknowledged: ['w1'] }); ri.flush(null); await i;
  });
  it('voids and corrects with a reason', async () => {
    const v = api.voidIt('r1', 'wrong patient'); const rv = ctl.expectOne(`${R}/prescriptions/r1/void`); expect(rv.request.body).toEqual({ reason: 'wrong patient' }); rv.flush(null); await v;
    const c = api.correct('r1', 'dose'); const rc = ctl.expectOne(`${R}/prescriptions/r1/correct`); expect(rc.request.body).toEqual({ reason: 'dose' }); rc.flush({ id: 'r2' }); await c;
  });
  it('updates a template against its version', async () => {
    const t = api.updateTemplate({ id: 't1', name: 'N', items: [], updatedAt: '' }, 7); const r = ctl.expectOne(`${R}/rx-templates/t1`);
    expect(r.request.method).toBe('PUT'); expect(r.request.body).toMatchObject({ expectedVersion: 7, name: 'N' }); r.flush(null); await t;
  });
});
