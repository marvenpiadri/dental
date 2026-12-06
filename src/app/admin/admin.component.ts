import { ChangeDetectionStrategy, Component, ElementRef, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { I18n, Key } from '../core/i18n/i18n.service';
import { ApiSession } from '../core/api/api-session.service';
import { apiMessage } from '../core/api/api.interceptor';
import { BuilderInput, BuilderOutput, ProfileBuilderComponent } from './profile-builder.component';
import { CatalogAdminComponent, CatalogEdit } from './catalog-admin.component';
import { CatalogItem, Prof, Selections } from './profile-builder-rules';

type Sub = 'active' | 'upcoming' | 'expired' | 'none';
import { credentialsPng } from './credentials-card';
interface Row { id: string; name: string; city: string | null; slug: string | null; state: string; ownerEmail: string | null; startsOn: string | null; endsOn: string | null; subscription: Sub; pending: boolean; phone: string | null }
interface Period { id: string; startsOn: string; endsOn: string; note: string | null }
interface Detail { id: string; name: string; timezone: string; ownerEmail: string | null; profile: Prof | null; version: number; selections: Selections; subscriptions: Period[] }

const PAGE = 25, STORE = 'dl-admin';
const STATES = ['draft', 'published', 'unpublished', 'closed'] as const;
const ZONES = ['Africa/Casablanca', 'Europe/Paris', 'UTC'] as const;
const range = (g: AbstractControl): ValidationErrors | null => { const s = g.get('startsOn')?.value as string, e = g.get('endsOn')?.value as string; return s && e && e < s ? { range: true } : null; };

/** The operator's console: only Dontalist's owner creates clinic accounts, public profiles and subscriptions. Clinics edit their own public details later from Setup. */
@Component({
  selector: 'den-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, ProfileBuilderComponent, CatalogAdminComponent],
  templateUrl: './admin.component.html',
  styleUrl: './admin.component.css',
})
export class AdminComponent {
  protected readonly t = inject(I18n).t;
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly enabled = this.api.enabled;
  protected readonly zones = ZONES;

  protected readonly token = signal(this.browser ? this.stored() : '');
  protected readonly unlocked = signal(false);
  protected readonly view = signal<'list' | 'form' | 'created' | 'catalog'>('list');
  protected readonly tab = signal<'account' | 'profile'>('profile');
  protected readonly catalog = signal<CatalogItem[]>([]);
  protected readonly slugTaken = signal(false);
  protected readonly editing = signal<Detail | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal(0);
  protected readonly offset = signal(0);
  protected readonly query = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal('');
  protected readonly note = signal('');
  protected readonly created = signal<{ id: string; email: string; password: string } | null>(null);
  protected readonly copied = signal(false);
  protected readonly submitted = signal(false);
  protected readonly last = computed(() => Math.min(this.total(), this.offset() + PAGE));

  /** Creating a clinic is minimal on purpose: the account and its subscription. The public profile is completed afterwards in the builder. */
  protected readonly form = this.fb.group({
    clinicName: ['', [Validators.required, Validators.maxLength(200)]],
    owner: this.fb.group({ name: ['', [Validators.required, Validators.maxLength(200)]], email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]] }),
    timezone: ['Africa/Casablanca'],
    subscription: this.fb.group({ startsOn: ['', Validators.required], endsOn: ['', Validators.required], note: ['', Validators.maxLength(500)] }, { validators: range }),
  });
  protected readonly period = this.fb.group({ startsOn: ['', Validators.required], endsOn: ['', Validators.required], note: ['', Validators.maxLength(500)] }, { validators: range });

  constructor() {
    if (this.browser && this.token()) void this.unlock();
  }

  private stored(): string { try { return sessionStorage.getItem(STORE) ?? ''; } catch { return ''; } }
  private remember(v: string): void { try { if (v) sessionStorage.setItem(STORE, v); else sessionStorage.removeItem(STORE); } catch { /* private mode: the token stays in memory only */ } }
  private call<T>(method: string, path: string, body?: unknown, params?: Record<string, string | number>): Promise<T> {
    return firstValueFrom(this.http.request<T>(method, this.api.url('/admin' + path), { body, params, headers: { 'x-dontalist-admin': this.token() } }));
  }
  private fail(e: unknown): void {
    const status = (e as { status?: number }).status;
    if (status === 401 || status === 404) { this.unlocked.set(false); this.remember(''); this.problem.set(this.t('admin.badToken')); } else this.problem.set(apiMessage(e));
  }

  protected setToken(v: string): void { this.token.set(v.trim()); }
  protected async unlock(): Promise<void> {
    this.busy.set(true); this.problem.set('');
    try { await this.load(0); this.unlocked.set(true); this.remember(this.token()); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  protected lock(): void { this.token.set(''); this.remember(''); this.unlocked.set(false); this.rows.set([]); this.view.set('list'); }

  protected async load(offset: number, q = this.query()): Promise<void> {
    const r = await this.call<{ total: number; items: Row[] }>('GET', '/clinics', undefined, { limit: PAGE, offset, ...(q ? { q } : {}) });
    this.rows.set(r.items); this.total.set(r.total); this.offset.set(offset); this.query.set(q);
  }
  protected async go(offset: number): Promise<void> { this.busy.set(true); try { await this.load(offset); } catch (e) { this.fail(e); } finally { this.busy.set(false); } }
  protected async search(q: string): Promise<void> { this.busy.set(true); try { await this.load(0, q.trim()); } catch (e) { this.fail(e); } finally { this.busy.set(false); } }

  protected openNew(): void {
    this.editing.set(null); this.problem.set(''); this.note.set(''); this.submitted.set(false);
    this.form.reset(); this.form.controls.owner.enable(); this.form.controls.subscription.enable();
    const y = new Date().toISOString().slice(0, 10), next = new Date(Date.parse(y) + 365 * 864e5 - 864e5).toISOString().slice(0, 10);
    this.form.controls.subscription.patchValue({ startsOn: y, endsOn: next });
    this.view.set('form');
  }
  protected async openEdit(id: string, tab: 'account' | 'profile' = 'profile'): Promise<void> {
    this.busy.set(true); this.problem.set(''); this.note.set(''); this.slugTaken.set(false);
    try {
      const [d, cat] = await Promise.all([this.call<Detail>('GET', '/clinics/' + id), this.catalog().length ? Promise.resolve(this.catalog()) : this.loadCatalog()]);
      this.catalog.set(cat); this.nameCtl.setValue(d.name); this.period.reset(); this.editing.set(d); this.tab.set(tab); this.view.set('form');
    } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  private async loadCatalog(): Promise<CatalogItem[]> { return (await this.call<{ items: CatalogItem[] }>('GET', '/catalog')).items; }
  protected readonly nameCtl = this.fb.control('', [Validators.required, Validators.maxLength(200)]);
  protected back(): void { this.view.set('list'); this.created.set(null); this.problem.set(''); void this.go(this.offset()); }
  protected readonly builderInput = computed<BuilderInput | null>(() => { const d = this.editing(); return d ? { name: d.name, profile: d.profile, selections: d.selections, version: d.version } : null; });
  protected readonly listed = computed(() => { const d = this.editing(); return !!d && d.profile?.['state'] === 'published' && d.subscriptions.some((p) => { const today = new Date().toISOString().slice(0, 10); return p.startsOn <= today && today <= p.endsOn; }); });
  protected readonly subscribed = computed(() => { const d = this.editing(); const today = new Date().toISOString().slice(0, 10); return !!d?.subscriptions.some((p) => p.startsOn <= today && today <= p.endsOn); });

  protected err(name: string): Key | '' {
    const c = this.form.get(name); if (!c || !c.invalid || !(c.touched || this.submitted())) return '';
    return c.hasError('email') ? 'admin.err.email' : c.hasError('maxlength') ? 'admin.err.max' : 'admin.err.required';
  }
  protected rangeErr(g: AbstractControl): boolean { return g.hasError('range') && (g.touched || this.submitted()); }

  /** Creates the clinic account with its first subscription. */
  protected async create(): Promise<void> {
    this.submitted.set(true); this.problem.set(''); this.note.set('');
    if (this.form.invalid) { this.form.markAllAsTouched(); this.problem.set(this.t('admin.fixErrors')); requestAnimationFrame(() => this.host.nativeElement.querySelector<HTMLElement>('form .ng-invalid[id]')?.focus()); return; }
    const v = this.form.getRawValue();
    this.busy.set(true);
    try {
      const r = await this.call<{ clinicId: string; ownerEmail: string; temporaryPassword: string }>('POST', '/clinics', { clinicName: v.clinicName.trim(), timezone: v.timezone, owner: { name: v.owner.name.trim(), email: v.owner.email.trim() }, subscription: { startsOn: v.subscription.startsOn, endsOn: v.subscription.endsOn, note: v.subscription.note.trim() } });
      this.created.set({ id: r.clinicId, email: r.ownerEmail, password: r.temporaryPassword }); this.view.set('created');
    } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }

  /** Saves the public profile and the catalog choices together. The clinic name and subscription are not part of this. */
  protected async saveProfile(out: BuilderOutput): Promise<void> {
    const d = this.editing(); if (!d) return;
    this.busy.set(true); this.problem.set(''); this.note.set(''); this.slugTaken.set(false);
    try {
      await this.call('PUT', '/clinics/' + d.id, { expectedVersion: d.version, profile: out.profile, selections: out.selections });
      await this.refresh(d.id); this.note.set(this.t('admin.saved'));
    } catch (e) { if ((e as { error?: { error?: { code?: string } } }).error?.error?.code === 'slug_taken') this.slugTaken.set(true); this.fail(e); } finally { this.busy.set(false); }
  }
  /** Saves the account-side name, keeping the stored profile as it is. */
  protected async saveName(): Promise<void> {
    const d = this.editing(); if (!d) return;
    if (this.nameCtl.invalid) { this.nameCtl.markAsTouched(); return; }
    this.busy.set(true); this.problem.set(''); this.note.set('');
    try { await this.call('PUT', '/clinics/' + d.id, { expectedVersion: d.version, clinicName: this.nameCtl.value.trim(), profile: d.profile ?? { state: 'draft' } }); await this.refresh(d.id); this.note.set(this.t('admin.saved')); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  private async refresh(id: string): Promise<void> { this.editing.set(await this.call<Detail>('GET', '/clinics/' + id)); }

  protected async openCatalog(): Promise<void> {
    this.busy.set(true); this.problem.set(''); this.note.set('');
    try { this.catalog.set(await this.loadCatalog()); this.view.set('catalog'); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  protected async saveCatalog(e: CatalogEdit): Promise<void> {
    this.busy.set(true); this.problem.set(''); this.note.set('');
    try {
      if (e.isNew) await this.call('POST', '/catalog', { id: e.id, kind: e.kind, ...(e.parentId ? { parentId: e.parentId } : {}), labels: e.labels });
      else await this.call('PUT', '/catalog/' + e.id, { labels: e.labels, parentId: e.parentId });
      this.catalog.set(await this.loadCatalog()); this.note.set(this.t('cat.saved'));
    } catch (x) { this.fail(x); } finally { this.busy.set(false); }
  }
  protected async toggleCatalog(e: { id: string; active: boolean }): Promise<void> {
    this.busy.set(true); this.problem.set(''); this.note.set('');
    try { await this.call('PUT', '/catalog/' + e.id, { active: e.active }); this.catalog.set(await this.loadCatalog()); } catch (x) { this.fail(x); } finally { this.busy.set(false); }
  }

  protected async addPeriod(): Promise<void> {
    const d = this.editing(); if (!d) return;
    if (this.period.invalid) { this.period.markAllAsTouched(); return; }
    this.busy.set(true); this.problem.set('');
    try { const v = this.period.getRawValue(); await this.call('POST', `/clinics/${d.id}/subscriptions`, { startsOn: v.startsOn, endsOn: v.endsOn, note: v.note.trim() }); await this.refresh(d.id); this.period.reset(); this.note.set(this.t('admin.saved')); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  protected async removePeriod(id: string): Promise<void> {
    const d = this.editing(); if (!d || !confirm(this.t('admin.removeAsk'))) return;
    this.busy.set(true); this.problem.set('');
    try { await this.call('DELETE', `/clinics/${d.id}/subscriptions/${id}`); await this.refresh(d.id); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  protected async approve(r: Row): Promise<void> {
    if (!confirm(this.t('admin.approveAsk', { name: r.name }))) return;
    this.busy.set(true); this.problem.set('');
    try { const a = await this.call<{ password?: string }>('POST', `/clinics/${r.id}/approve`); await this.load(this.offset()); this.note.set(this.t('admin.approved', { name: r.name })); await this.card(this.rows().find((x) => x.id === r.id) ?? r, a.password); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  /** Permanent. The operator types the clinic's name; the server checks it again. */
  protected async remove(r: Row): Promise<void> {
    if (prompt(this.t('admin.deleteAsk', { name: r.name }))?.trim() !== r.name) return;
    this.busy.set(true); this.problem.set('');
    try { await this.call('DELETE', `/clinics/${r.id}`, undefined, { confirm: r.name }); await this.load(Math.min(this.offset(), Math.max(0, this.total() - 2))); this.note.set(this.t('admin.deleted', { name: r.name })); } catch (e) { this.fail(e); } finally { this.busy.set(false); }
  }
  /** Download the credentials card for the clinic owner. The password is printed only at approval, when the server hands it over once; later downloads say it is the one chosen at signup. */
  protected async card(r: Row, password?: string): Promise<void> {
    if (!this.browser || !r.ownerEmail) return;
    const t = this.t, png = await credentialsPng({ logoUrl: 'logo.png', clinic: r.name, email: r.ownerEmail, signIn: 'app.dontalist.com/login',
      trial: r.startsOn && r.endsOn ? `${r.startsOn} → ${r.endsOn}` : undefined,
      labels: { title: t('admin.card.title'), clinic: t('admin.card.clinic'), email: t('admin.card.email'), signIn: t('admin.card.signIn'), password: t('admin.card.password'), trial: t('admin.card.trial'), keep: password ?? t('admin.card.keep') } });
    const a = document.createElement('a'); a.href = URL.createObjectURL(png); a.download = `dontalist-${(r.slug ?? r.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`; a.click(); URL.revokeObjectURL(a.href);
  }
  protected async copy(text: string): Promise<void> { try { await navigator.clipboard.writeText(text); this.copied.set(true); } catch { this.copied.set(false); } }
  protected subText(r: Row): string { return r.subscription === 'none' ? this.t('admin.sub.none') : this.t(('admin.sub.' + r.subscription) as Key, { date: (r.subscription === 'upcoming' ? r.startsOn : r.endsOn) ?? '' }); }
  protected stateText(s: string): string { return (STATES as readonly string[]).includes(s) ? this.t(('admin.state.' + s) as Key) : s; }
}
