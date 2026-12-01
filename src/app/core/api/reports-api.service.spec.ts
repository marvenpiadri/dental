import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from './api-config';
import { apiInterceptor } from './api.interceptor';
import { ReportsApi } from './reports-api.service';
import type { Dentist } from '../../denteus/models/dental.models';

describe('ReportsApi', () => {
  let api: ReportsApi, ctl: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    api = TestBed.inject(ReportsApi); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());

  it('asks for inclusive days, fills empty days and keeps dentist colours', async () => {
    const dentists = [{ id: 'd1', name: 'Dr A', specialty: '', color: '#ff0000' }] as Dentist[];
    const p = api.summary(new Date(2026, 11, 1), new Date(2026, 11, 4), dentists);
    const req = ctl.expectOne((r) => r.url.endsWith('/reports/summary'));
    expect(req.request.params.get('from')).toBe('2026-12-01');
    expect(req.request.params.get('to')).toBe('2026-12-03');
    req.flush({ revenue: 300, charged: 500, byMethod: { cash: 300, card: 0, transfer: 0, cheque: 0, other: 0 }, completed: 3, noShows: 1, cancelled: 0, noShowRate: 0.25, newPatients: 2, bucket: 'day',
      byDentist: [{ dentistId: 'd2', name: 'Dr B', completed: 1 }, { dentistId: 'd1', name: 'Dr A', completed: 2 }], series: [{ at: '2026-12-02', amount: 300 }] });
    const r = await p;
    expect(r.series.map((s) => s.amount)).toEqual([0, 300, 0]);
    expect(r.byDentist.map((d) => [d.dentist.name, d.dentist.color])).toEqual([['Dr A', '#ff0000'], ['Dr B', '#2563eb']]);
    expect(r.noShowRate).toBe(0.25);
  });

  it('fills a year by month', async () => {
    const p = api.summary(new Date(2026, 0, 1), new Date(2027, 0, 1), []);
    ctl.expectOne((r) => r.url.endsWith('/reports/summary')).flush({ revenue: 0, charged: 0, byMethod: {}, completed: 0, noShows: 0, cancelled: 0, noShowRate: null, newPatients: 0, bucket: 'month', byDentist: [], series: [{ at: '2026-03-01', amount: 10 }] });
    const r = await p;
    expect(r.series).toHaveLength(12);
    expect(r.series[2].amount).toBe(10);
    expect(r.noShowRate).toBeNull();
  });

  it('maps receivables and overdue to patient references', async () => {
    const a = api.receivables(), b = api.overdue();
    ctl.expectOne((r) => r.url.endsWith('/reports/receivables')).flush({ total: 90, owing: 2, top: [{ patientId: 'p1', fullName: 'Amal', due: 60 }] });
    ctl.expectOne((r) => r.url.endsWith('/reports/overdue')).flush({ count: 1, total: 30, top: [{ patientId: 'p2', fullName: 'Omar', number: 'F-1', dueOn: '2026-11-01', remaining: 30 }] });
    expect((await a).top[0]).toEqual({ patient: { id: 'p1', fullName: 'Amal' }, due: 60 });
    expect((await b).top[0].patient.id).toBe('p2');
  });
});
