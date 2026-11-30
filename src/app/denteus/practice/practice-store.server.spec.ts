import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from '../../core/api/api-config';
import { apiInterceptor } from '../../core/api/api.interceptor';
import { ApiSession } from '../../core/api/api-session.service';
import { PracticeStore } from './practice-store.service';

const R = 'https://api.example.test/v1';
const empty = { items: [], nextCursor: null };

describe('PracticeStore with the server (unit, mock HTTP)', () => {
  let store: PracticeStore, ctl: HttpTestingController;
  const tick = () => new Promise((r) => setTimeout(r));
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    vi.spyOn(TestBed.inject(ApiSession), 'can').mockReturnValue(true);
    store = TestBed.inject(PracticeStore); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());

  const open = async (stock: object[] = []) => {
    const init = store.init();
    ctl.expectOne((r) => r.url === `${R}/practice/expenses`).flush({ items: [{ id: 'e1', day: '2026-11-02', label: 'Rent', amount: 5000, category: 'rent' }], nextCursor: null });
    ctl.expectOne((r) => r.url === `${R}/practice/stock`).flush({ items: stock, nextCursor: null });
    ctl.expectOne((r) => r.url === `${R}/practice/lab`).flush(empty); ctl.expectOne((r) => r.url === `${R}/tasks`).flush(empty);
    ctl.expectOne((r) => r.url === `${R}/practice/implants`).flush(empty); ctl.expectOne((r) => r.url === `${R}/practice/sterilization`).flush(empty);
    ctl.expectOne((r) => r.url === `${R}/practice/equipment`).flush(empty);
    await init;
  };

  it('reads the lists in bounded pages, expenses over a date range', async () => {
    await open();
    expect(store.expenses()).toEqual([{ id: 'e1', day: '2026-11-02', label: 'Rent', amount: 5000, category: 'rent' }]);
    expect(store.loaded()).toBe(true);
  });

  it('sends a new expense with its own id, then reads the list again', async () => {
    await open();
    store.changeExpenses((l) => [...l, { id: '11111111-1111-4111-8111-111111111111', day: '2026-11-05', label: 'Gloves', amount: 80, category: 'supplies' }]);
    expect(store.expenses().length).toBe(2); await tick();
    const post = ctl.expectOne((r) => r.method === 'POST' && r.url === `${R}/practice/expenses`);
    expect(post.request.body).toEqual({ id: '11111111-1111-4111-8111-111111111111', day: '2026-11-05', label: 'Gloves', amount: 80, category: 'supplies' }); post.flush({ id: 'x' }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((r) => r.method === 'GET' && r.url === `${R}/practice/expenses`).flush({ items: [{ id: 'e1', day: '2026-11-02', label: 'Rent', amount: 5000 }], nextCursor: null }); await tick();
    expect(store.expenses().map((e) => e.id)).toEqual(['e1']); // what the screen shows is what the server holds
  });

  it('records a stock movement through the ledger endpoint and never sends the quantity as an edit', async () => {
    await open([{ id: 's1', name: 'Gloves', qty: 5, min: 2 }]);
    const r = store.moveStock('s1', { kind: 'out', amount: 2, day: '2026-11-05', by: 'x' }); expect(r?.ok).toBe(true); expect(store.stock()[0].qty).toBe(3); await tick();
    const m = ctl.expectOne((q) => q.method === 'POST' && q.url === `${R}/practice/stock/s1/moves`); expect(m.request.body).toEqual({ kind: 'out', amount: 2, day: '2026-11-05' }); m.flush({ qty: 3 }); await tick();
    ctl.expectOne((q) => q.method === 'GET' && q.url === `${R}/practice/stock/s1/moves`).flush({ items: [{ id: 'm1', day: '2026-11-05', kind: 'out', change: -2, after: 3 }], nextCursor: null }); await tick();
    ctl.expectOne((q) => q.method === 'GET' && q.url === `${R}/practice/stock`).flush({ items: [{ id: 's1', name: 'Gloves', qty: 3, min: 2 }], nextCursor: null }); await tick();
    expect(store.stockMoves().map((x) => x.id)).toEqual(['m1']);
    expect(store.moveStock('s1', { kind: 'out', amount: 9, day: '2026-11-05', by: 'x' })).toMatchObject({ ok: false, error: 'insufficient' }); // refused before any request
  });

  it('a lab status change is sent with its reason', async () => {
    await open();
    store.changeLab(() => [{ id: 'l1', patientId: 'p', work: 'Crown', lab: 'L', due: '2026-12-01', status: 'sent', history: [] }]); await tick();
    ctl.expectOne((q) => q.method === 'POST' && q.url === `${R}/practice/lab`).flush({ id: 'l1' }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((q) => q.method === 'GET' && q.url === `${R}/practice/lab`).flush({ items: [{ id: 'l1', patientId: 'p', work: 'Crown', lab: 'L', due: '2026-12-01', status: 'sent' }], nextCursor: null }); await tick();
    store.changeLab((l) => l.map((o) => ({ ...o, status: 'remake' as const, history: [{ day: '2026-11-06', status: 'remake' as const, by: 'x', note: 'bad fit' }] }))); await tick();
    const s = ctl.expectOne((q) => q.method === 'POST' && q.url === `${R}/practice/lab/l1/status`); expect(s.request.body).toEqual({ status: 'remake', day: '2026-11-06', note: 'bad fit' }); s.flush(null, { status: 204, statusText: 'No Content' }); await tick();
    ctl.expectOne((q) => q.method === 'GET' && q.url === `${R}/practice/lab`).flush(empty); await tick();
  });
});
