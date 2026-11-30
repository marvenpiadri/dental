import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from './api-config';
import { apiInterceptor } from './api.interceptor';
import { RecordsApi, toLetter } from './records-api.service';

describe('RecordsApi (unit, mock HTTP)', () => {
  let api: RecordsApi, ctl: HttpTestingController;
  const R = 'https://api.example.test/v1';
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(RecordsApi); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());

  it('maps a letter and keeps rest days of 0', () => {
    expect(toLetter({ id: 'l1', at: '2026-11-20T10:00:00Z', kind: 'certificate', restDays: 0, text: 'x' })).toEqual({ id: 'l1', at: '2026-11-20T10:00:00Z', kind: 'certificate', restDays: 0, text: 'x' });
    expect(toLetter({ id: 'l2', at: 'a', kind: 'referral', to: 'Dr B', dentistId: 'd1', text: 't' })).toMatchObject({ kind: 'referral', to: 'Dr B', dentistId: 'd1' });
  });
  it('reads the newest 50 letters of one patient', async () => {
    const p = api.letters('p1'); const r = ctl.expectOne((q) => q.url === `${R}/patients/p1/letters`);
    expect(r.request.params.get('limit')).toBe('50'); r.flush({ items: [{ id: 'l1', at: 'a', kind: 'referral', text: 't' }], nextCursor: null });
    expect((await p).map((l) => l.id)).toEqual(['l1']);
  });
  it('posts only the fields the server accepts and returns the server id', async () => {
    const p = api.addLetter('p1', { id: 'local', at: 'a', kind: 'referral', to: 'Dr B', text: 'hi' });
    const r = ctl.expectOne(`${R}/patients/p1/letters`); expect(r.request.method).toBe('POST'); expect(r.request.body).toEqual({ kind: 'referral', text: 'hi', to: 'Dr B' }); r.flush({ id: 'srv' }, { status: 201, statusText: 'Created' });
    expect(await p).toBe('srv');
  });
});
