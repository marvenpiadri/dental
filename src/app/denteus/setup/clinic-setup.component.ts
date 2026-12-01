import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ClinicProfileComponent } from './clinic-profile.component';
import { LocationSettingsComponent } from './location-settings.component';
import { PayerSettingsComponent } from './financial-settings.component';
import { IntegrationsSettingsComponent } from './integrations-settings.component';
import { TeamComponent } from './team.component';
import { RxSetupComponent } from '../rx/rx-setup.component';
import { MedicationLibraryComponent } from '../rx/medication-library.component';
import { AllergyLibraryComponent } from '../rx/allergy-library.component';
import { ThemeService } from '../../core/theme.service';
import { LANGS, Lang } from '../../core/i18n/i18n.service';
import { APPOINTMENT_TYPES, ClinicLocation, Message, PAYMENT_METHODS, PaymentMethod } from '../models/dental.models';
import { DocDesignerComponent } from '../documents/doc-designer.component';
import { MAX_DURATION, MIN_DURATION, toggleMethod, typeMinutes } from './prefs-rules';
import { typeKey } from '../utils/domain-keys';
import { AuthService } from '../../core/auth/auth.service';
import { Permission } from '../../core/auth/auth-rules';
import { Key } from '../../core/i18n/i18n.service';
import { I18n } from '../../core/i18n/i18n.service';
import { fromMin, type OpeningHours } from '../rules/opening-hours';
import { CatalogEntry, Chair, Dentist } from '../models/dental.models';
import { parsePrice, procedureName } from '../patients/treatment-rules';
import { PracticeStore } from '../practice/practice-store.service';
import { ClinicDatabase } from '../services/clinic-database.service';
import { BackupDocument, BackupSettings, SETTING_KEYS, BackupResult, makeBackup, parseBackup } from '../services/backup';
import { PROFILE_PAGES } from '../patients/profile-pages';
import { DentalStore } from '../services/dental-store.service';
import { localIsoDay } from '../utils/appointment-labels';

const toDataUrl = (blob: Blob): Promise<string> => new Promise((done, fail) => {
  const reader = new FileReader();
  reader.onload = () => done(reader.result as string);
  reader.onerror = () => fail(reader.error);
  reader.readAsDataURL(blob);
});

const PALETTE = ['#2563eb', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4', '#ec4899', '#84cc16'];

const SECTIONS = [
  { id: 'clinic', icon: 'fa-hospital', key: 'set.clinicProfile', need: 'profile.view' },
  { id: 'location', icon: 'fa-location-dot', key: 'set.location', need: 'settings.view' },
  { id: 'services', icon: 'fa-file-invoice', key: 'set.services', need: 'settings.view' },
  { id: 'payers', icon: 'fa-hand-holding-dollar', key: 'set.payers', need: 'settings.view' },
  { id: 'integrations', icon: 'fa-plug', key: 'set.integrations', need: 'settings.view' },
  { id: 'team', icon: 'fa-user-doctor', key: 'set.team', need: 'team.view' },
  { id: 'schedule', icon: 'fa-calendar-days', key: 'set.schedule', need: 'settings.view' },
  { id: 'medications', icon: 'fa-pills', key: 'set.medications', need: 'clinical.view' },
  { id: 'allergies', icon: 'fa-triangle-exclamation', key: 'set.allergies', need: 'clinical.view' },
  { id: 'prescribing', icon: 'fa-file-prescription', key: 'set.prescribing', need: 'clinical.view' },
  { id: 'documents', icon: 'fa-file-lines', key: 'set.documents', need: 'settings.view' },
  { id: 'messaging', icon: 'fa-brands fa-whatsapp', key: 'set.messaging', need: 'settings.view' },
  { id: 'workspace', icon: 'fa-sliders', key: 'set.workspace', need: 'settings.view' },
  { id: 'backup', icon: 'fa-database', key: 'setup.backup', need: 'settings.view' },
] as const satisfies readonly { id: string; icon: string; key: Key; need: Permission }[];
type SectionId = (typeof SECTIONS)[number]['id'];

/** The Settings index: each category groups the screens below it; opening one lands on its first screen the role may use. */
const CATEGORIES = [
  { id: 'clinic', icon: 'fa-hospital', subs: ['clinic'] },
  { id: 'regional', icon: 'fa-earth-africa', subs: ['location'] },
  { id: 'financial', icon: 'fa-coins', subs: ['services', 'payers'] },
  { id: 'integrations', icon: 'fa-plug', subs: ['integrations'] },
  { id: 'team', icon: 'fa-users', subs: ['team'] },
  { id: 'operations', icon: 'fa-calendar-days', subs: ['schedule'] },
  { id: 'clinical', icon: 'fa-pills', subs: ['medications', 'allergies', 'prescribing', 'documents'] },
  { id: 'notifications', icon: 'fa-bell', subs: ['messaging'] },
  { id: 'appearance', icon: 'fa-sliders', subs: ['workspace'] },
  { id: 'data', icon: 'fa-database', subs: ['backup'] },
] as const satisfies readonly { id: string; icon: string; subs: readonly SectionId[] }[];

/** Who treats and where: the dentists and chairs the calendar books against. Every change saves at once. */
@Component({
  selector: 'den-clinic-setup',
  templateUrl: './clinic-setup.component.html',
  styleUrl: './clinic-setup.component.css',
  imports: [RouterLink, LocationSettingsComponent, PayerSettingsComponent, IntegrationsSettingsComponent, ClinicProfileComponent, TeamComponent, DocDesignerComponent, RxSetupComponent, MedicationLibraryComponent, AllergyLibraryComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ds-page' },
})
export class ClinicSetupComponent {
  readonly section = input<string>();
  /** Screens the signed-in role may open. */
  /** Server mode has no backup tab: the browser holds no clinic data there, so there is nothing to export or restore. */
  protected readonly visible = computed(() => SECTIONS.filter((x) => this.auth.can(x.need) && !(this.store.server && x.id === 'backup')));
  /** Categories with at least one allowed screen, each with those screens. */
  protected readonly categories = computed(() => CATEGORIES.map((c) => ({ ...c, items: this.visible().filter((x) => (c.subs as readonly string[]).includes(x.id)) })).filter((c) => c.items.length));
  /** The open screen; undefined shows the index, and a link to a screen the role can't use does too. */
  protected readonly current = computed<SectionId | undefined>(() => this.visible().find((x) => x.id === this.section())?.id);
  protected readonly category = computed(() => this.categories().find((c) => c.items.some((x) => x.id === this.current())));
  protected readonly clinic = computed<ClinicLocation | undefined>(() => this.store.locations()[0]);
  protected readonly theme = inject(ThemeService);
  protected readonly langs = LANGS;
  protected readonly waKinds = ['appointment', 'balance', 'recall'] as const satisfies readonly Message['kind'][];
  protected readonly waKey = { appointment: 'set.wa.appointment', balance: 'set.wa.balance', recall: 'set.wa.recall' } as const;
  protected readonly savedAt = signal(0);
  protected readonly needName = signal(false);

  protected readonly store = inject(DentalStore);
  protected readonly pages = PROFILE_PAGES;
  protected readonly types = APPOINTMENT_TYPES;
  protected readonly typeKey = typeKey;
  protected readonly payMethods = PAYMENT_METHODS;
  protected readonly payKey = { cash: 'pay.cash', card: 'pay.card', transfer: 'pay.transfer', cheque: 'pay.cheque', other: 'pay.other' } as const satisfies Record<PaymentMethod, Key>;
  protected readonly minutes = (id: string) => typeMinutes(this.store.prefs(), id);
  protected readonly reminderChoices = [[0, 'set.notify.off'], [1, 'set.notify.d1'], [2, 'set.notify.d2'], [3, 'set.notify.d3']] as const satisfies readonly (readonly [number, Key])[];

  protected setLength(id: string, input: HTMLInputElement): void {
    const m = Math.round(Number(input.value));
    if (!Number.isFinite(m) || m < MIN_DURATION || m > MAX_DURATION) { input.value = String(this.minutes(id)); return; }
    void this.store.savePrefs({ typeMinutes: { ...this.store.prefs().typeMinutes, [id]: m } });
  }

  protected resetLength(id: string): void {
    const { [id]: _drop, ...rest } = this.store.prefs().typeMinutes;
    void this.store.savePrefs({ typeMinutes: rest });
  }

  protected setReminderDays(v: string): void { void this.store.savePrefs({ reminderDays: Number(v) as 0 | 1 | 2 | 3 }); }

  protected togglePay(m: PaymentMethod): void { void this.store.savePrefs({ payMethods: toggleMethod(this.store.prefs().payMethods, m) }); }
  protected togglePage(id: string, shown: boolean): void {
    const hidden = this.store.hiddenPages().filter((x) => x !== id);
    void this.store.saveHiddenPages(shown ? hidden : [...hidden, id]);
  }
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;

  protected readonly auth = inject(AuthService);

  private readonly practice = inject(PracticeStore);
  private readonly database = inject(ClinicDatabase);
  protected readonly failed = signal(false);
  protected readonly blocked = signal<string | null>(null);

  /** A backup the user picked, waiting for their confirmation before it replaces the clinic. */
  protected readonly pending = signal<Extract<BackupResult, { ok: true }> | null>(null);
  protected readonly importProblem = signal<string | null>(null);
  protected readonly restored = signal(false);

  /** Ids that appointments point to: removing them would orphan those visits. */
  private readonly used = computed(() => {
    const ids = new Set<string>();
    for (const a of this.store.appointments()) { ids.add(a.dentistId); ids.add(a.chairId); }
    return ids;
  });

  protected addDentist(): void {
    const taken = new Set(this.store.dentists().map((d) => d.color));
    const color = PALETTE.find((c) => !taken.has(c)) ?? PALETTE[this.store.dentists().length % PALETTE.length];
    void this.save([...this.store.dentists(), { id: crypto.randomUUID(), name: this.t('setup.dentist.new'), specialty: '', color }], this.store.chairs());
  }

  protected readonly nameOf = (id: string, name?: string) => procedureName(this.t, id, name);

  protected addAct(): void {
    void this.saveActs([...this.store.catalog(), { id: crypto.randomUUID(), name: this.t('setup.act.new'), price: 0 }]);
  }

  protected renameAct(entry: CatalogEntry, name: string): void {
    if (!name) return; // an act without a name can't be picked from the list
    void this.saveActs(this.store.catalog().map((e) => (e.id === entry.id ? { ...e, name } : e)));
  }

  protected repriceAct(entry: CatalogEntry, input: HTMLInputElement): void {
    const price = parsePrice(input.value);
    if (price === null) { input.value = String(entry.price); return; } // keep the old price rather than save nonsense
    void this.saveActs(this.store.catalog().map((e) => (e.id === entry.id ? { ...e, price } : e)));
  }

  /** Old plans keep the name they were written with, so removing an act never changes them. */
  protected removeAct(entry: CatalogEntry): void {
    void this.saveActs(this.store.catalog().filter((e) => e.id !== entry.id));
  }

  private async saveActs(entries: CatalogEntry[]): Promise<void> {
    this.failed.set(false);
    try { await this.store.saveCatalog(entries); } catch { this.failed.set(true); }
  }

  protected addChair(): void {
    void this.save(this.store.dentists(), [...this.store.chairs(), { id: crypto.randomUUID(), name: this.t('setup.chair.new') }]);
  }

  protected editDentist(d: Dentist, change: Partial<Dentist>): void {
    const next = { ...d, ...change };
    if (!next.name.trim()) return; // a nameless dentist can't be told apart in the calendar
    void this.save(this.store.dentists().map((x) => (x.id === d.id ? next : x)), this.store.chairs());
  }

  /** Both times set means own hours; clearing either goes back to the clinic's. Invalid pairs are not stored. */
  protected dentistHoursChange(d: Dentist, patch: { open?: string; close?: string }): void {
    const next = { ...d.hours, ...patch };
    if (!next.open || !next.close) this.editDentist({ ...d, hours: undefined }, { hours: next.open || next.close ? next : undefined });
    else if (next.open < next.close) this.editDentist(d, { hours: next });
  }

  protected editChair(c: Chair, name: string): void {
    if (!name.trim()) return;
    void this.save(this.store.dentists(), this.store.chairs().map((x) => (x.id === c.id ? { ...c, name } : x)));
  }

  protected removeDentist(d: Dentist): void {
    if (this.refuse(d.id, d.name)) return;
    void this.save(this.store.dentists().filter((x) => x.id !== d.id), this.store.chairs());
  }

  protected removeChair(c: Chair): void {
    if (this.refuse(c.id, c.name)) return;
    void this.save(this.store.dentists(), this.store.chairs().filter((x) => x.id !== c.id));
  }

  protected async exportBackup(): Promise<void> {
    const now = new Date();
    const documents = await Promise.all((await this.database.allDocuments()).map(async ({ blob, ...doc }): Promise<BackupDocument> => ({ ...doc, data: await toDataUrl(blob) })));
    const settings: BackupSettings = {};
    for (const k of SETTING_KEYS) { const v = await this.database.loadSetting(k); if (v !== undefined) settings[k] = v; }
    const data = { ...this.store.snapshot(), practice: await this.practice.snapshot(), documents, settings };
    const url = URL.createObjectURL(new Blob([makeBackup(data, now)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `dontalist-backup-${localIsoDay(now)}.json`;
    link.click();
    URL.revokeObjectURL(url);
    await this.database.saveSetting('lastBackup', localIsoDay(now)); // only says a file was made; the person must keep it
  }

  protected async chooseBackup(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // picking the same file again must fire a new change
    this.pending.set(null);
    this.restored.set(false);
    this.importProblem.set(null);
    if (!file) return;
    const result = parseBackup(await file.text());
    if (result.ok) this.pending.set(result);
    else this.importProblem.set(`setup.backup.error.${result.reason}`);
  }

  protected async confirmRestore(): Promise<void> {
    const backup = this.pending();
    if (!backup) return;
    try {
      await this.store.restore(backup.data);
      // backups from before these existed leave them as they are
      if (backup.data.practice) await this.practice.restore(backup.data.practice);
      if (backup.data.documents) await this.database.replaceDocuments(await Promise.all(backup.data.documents.map(async ({ data, ...doc }) => ({ ...doc, blob: await (await fetch(data)).blob() }))));
      for (const [k, v] of Object.entries(backup.data.settings ?? {})) await this.database.saveSetting(k, v);
      this.restored.set(true);
      this.pending.set(null);
      if (backup.data.settings) setTimeout(() => location.reload(), 1500); // preferences, templates and staff are read at start-up
    } catch {
      this.importProblem.set('setup.backup.error.save');
    }
  }

  private refuse(id: string, name: string): boolean {
    this.blocked.set(this.used().has(id) ? name : null);
    return this.used().has(id);
  }

  protected readonly weekdays = [1, 2, 3, 4, 5, 6, 0];
  protected weekdayKey(d: number): Key { return `wd.${d}` as Key; }
  protected readonly hoursText = computed(() => ({ open: fromMin(this.store.hours().startMin), close: fromMin(this.store.hours().endMin) }));

  /** Invalid input (a cleared time, closing before opening, no open day) is ignored: the stored hours stay as they were. */
  protected async setHours(patch: Partial<OpeningHours>): Promise<void> {
    // A new clinic has no location yet: the first hours change creates the default one.
    const loc = this.store.locations()[0] ?? { id: crypto.randomUUID(), name: 'Dontalist', code: 'MAIN', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, active: true };
    const cur = { open: this.hoursText().open, close: this.hoursText().close, days: [...this.store.hours().days] };
    const next = { ...cur, ...patch };
    if (next.open >= next.close || next.days.length === 0 || !/^\d\d:\d\d$/.test(next.open) || !/^\d\d:\d\d$/.test(next.close)) return;
    this.failed.set(false);
    try {
      await this.store.saveLocations(this.store.locations().length ? this.store.locations().map((l) => (l === loc ? { ...l, hours: next } : l)) : [{ ...loc, hours: next }]);
    } catch {
      this.failed.set(true);
    }
  }
  protected toggleDay(d: number): void {
    const days = this.store.hours().days;
    void this.setHours({ days: days.includes(d) ? days.filter((x) => x !== d) : [...days, d] });
  }

  private async save(dentists: Dentist[], chairs: Chair[]): Promise<void> {
    this.failed.set(false);
    try {
      await this.store.saveResources(dentists, chairs);
    } catch {
      this.failed.set(true);
    }
  }

  protected setTheme(value: string): void { if (value !== this.theme.theme()) this.theme.toggle(); }
  protected setLang(code: string): void { this.i18n.setLang(code as Lang); }

  /** Saves one or more clinic fields on the first site, creating it if the clinic has none. An empty name is refused. */
  protected patchTerm(raw: string): Promise<void> { return this.patchClinic({ paymentDays: Math.min(365, Math.max(0, Math.floor(Number(raw) || 0))) || undefined }); }

  protected async patchClinic(patch: Partial<ClinicLocation>): Promise<void> {
    if (patch.name !== undefined && !patch.name.trim()) { this.needName.set(true); return; }
    this.needName.set(false);
    const trimmed = Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v])) as Partial<ClinicLocation>;
    const base: ClinicLocation = this.clinic() ?? { id: crypto.randomUUID(), name: 'Dontalist', code: 'MAIN', timezone: Intl.DateTimeFormat().resolvedOptions().timeZone, active: true };
    this.failed.set(false);
    try {
      await this.store.saveLocations([{ ...base, ...trimmed }, ...this.store.locations().slice(1)]);
      this.savedAt.set(Date.now());
    } catch {
      this.failed.set(true);
    }
  }

  protected async setTemplate(kind: Message['kind'], text: string): Promise<void> {
    const next = { ...this.store.waTemplates() };
    if (text.trim()) next[kind] = text.trim(); else delete next[kind];
    try { await this.store.saveWaTemplates(next); this.failed.set(false); this.savedAt.set(Date.now()); } catch { this.failed.set(true); }
  }
}
