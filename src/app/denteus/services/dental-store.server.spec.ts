import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_CONFIG } from '../../core/api/api-config';
import { apiInterceptor } from '../../core/api/api.interceptor';
import { AuthService } from '../../core/auth/auth.service';
import { ApiSession } from '../../core/api/api-session.service';
import { DentalStore } from './dental-store.service';

const API = 'https://api.example.test/v1/patients';

describe('DentalStore patients in server mode (unit, mock HTTP)', () => {
  let store: DentalStore, ctl: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [{ provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting()] });
    vi.spyOn(TestBed.inject(AuthService), 'can').mockReturnValue(true);
    store = TestBed.inject(DentalStore); ctl = TestBed.inject(HttpTestingController);
  });
  afterEach(() => ctl.verify());
  const tick = () => new Promise((r) => setTimeout(r));

  it('uses the server for patients, and asks for one page only', async () => {
    const p = store.loadPatients({ q: 'ann' });
    ctl.expectOne((r) => r.url === API && r.params.get('q') === 'ann').flush({ items: [{ id: 'a', fullName: 'Ann', phone: '06', number: 'P-0001' }], nextCursor: 'n' });
    expect((await p).nextCursor).toBe('n');
    expect(store.patients().map((x) => x.id)).toEqual(['a']);
  });

  it('adds with the id and number the server assigns, and does not add when the server refuses', async () => {
    const ok = store.addPatient({ fullName: ' Ann ', phone: '06' });
    const req = ctl.expectOne(API); expect(req.request.body.fullName).toBe('Ann'); req.flush({ id: 'id1', number: 'P-0007' });
    expect(await ok).toMatchObject({ id: 'id1', number: 'P-0007', fullName: 'Ann' });
    const bad = store.addPatient({ fullName: 'Bob', phone: '' }); const rejected = expect(bad).rejects.toBeTruthy();
    ctl.expectOne(API).flush({ error: { message: 'no' } }, { status: 400, statusText: 'Bad Request' });
    await rejected;
    expect(store.patients().map((x) => x.id)).toEqual(['id1']);
  });

  it('edits on the server first and keeps the cache unchanged when that fails', async () => {
    const add = store.addPatient({ fullName: 'Ann', phone: '06' }); ctl.expectOne(API).flush({ id: 'a', number: 'P-1' }); await add;
    const fail = expect(store.updatePatient('a', { fullName: 'Ann B', phone: '06' })).rejects.toBeTruthy();
    ctl.expectOne(`${API}/a`).flush({}, { status: 409, statusText: 'Conflict' }); await fail;
    expect(store.patientMap().get('a')?.fullName).toBe('Ann');
    const ok = store.updatePatient('a', { fullName: 'Ann B', phone: '06' }); ctl.expectOne(`${API}/a`).flush(null);
    expect((await ok)?.fullName).toBe('Ann B');
  });

  it('archives and restores through the server, then updates the cache', async () => {
    const add = store.addPatient({ fullName: 'Ann', phone: '06' }); ctl.expectOne(API).flush({ id: 'a', number: 'P-1' }); await add;
    const a = store.setArchived('a', true); ctl.expectOne(`${API}/a/archive`).flush(null); await a;
    expect(store.patientMap().get('a')?.archivedAt).toBeTruthy();
    const r = store.setArchived('a', false); ctl.expectOne(`${API}/a/unarchive`).flush(null); await r;
    expect(store.patientMap().get('a')?.archivedAt).toBeUndefined();
  });

  it('merges on the server, then drops the duplicate from the cache and re-reads the kept file', async () => {
    store.patients.set([{ id: 'keep', fullName: 'Ann', phone: '1' }, { id: 'drop', fullName: 'Ann', phone: '1' }]);
    const m = store.mergePatients('keep', 'drop');
    ctl.expectOne(`${API}/drop/merge`).flush(null); await tick();
    ctl.expectOne(`${API}/keep`).flush({ id: 'keep', fullName: 'Ann', phone: '1', notes: 'Merged' });
    expect(await m).toBe(true);
    expect(store.patients()).toEqual([{ id: 'keep', fullName: 'Ann', phone: '1', notes: 'Merged' }]);
  });

  it('keeps both files when the server refuses a merge', async () => {
    store.patients.set([{ id: 'keep', fullName: 'Ann', phone: '1' }, { id: 'drop', fullName: 'Ann', phone: '1' }]);
    const m = expect(store.mergePatients('keep', 'drop')).rejects.toBeTruthy();
    ctl.expectOne(`${API}/drop/merge`).flush({ error: { message: 'blocked' } }, { status: 409, statusText: 'Conflict' }); await m;
    expect(store.patients()).toHaveLength(2);
  });

  it('opens a profile that is not cached by fetching that one record; a missing one reports false', async () => {
    const ok = store.ensurePatient('x'); ctl.expectOne(`${API}/x`).flush({ id: 'x', fullName: 'X', phone: null }); expect(await ok).toBe(true);
    expect(store.patientMap().get('x')?.fullName).toBe('X');
    expect(await store.ensurePatient('x')).toBe(true); // cached: no second request
    const gone = store.ensurePatient('y'); ctl.expectOne(`${API}/y`).flush({}, { status: 404, statusText: 'Not Found' }); expect(await gone).toBe(false);
  });
});

describe('DentalStore clinic and appointments in server mode (unit, mock HTTP)', () => {
  const ROOT = 'https://api.example.test/v1';
  let store: DentalStore, ctl: HttpTestingController;
  const ME = { id: 's', clinicId: 'clinic-1', name: 'Dr Amal', role: 'owner', permissions: ['appointments.create', 'appointments.edit', 'settings.edit', 'profile.edit', 'patients.manage'] };
  const tick = () => new Promise((r) => setTimeout(r));
  const iso = (h: number, m = 0) => new Date(Date.UTC(2026, 10, 24, h, m)).toISOString();

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [
      { provide: API_CONFIG, useValue: { url: 'https://api.example.test' } }, provideHttpClient(withInterceptors([apiInterceptor])), provideHttpClientTesting(),
    ] });
    ctl = TestBed.inject(HttpTestingController);
    const session = TestBed.inject(ApiSession);
    const signedIn = session.refresh(); ctl.expectOne(`${ROOT}/auth/me`).flush(ME); await signedIn;
    store = TestBed.inject(DentalStore);
    const loading = store.init();
    await tick();
    ctl.expectOne(`${ROOT}/clinic`).flush({ name: 'Smile', timezone: 'Africa/Casablanca', currency: 'MAD', settings: { city: 'Rabat', phone: '0537' }, version: 3 });
    ctl.expectOne(`${ROOT}/clinic/profile`).flush({ profile: { state: 'published', slug: 'smile' }, version: 2 });
    ctl.expectOne((r) => r.url === `${ROOT}/clinic/closures`).flush({ items: [{ id: 'cl1', from: '2026-12-25', to: '2026-12-25', reason: 'Holiday' }] });
    ctl.expectOne(`${ROOT}/dentists`).flush({ items: [{ id: 'd1', name: 'Dr A', specialty: null, color: null, phone: null }] });
    ctl.expectOne(`${ROOT}/chairs`).flush({ items: [{ id: 'c1', name: 'Chair 1', color: null }] });
    await new Promise((r) => setTimeout(r));
    ctl.expectOne(`${ROOT}/catalog`).flush({ items: [] });
    await loading;
    TestBed.inject(AuthService); vi.spyOn(TestBed.inject(AuthService), 'can').mockReturnValue(true);
  });
  afterEach(() => ctl.verify());

  it('builds the one clinic from the server documents and keeps nothing in the browser', () => {
    const l = store.locations()[0];
    expect(l).toMatchObject({ id: 'clinic-1', name: 'Smile', timezone: 'Africa/Casablanca', currency: 'MAD', city: 'Rabat', code: 'MAIN' });
    expect(l.profile).toMatchObject({ state: 'published', slug: 'smile', closures: [{ from: '2026-12-25', to: '2026-12-25', reason: 'Holiday' }] });
    expect(store.dentists()).toEqual([{ id: 'd1', name: 'Dr A', specialty: '', color: '#2563eb' }]);
    expect(store.chairs()).toEqual([{ id: 'c1', name: 'Chair 1' }]);
    expect(store.patients()).toEqual([]); expect(store.appointments()).toEqual([]); expect(store.loaded()).toBe(true);
  });

  it('saves settings with the version it read, then the profile and closures; a refused save keeps the screen as it was', async () => {
    const before = store.locations();
    const bad = expect(store.saveLocations([{ ...before[0], phone: '0600' }])).rejects.toBeTruthy();
    const put = ctl.expectOne(`${ROOT}/clinic`); expect(put.request.method).toBe('PUT'); expect(put.request.body.expectedVersion).toBe(3); expect(put.request.body.settings.phone).toBe('0600');
    put.flush({ error: { code: 'stale', message: 'changed' } }, { status: 409, statusText: 'Conflict' }); await bad;
    expect(store.locations()).toBe(before);

    const next = { ...before[0], phone: '0600', profile: { ...before[0].profile!, intro: 'Hi', closures: [{ from: '2026-12-31', to: '2026-12-31' }] } };
    const ok = store.saveLocations([next]);
    ctl.expectOne(`${ROOT}/clinic`).flush({ version: 4 }); await tick();
    const prof = ctl.expectOne(`${ROOT}/clinic/profile`); expect(prof.request.body.expectedVersion).toBe(2); expect(prof.request.body.profile).not.toHaveProperty('closures'); prof.flush({ version: 3 }); await tick();
    ctl.expectOne(`${ROOT}/clinic/closures/cl1`).flush(null); await tick();
    const added = ctl.expectOne(`${ROOT}/clinic/closures`); expect(added.request.body).toEqual({ from: '2026-12-31', to: '2026-12-31' }); added.flush({ id: 'cl2' });
    await ok; expect(store.locations()[0].phone).toBe('0600');
  });

  it('creates new dentists (taking the server id), edits changed ones and archives removed ones', async () => {
    const done = store.saveResources([{ id: 'd1', name: 'Dr A', specialty: 'Ortho', color: '#2563eb' }, { id: 'tmp', name: 'Dr New', specialty: '', color: '#111111' }], []);
    await tick();
    const patch = ctl.expectOne(`${ROOT}/dentists/d1`); expect(patch.request.method).toBe('PATCH'); expect(patch.request.body.specialty).toBe('Ortho'); patch.flush(null); await tick();
    ctl.expectOne(`${ROOT}/dentists`).flush({ id: 'srv-2' }); await tick();
    ctl.expectOne(`${ROOT}/chairs/c1/archive`).flush(null); await done;
    expect(store.dentists().map((d) => d.id)).toEqual(['d1', 'srv-2']); expect(store.chairs()).toEqual([]);
  });

  it('loads only the dates asked for and replaces that window (a cancelled visit disappears)', async () => {
    const apptDto = (id: string, h: number) => ({ id, patientId: 'p1', dentistId: 'd1', chairId: 'c1', type: 'checkup', status: 'scheduled', startAt: iso(h), endAt: iso(h, 30), version: 1 });
    const first = store.loadAppointments(new Date(iso(0)), new Date(iso(23)));
    const r = ctl.expectOne((x) => x.url === `${ROOT}/appointments`); expect(r.request.params.get('limit')).toBe('100'); r.flush({ items: [apptDto('a1', 9), apptDto('a2', 10)], nextCursor: null }); await first;
    expect(store.appointments().map((a) => a.id)).toEqual(['a1', 'a2']);
    const again = store.loadAppointments(new Date(iso(0)), new Date(iso(23)));
    ctl.expectOne((x) => x.url === `${ROOT}/appointments`).flush({ items: [apptDto('a1', 9)], nextCursor: null }); await again;
    expect(store.appointments().map((a) => a.id)).toEqual(['a1']);
  });

  const seed = () => store.appointments.set([{ id: 'a1', patientId: 'p1', dentistId: 'd1', chairId: 'c1', type: 'checkup', status: 'scheduled', start: new Date(iso(9)), end: new Date(iso(9, 30)), version: 4, createdAt: new Date(), createdBy: '', history: [], scheduleHistory: [] }]);

  it('books through the server; a taken slot comes back as a conflict and nothing is added', async () => {
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1' }]);
    const draft = { patientId: 'p1', dentistId: 'd1', chairId: 'c1', type: 'checkup' as const, status: 'scheduled' as const, start: new Date(new Date(Date.now() + 7 * 864e5).setHours(10, 0, 0, 0)), durationMin: 30, reason: '', note: '' };
    const lost = store.createAppointment(draft); await tick();
    ctl.expectOne(`${ROOT}/appointments`).flush({ error: { code: 'slot_taken', message: 'That time is no longer free' } }, { status: 409, statusText: 'Conflict' });
    const r = await lost; expect(r.ok).toBe(false); if (!r.ok) { expect(r.code).toBe('conflict'); expect(r.message).toBe('That time is no longer free'); }
    expect(store.appointments()).toEqual([]);
    const won = store.createAppointment(draft); await tick();
    ctl.expectOne(`${ROOT}/appointments`).flush({ id: 'new1' }, { status: 201, statusText: 'Created' });
    const ok = await won; expect(ok.ok && ok.value).toMatchObject({ id: 'new1', version: 1 });
  });

  it('moves with the version it holds and keeps the new one; a stale version is a conflict and nothing moves', async () => {
    seed();
    const stale = store.reschedule('a1', { start: new Date(iso(11)), end: new Date(iso(11, 30)) }); await tick();
    const req = ctl.expectOne(`${ROOT}/appointments/a1/reschedule`); expect(req.request.body).toMatchObject({ version: 4, dentistId: 'd1', chairId: 'c1' });
    req.flush({ error: { code: 'stale', message: 'The appointment changed' } }, { status: 409, statusText: 'Conflict' });
    expect((await stale).ok).toBe(false); expect(store.appointments()[0].start.toISOString()).toBe(iso(9));
    const ok = store.reschedule('a1', { start: new Date(iso(11)), end: new Date(iso(11, 30)) }); await tick();
    ctl.expectOne(`${ROOT}/appointments/a1/reschedule`).flush({ version: 5 });
    expect((await ok).ok).toBe(true); expect(store.appointments()[0]).toMatchObject({ version: 5 }); expect(store.appointments()[0].start.toISOString()).toBe(iso(11));
  });

  it('changes status through the server and edits reason/note without moving', async () => {
    seed();
    const t = store.transition('a1', 'confirmed'); await tick();
    const s = ctl.expectOne(`${ROOT}/appointments/a1/status`); expect(s.request.body).toEqual({ status: 'confirmed', version: 4 }); s.flush({ version: 5 });
    expect((await t).ok).toBe(true); expect(store.appointments()[0]).toMatchObject({ status: 'confirmed', version: 5 });
    const e = store.updateAppointment('a1', { id: 'a1', patientId: 'p1', dentistId: 'd1', chairId: 'c1', type: 'checkup', status: 'confirmed', start: new Date(iso(9)), durationMin: 30, reason: 'pain', note: '' }); await tick();
    const p = ctl.expectOne(`${ROOT}/appointments/a1`); expect(p.request.method).toBe('PATCH'); expect(p.request.body).toMatchObject({ version: 5, reason: 'pain' }); p.flush({ version: 6 });
    expect((await e).ok).toBe(true); expect(store.appointments()[0]).toMatchObject({ reason: 'pain', version: 6 });
  });

  it('puts a patient on and off the waiting list through the server, and reads the list as the server has it', async () => {
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1' }]);
    const on = store.setWaiting('p1', true); ctl.expectOne(`${ROOT}/patients/p1/waiting`).flush(null); await on;
    expect(store.patientMap().get('p1')?.waiting?.since).toBeTruthy();
    const load = store.loadWaiting(); const r = ctl.expectOne((x) => x.url === `${ROOT}/waiting`); expect(r.request.params.get('limit')).toBe('100');
    r.flush({ items: [{ patientId: 'p2', number: 'P-2', fullName: 'Bo', since: '2026-11-24T08:00:00.000Z' }], nextCursor: null }); await load;
    expect(store.patientMap().get('p1')?.waiting).toBeUndefined(); expect(store.patientMap().get('p2')?.waiting?.since).toBe('2026-11-24T08:00:00.000Z');
    const off = store.setWaiting('p2', false); ctl.expectOne(`${ROOT}/patients/p2/waiting`).flush(null); await off;
    expect(store.patientMap().get('p2')?.waiting).toBeUndefined();
  });

  /* ---- S4: clinical sections of one patient file ---- */
  const P = `${ROOT}/patients/p1`;
  const chartDto = { version: '2.22', globals: { a: true }, teeth: { '11': { status: 'ok' } } };
  const revsDto = { teeth: { '11': 2 }, plan: {}, globals: 1, case: 0 };
  const openFile = async (opts: { chart?: boolean; exams?: unknown[] } = {}) => {
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1' }]);
    const loading = store.loadPatientFile('p1'); await tick();
    ctl.expectOne(`${P}/medical`).flush({ conditions: ['asthma'], allergies: 'penicillin', medications: '', legacyMatched: ['x'], version: 5 });
    ctl.expectOne(`${P}/chart`).flush(opts.chart === false ? { chart: null } : { chart: chartDto, revs: revsDto });
    ctl.expectOne((r) => r.url === `${P}/plan`).flush({ items: [{ id: 'i1', procedure: 'filling', price: '300.00', status: 'planned', tooth: '11', currency: 'MAD' }], nextCursor: null });
    const ex = ctl.match((r) => r.url === `${P}/exams`);
    expect(ex.map((r) => r.request.params.get('order')).sort()).toEqual(['asc', 'desc']);
    for (const r of ex) r.flush({ items: r.request.params.get('order') === 'asc' ? (opts.exams ?? []).slice(0, 1) : (opts.exams ?? []), nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/invoices`).flush({ items: [], nextCursor: null }); ctl.expectOne((r) => r.url === `${P}/payments`).flush({ items: [], nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/letters`).flush({ items: [{ id: 'l1', at: '2026-11-02T09:00:00Z', kind: 'certificate', restDays: 2, text: 't' }], nextCursor: null });
    const rx = ctl.expectOne((r) => r.url === `${P}/prescriptions`); expect(rx.request.params.get('full')).toBe('1'); rx.flush({ items: [{ id: 'rx1', status: 'draft', version: 1, createdAt: 'a', updatedAt: 'a', items: [] }] });
    ctl.expectOne(`${P}/allergies`).flush({ items: [{ id: 'al1', allergyId: 'd1', label: 'Penicillin', active: true, createdAt: 'c', history: [] }] });
    ctl.expectOne(`${P}/medications`).flush({ items: [] });
    ctl.expectOne((r) => r.url === `${P}/messages`).flush({ items: [{ id: 'ms2', at: '2026-11-06T09:00:00Z', kind: 'recall', text: 'b', status: 'sent' }, { id: 'ms1', at: '2026-11-05T09:00:00Z', kind: 'balance', text: 'a', status: 'prepared' }], nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/insurances`).flush({ items: [{ id: 'in1', providerId: 'ins-a', providerName: 'Insurer A', number: '123', addedAt: 'a' }] });
    ctl.expectOne((r) => r.url === `${P}/visits`).flush({ items: [{ id: 'vn1', at: '2026-11-03T09:00:00Z', complaint: 'Pain', prescription: [] }], nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/proposals`).flush({ items: [{ id: 'q1', version: 2, at: '2026-11-04T09:00:00Z', lines: [{ name: 'Crown', price: 300 }], total: 300, status: 'proposed' }], nextBefore: null });
    await loading;
  };

  it('opens a file by reading its own sections only: medical, chart, plan (one page), newest and first exam', async () => {
    await openFile({ exams: [{ id: 'e1', at: '2026-11-01T12:00:00Z', note: 'n', chart: chartDto, voidedAt: null }] });
    const p = store.patientMap().get('p1')!;
    expect(p.medical).toEqual({ conditions: ['asthma'], allergies: 'penicillin', legacyMatched: ['x'] });
    expect(p.odontogram).toEqual(chartDto); expect(p.plan).toEqual([{ id: 'i1', procedure: 'filling', price: 300, status: 'planned', tooth: '11' }]);
    expect(p.examinations).toEqual([{ id: 'e1', patientId: 'p1', date: '2026-11-01', note: 'n', chart: chartDto }]);
    expect(p.letters?.map((l) => l.id)).toEqual(['l1']); expect(p.prescriptions?.[0]).toMatchObject({ id: 'rx1', version: 1 }); expect(p.patientAllergies?.[0].label).toBe('Penicillin'); expect(p.patientMedications).toEqual([]); expect(p.insurances?.[0]).toMatchObject({ id: 'in1', providerName: 'Insurer A' }); expect(p.messages?.map((m) => m.id)).toEqual(['ms1', 'ms2']);
    expect(p.visits?.[0]).toEqual({ id: 'vn1', at: '2026-11-03T09:00:00Z', complaint: 'Pain' }); expect(p.proposals?.[0]).toMatchObject({ id: 'q1', version: 2, total: 300, status: 'proposed' });
  });

  it('quotes: a new quote is sent as lines only and an answer to the open one is sent, then the list is re-read', async () => {
    await openFile();
    const add = store.changeProposals('p1', (l) => [...l, { id: 'tmp', version: 3, at: 'x', lines: [{ name: 'Scaling', price: 150 }], total: 150, status: 'proposed' }]); await tick();
    const post = ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/proposals`); expect(post.request.body).toEqual({ lines: [{ name: 'Scaling', price: 150 }] }); post.flush({ id: 'q2', version: 3 }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((r) => r.url === `${P}/visits`).flush({ items: [], nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/proposals`).flush({ items: [{ id: 'q2', version: 3, at: 'a', lines: [{ name: 'Scaling', price: 150 }], total: 150, status: 'proposed' }, { id: 'q1', version: 2, at: 'a', lines: [], total: 300, status: 'superseded' }], nextBefore: null }); await add;
    expect(store.patientMap().get('p1')?.proposals?.map((q) => q.status)).toEqual(['proposed', 'superseded']);
    const ans = store.changeProposals('p1', (l) => l.map((q) => (q.id === 'q2' ? { ...q, status: 'accepted' as const } : q))); await tick();
    const d = ctl.expectOne(`${ROOT}/proposals/q2/decide`); expect(d.request.body).toEqual({ status: 'accepted' }); d.flush(null); await tick();
    ctl.expectOne((r) => r.url === `${P}/visits`).flush({ items: [], nextCursor: null }); ctl.expectOne((r) => r.url === `${P}/proposals`).flush({ items: [], nextBefore: null }); await ans;
  });

  it('a prepared message and a consent answer go to the server; the message list is then read again', async () => {
    await openFile();
    store.logMessage('p1', 'recall', 'Hello'); await tick();
    const m = ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/messages`); expect(m.request.body).toEqual({ kind: 'recall', text: 'Hello' }); m.flush({ id: 'm9' }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((r) => r.method === 'GET' && r.url === `${P}/messages`).flush({ items: [], nextCursor: null }); await tick();
    store.setWhatsappConsent('p1', 'declined'); await tick();
    const c = ctl.expectOne((r) => r.method === 'PATCH' && r.url === `${ROOT}/patients/p1`); expect(c.request.body).toEqual({ whatsappConsent: 'declined' }); c.flush(null); await tick();
    expect(store.patientMap().get('p1')?.whatsappConsent).toBe('declined');
  });

  it('price list: the first save writes every entry; later saves send only what changed or was dropped', async () => {
    const R = 'https://api.example.test/v1/catalog';
    const first = store.saveCatalog([{ id: 'filling', price: 200 }, { id: 'crown', price: 900, name: 'Crown' }]); await tick();
    const f = ctl.expectOne((r) => r.method === 'PUT' && r.url === `${R}/filling`); expect(f.request.body).toEqual({ price: 200 }); f.flush(null); await tick();
    const c = ctl.expectOne((r) => r.method === 'PUT' && r.url === `${R}/crown`); expect(c.request.body).toEqual({ price: 900, name: 'Crown' }); c.flush(null); await tick();
    ctl.expectOne((r) => r.method === 'GET' && r.url === R).flush({ items: [{ id: 'filling', price: 200 }, { id: 'crown', price: 900, name: 'Crown' }] }); await first;
    const next = store.saveCatalog([{ id: 'crown', price: 950, name: 'Crown' }]); await tick();
    ctl.expectOne((r) => r.method === 'PUT' && r.url === `${R}/crown`).flush(null); await tick();
    ctl.expectOne((r) => r.method === 'DELETE' && r.url === `${R}/filling`).flush(null); await tick();
    ctl.expectOne((r) => r.method === 'GET' && r.url === R).flush({ items: [{ id: 'crown', price: 950, name: 'Crown' }] }); await next;
    expect(store.catalog()).toEqual([{ id: 'crown', price: 950, name: 'Crown' }]);
  });

  it('saves a patient edit with the medical version it read, keeping the matched text the form does not show', async () => {
    await openFile();
    const done = store.updatePatient('p1', { fullName: 'Ann', phone: '1', medical: { conditions: ['asthma', 'diabetes'], allergies: 'penicillin' } }); await tick();
    ctl.expectOne(`${ROOT}/patients/p1`).flush(null); await tick();
    const m = ctl.expectOne(`${P}/medical`); expect(m.request.method).toBe('PUT');
    expect(m.request.body).toEqual({ expectedVersion: 5, conditions: ['asthma', 'diabetes'], allergies: 'penicillin', medications: '', legacyMatched: ['x'] });
    m.flush({ version: 6 }); await done;
    expect(store.patientMap().get('p1')?.medical?.conditions).toEqual(['asthma', 'diabetes']);
  });

  it('does not touch the medical record when only other fields changed', async () => {
    await openFile();
    const done = store.updatePatient('p1', { fullName: 'Ann B', phone: '1', medical: { conditions: ['asthma'], allergies: 'penicillin' } }); await tick();
    ctl.expectOne(`${ROOT}/patients/p1`).flush(null); await done; // no PUT /medical: ctl.verify() would fail otherwise
  });

  it('keeps a plan change made while the patient edit was saving', async () => {
    await openFile();
    const done = store.updatePatient('p1', { fullName: 'Ann B', phone: '1', medical: { conditions: ['asthma'], allergies: 'penicillin' } }); await tick();
    (store as unknown as { patients: { update: (f: (l: { id: string }[]) => unknown[]) => void } }).patients.update((l) => l.map((p) => (p.id === 'p1' ? { ...p, plan: [{ id: 'during-save' }] } : p)));
    ctl.expectOne(`${ROOT}/patients/p1`).flush(null); await done;
    expect(store.patientMap().get('p1')?.plan?.map((i) => i.id)).toEqual(['during-save']);
  });

  it('keeps the matched text as it is after the save, not as it was before', async () => {
    await openFile();
    const done = store.updatePatient('p1', { fullName: 'Ann', phone: '1', medical: { conditions: ['asthma', 'diabetes'], allergies: 'penicillin' } }); await tick();
    (store as unknown as { patients: { update: (f: (l: { id: string; medical?: object }[]) => unknown[]) => void } }).patients.update((l) => l.map((p) => (p.id === 'p1' ? { ...p, medical: { ...p.medical, legacyMatched: ['y'] } } : p)));
    ctl.expectOne(`${ROOT}/patients/p1`).flush(null); await tick();
    const m = ctl.expectOne(`${P}/medical`); expect(m.request.body.legacyMatched).toEqual(['y']);
    m.flush({ version: 6 }); await done;
    expect(store.patientMap().get('p1')?.medical?.legacyMatched).toEqual(['y']);
  });

  it('tells the caller when a photo could not be saved, and shows the error', async () => {
    await openFile();
    const bad = { toBlob: (cb: (b: Blob | null) => void) => cb(null) } as unknown as HTMLCanvasElement;
    await expect(store.setPhotoImage('p1', bad)).rejects.toThrow('The picture could not be prepared.');
    expect(store.persistenceError()).toBe('Something went wrong.'); // the store's generic text for a non-API error
  });

  const work = (done = true) => ({ patientId: 'p1', items: [{ id: 'tmp', procedure: 'filling', price: 400, status: done ? 'done' as const : 'planned' as const, tooth: '16', date: '2026-11-20' }], before: chartDto as Record<string, unknown>, after: { ...chartDto, teeth: { '11': { status: 'ok' }, '16': { status: 'filling' } } } as Record<string, unknown>, date: '2026-11-20', name: 'Filling', baselineNote: 'Baseline' });

  it('records work in order: the plan item, then (the chart changed) the baseline exam, the changed tooth only, and the exam', async () => {
    await openFile();
    const rec = store.recordProcedure(work()); await tick();
    const plan = ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/plan`); expect(plan.request.body).toMatchObject({ status: 'done', date: '2026-11-20', tooth: '16', price: '400.00' }); plan.flush({ id: 'srv-i' }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/exams`).flush({ id: 'base' }, { status: 201, statusText: 'Created' }); await tick();
    const patch = ctl.expectOne((r) => r.method === 'PATCH' && r.url === `${P}/chart`);
    expect(patch.request.body.changes).toEqual([{ scope: 'teeth', tooth: '16', expectedRev: 0, replace: { status: 'filling' } }]); // one tooth, not the chart
    patch.flush({ revs: [{ scope: 'teeth', tooth: '16', rev: 1 }] }); await tick();
    const exam = ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/exams`); expect(exam.request.body.note).toBe('Filling'); exam.flush({ id: 'e2' }, { status: 201, statusText: 'Created' });
    expect(await rec).toEqual({});
    const p = store.patientMap().get('p1')!;
    expect(p.plan?.map((i) => i.id)).toEqual(['i1', 'srv-i']); expect(p.examinations?.map((e) => e.id)).toEqual(['base', 'e2']);
    expect((p.odontogram as { teeth: Record<string, unknown> }).teeth['16']).toEqual({ status: 'filling' });
  });

  it('a procedure that does not change the chart saves only its plan item: no chart, no exam, no revision', async () => {
    await openFile({ chart: false });
    const w = work(); const rec = store.recordProcedure({ ...w, after: w.before }); await tick();
    ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/plan`).flush({ id: 'srv-i' }, { status: 201, statusText: 'Created' });
    expect(await rec).toEqual({}); // ctl.verify() fails if a chart or exam request was made
  });

  it('when the chart cannot be saved the procedure still is, and the chart error is returned for the screen to show', async () => {
    await openFile({ exams: [{ id: 'e0', at: '2026-11-01T12:00:00Z', chart: chartDto }] });
    const rec = store.recordProcedure(work()); await tick();
    ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/plan`).flush({ id: 'srv-i' }, { status: 201, statusText: 'Created' }); await tick();
    ctl.expectOne((r) => r.method === 'PATCH' && r.url === `${P}/chart`).flush({ error: { code: 'stale', message: 'Tooth 16 was changed by someone else' } }, { status: 409, statusText: 'Conflict' }); await tick();
    ctl.expectOne((r) => r.method === 'GET' && r.url === `${P}/chart`).flush({ chart: chartDto, revs: revsDto });
    expect((await rec).chartError).toContain('changed by someone else');
    expect(store.patientMap().get('p1')?.plan?.map((i) => i.id)).toContain('srv-i'); // the procedure is saved
  });

  it('plan: new items are created (server id), edits and "done" are sent, removals deleted; a refusal re-reads the plan', async () => {
    await openFile();
    const sync = store.changePlan('p1', (plan) => [{ ...plan[0], price: 350 }, { id: 'tmp', procedure: 'scaling', price: 150, status: 'planned' }]);
    await tick();
    const edit = ctl.expectOne(`${ROOT}/plan/i1`); expect(edit.request.method).toBe('PATCH'); expect(edit.request.body.price).toBe('350.00'); edit.flush(null); await tick();
    const add = ctl.expectOne((r) => r.method === 'POST' && r.url === `${P}/plan`); expect(add.request.body.price).toBe('150.00'); add.flush({ id: 'srv-2' }, { status: 201, statusText: 'Created' });
    await sync; expect(store.patientMap().get('p1')?.plan?.map((i) => i.id)).toEqual(['i1', 'srv-2']);
    const gone = store.changePlan('p1', () => []); await tick();
    ctl.expectOne(`${ROOT}/plan/i1`).flush({ error: { code: 'item_done', message: 'A completed treatment cannot be changed' } }, { status: 409, statusText: 'Conflict' }); await tick();
    ctl.expectOne((r) => r.url === `${P}/plan`).flush({ items: [{ id: 'i1', procedure: 'filling', price: '350.00', status: 'done', currency: 'MAD' }], nextCursor: null });
    await gone; expect(store.patientMap().get('p1')?.plan?.[0].status).toBe('done'); expect(store.persistenceError()).toBe('A completed treatment cannot be changed');
  });

  /* ---- S5: billing ---- */
  const invDto = (o: Record<string, unknown> = {}) => ({ id: 'v1', patientId: 'p1', kind: 'invoice', number: 'FA-2026-0001', issuedAt: '2026-11-20T10:00:00.000Z', dueOn: null, total: '400.00', currency: 'MAD', cancelsId: null, cancelledAt: null, cancelReason: null, lines: [{ itemId: 'i1', label: 'Filling', where: '16', price: '400.00' }], ...o });
  const flushBilling = async (invoices: unknown[], payments: unknown[]) => {
    await tick();
    const inv = ctl.expectOne((r) => r.url === `${P}/invoices`); expect(inv.request.params.get('withLines')).toBe('true'); expect(inv.request.params.get('limit')).toBe('50'); inv.flush({ items: invoices, nextCursor: null });
    ctl.expectOne((r) => r.url === `${P}/payments`).flush({ items: payments, nextCursor: null });
  };

  it('reads invoices (with lines) and payments when billing is allowed, mapping money strings to numbers', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'can').mockReturnValue(true);
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1' }]);
    const load = store.loadBilling('p1'); await flushBilling([invDto()], [{ id: 'y1', patientId: 'p1', invoiceId: 'v1', amount: '150.00', method: 'cash', at: '2026-11-21T09:00:00.000Z', reference: null, note: null, payerType: null, payerId: null, currency: 'MAD', voidedAt: null, voidReason: null }]); await load;
    const p = store.patientMap().get('p1')!;
    expect(p.invoices).toEqual([{ id: 'v1', number: 'FA-2026-0001', kind: 'invoice', issuedAt: '2026-11-20T10:00:00.000Z', total: 400, currency: 'MAD', lines: [{ itemId: 'i1', label: 'Filling', price: 400, where: '16' }] }]);
    expect(p.payments).toEqual([{ id: 'y1', amount: 150, method: 'cash', at: '2026-11-21T09:00:00.000Z', currency: 'MAD', invoiceId: 'v1' }]);
  });

  it('issues an invoice, records and voids a payment, cancels and refunds through the API, then re-reads', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'can').mockReturnValue(true);
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1', invoices: [invDto() as never] }]);
    const lines = [{ itemId: 'i1', label: 'Filling', where: '16', price: 400 }];
    const issue = store.changeInvoices('p1', (l) => [...l, { id: 'local', number: 'FA-X', kind: 'invoice', issuedAt: 'x', lines, total: 400, dueOn: '2026-12-20' }]); await tick();
    const post = ctl.expectOne(`${P}/invoices`); expect(post.request.method).toBe('POST'); expect(post.request.body).toEqual({ lines: [{ itemId: 'i1', label: 'Filling', where: '16', price: '400.00' }], dueOn: '2026-12-20' });
    post.flush({ id: 's', number: 'FA-2026-0002' }, { status: 201, statusText: 'Created' }); await flushBilling([invDto()], []); await issue;

    const pay = store.changePayments('p1', (l) => [...l, { id: 'tmp', amount: 150, method: 'cash', at: '2026-11-21T09:00:00.000Z', invoiceId: 'v1' }]); await tick();
    const pr = ctl.expectOne(`${P}/payments`); expect(pr.request.body).toMatchObject({ amount: '150.00', method: 'cash', invoiceId: 'v1' }); pr.flush({ id: 'y1' }, { status: 201, statusText: 'Created' });
    await flushBilling([invDto()], [{ id: 'y1', invoiceId: 'v1', amount: '150.00', method: 'cash', at: '2026-11-21T09:00:00.000Z', currency: 'MAD' }]); await pay;

    const voided = store.changePayments('p1', (l) => l.map((x) => ({ ...x, voidedAt: '2026-11-22T00:00:00.000Z', voidReason: 'typo' }))); await tick();
    const vr = ctl.expectOne(`${ROOT}/payments/y1/void`); expect(vr.request.body).toEqual({ reason: 'typo' }); vr.flush(null, { status: 204, statusText: 'No Content' });
    await flushBilling([invDto()], []); await voided;

    const cancel = store.changeInvoices('p1', (l) => [...l.map((i) => ({ ...i, cancelledAt: 'x', cancelReason: 'error' })), { id: 'n', number: 'AV-X', kind: 'credit-note', issuedAt: 'x', lines: [], total: -400, cancelsId: 'v1' }]); await tick();
    const cr = ctl.expectOne(`${ROOT}/invoices/v1/cancel`); expect(cr.request.body).toEqual({ reason: 'error' }); cr.flush({ id: 'n1', number: 'AV-2026-0001' }, { status: 201, statusText: 'Created' });
    await flushBilling([invDto({ id: 'n1', kind: 'credit-note', number: 'AV-2026-0001', total: '-400.00', cancelsId: 'v1', refunds: [] }), invDto({ cancelledAt: 'x', cancelReason: 'error' })], []); await cancel;

    const refund = store.changeInvoices('p1', (l) => l.map((i) => (i.id === 'n1' ? { ...i, refunds: [{ id: 'r', amount: 100, method: 'cash', at: '2026-11-23T00:00:00.000Z' }] } : i))); await tick();
    const rr = ctl.expectOne(`${ROOT}/invoices/n1/refunds`); expect(rr.request.body).toMatchObject({ amount: '100.00', method: 'cash' }); rr.flush({ id: 'r1' }, { status: 201, statusText: 'Created' });
    await flushBilling([invDto({ id: 'n1', kind: 'credit-note', total: '-400.00', cancelsId: 'v1', refunds: [{ id: 'r1', amount: '100.00', method: 'cash', at: '2026-11-23T00:00:00.000Z', reference: null }] })], []); await refund;
    expect(store.patientMap().get('p1')?.invoices?.[0].refunds?.[0].amount).toBe(100);
  });

  it('shows the server refusal and re-reads when a payment is rejected', async () => {
    vi.spyOn(TestBed.inject(AuthService), 'can').mockReturnValue(true);
    store.patients.set([{ id: 'p1', fullName: 'Ann', phone: '1' }]);
    const pay = store.changePayments('p1', (l) => [...l, { id: 'tmp', amount: 150, method: 'cash', at: '2026-11-21T09:00:00.000Z' }]); await tick();
    ctl.expectOne(`${P}/payments`).flush({ error: { code: 'forbidden', message: 'Not allowed' } }, { status: 403, statusText: 'Forbidden' });
    await flushBilling([], []); await pay; expect(store.persistenceError()).toBe('Not allowed'); expect(store.patientMap().get('p1')?.payments).toEqual([]);
  });
});
