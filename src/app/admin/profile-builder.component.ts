import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NgTemplateOutlet } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, Validators } from '@angular/forms';
import { I18n, Key } from '../core/i18n/i18n.service';
import { PlacePickerComponent } from '../denteus/regional/place-picker.component';
import { countryName } from '../denteus/regional/regional-rules';
import { clinicPath, slugify } from '../denteus/rules/clinic-profile-rules';
import { DAYS, Day, PublicClinic } from '../denteus/rules/public-record';
import { ClinicPageComponent } from '../denteus/public/clinic-page.component';
import { MultiSelectComponent, Opt } from './multi-select.component';
import { CatalogItem, Hours, Prof, SECTIONS, SectionId, SelService, Selections, completeness, hoursProblem, parseMapsLink } from './profile-builder-rules';

export interface BuilderInput { name: string; profile: Prof | null; selections: Selections; version: number }
export interface BuilderOutput { profile: Prof; selections: Selections }
const STATES = ['draft', 'published', 'unpublished'] as const;
const url = /^$|^https?:\/\/\S+$/;
const text = (v: string): string | undefined => { const s = v.trim(); return s ? s : undefined; };
const num = (v: string): number | undefined => { const s = v.trim().replace(',', '.'); const n = Number(s); return s && Number.isFinite(n) ? n : undefined; };

/**
 * Builds a clinic's public profile in guided sections. It only edits and validates; the parent saves (operator today, the clinic's own Setup later),
 * so the same editor serves both. Subscription and payment details are never part of it.
 */
@Component({
  selector: 'den-profile-builder',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule, NgTemplateOutlet, PlacePickerComponent, MultiSelectComponent, ClinicPageComponent],
  templateUrl: './profile-builder.component.html',
  styleUrl: './profile-builder.component.css',
})
export class ProfileBuilderComponent {
  readonly initial = input.required<BuilderInput>();
  /** Every catalog entry, enabled or not: a disabled one still names what a clinic already chose. */
  readonly catalog = input.required<readonly CatalogItem[]>();
  readonly busy = input(false);
  readonly problem = input('');
  readonly note = input('');
  readonly slugTaken = input(false);
  /** True when the saved page is published and the clinic has an active subscription: the only state in which visitors can see it. */
  readonly listed = input(false);
  readonly subscribed = input(true);
  readonly saved = output<BuilderOutput>();

  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly sections = SECTIONS;
  protected readonly days = DAYS;
  protected readonly states = STATES;
  protected readonly section = signal<SectionId>('identity');
  protected readonly submitted = signal(false);
  protected readonly mapsNote = signal<'' | 'ok' | 'none'>('');
  protected readonly origin = typeof location === 'undefined' ? '' : location.origin;

  protected readonly form = this.fb.group({
    displayName: ['', Validators.maxLength(120)], intro: ['', Validators.maxLength(300)], description: ['', Validators.maxLength(4000)],
    dentistName: ['', Validators.maxLength(120)], dentistTitle: ['', Validators.maxLength(120)], dentistBio: ['', Validators.maxLength(2000)],
    countryCode: ['MA'], region: ['', Validators.maxLength(100)], city: [''], address: ['', Validators.maxLength(300)], maps: [''],
    lat: ['', Validators.pattern(/^$|^-?\d{1,2}([.,]\d+)?$/)], lng: ['', Validators.pattern(/^$|^-?\d{1,3}([.,]\d+)?$/)],
    phone: ['', Validators.maxLength(40)], whatsapp: ['', Validators.maxLength(40)],
    website: ['', [Validators.maxLength(200), Validators.pattern(url)]], instagram: ['', [Validators.maxLength(200), Validators.pattern(url)]], facebook: ['', [Validators.maxLength(200), Validators.pattern(url)]],
    slug: ['', [Validators.maxLength(80), Validators.pattern(/^$|^[a-z0-9]+(-[a-z0-9]+)*$/)]],
  });
  private readonly values = signal(this.form.getRawValue());
  protected readonly qualifications = signal<string[]>([]);
  protected readonly qualInput = signal('');
  protected readonly links = signal<{ label: string; url: string }[]>([]);
  protected readonly hours = signal<Hours>({});
  protected readonly specialties = signal<string[]>([]);
  protected readonly languages = signal<string[]>([]);
  protected readonly services = signal<SelService[]>([]);
  protected readonly state = signal<string>('draft');
  private readonly savedKey = signal('');
  private slugEdited = false;

  private readonly lang = computed<'en' | 'fr'>(() => (this.i18n.lang() === 'fr' ? 'fr' : 'en'));
  private readonly label = (c: CatalogItem): string => c.labels[this.lang()] || c.labels.en;
  protected readonly known = computed(() => Object.fromEntries(this.catalog().map((c) => [c.id, this.label(c)])));
  private readonly of = (kind: CatalogItem['kind']) => this.catalog().filter((c) => c.kind === kind && c.active);
  protected readonly languageOptions = computed<Opt[]>(() => this.of('language').map((c) => ({ id: c.id, label: this.label(c) })));
  protected readonly specialtyOptions = computed<Opt[]>(() => this.of('specialty').map((c) => ({ id: c.id, label: this.label(c) })));
  protected readonly serviceOptions = computed<Opt[]>(() => this.of('service').map((c) => ({ id: c.id, label: this.label(c), group: c.parentId ? this.known()[c.parentId] : undefined })));
  protected readonly serviceIds = computed(() => this.services().map((s) => s.id));
  protected readonly stateOptions = computed(() => { const s = this.state(); return (STATES as readonly string[]).includes(s) ? STATES : [...STATES, s]; });

  /** The profile as the form currently describes it. Keys this editor does not own (images, closures, map place) pass through untouched. */
  protected readonly draft = computed<Prof>(() => {
    const v = this.values(), prev = this.initial().profile ?? {}, out: Prof = { ...prev };
    const set = (k: string, x: unknown) => { if (x === undefined || x === '' || (Array.isArray(x) && !x.length) || (typeof x === 'object' && x !== null && !Array.isArray(x) && !Object.keys(x).length)) delete out[k]; else out[k] = x; };
    const dentist = Object.fromEntries(Object.entries({ name: text(v.dentistName), title: text(v.dentistTitle), bio: text(v.dentistBio), qualifications: this.qualifications() }).filter(([, x]) => x !== undefined && !(Array.isArray(x) && !x.length)));
    const hours: Hours = Object.fromEntries(Object.entries(this.hours()).filter(([, iv]) => iv && iv.length));
    const cc = v.countryCode.trim().toUpperCase();
    for (const [k, x] of Object.entries({ state: this.state(), displayName: text(v.displayName), intro: text(v.intro), description: text(v.description), address: text(v.address), phone: text(v.phone), whatsapp: text(v.whatsapp), website: text(v.website), instagram: text(v.instagram), facebook: text(v.facebook),
      otherLinks: this.links().filter((l) => l.label.trim() && l.url.trim()).map((l) => ({ label: l.label.trim(), url: l.url.trim() })), country: cc ? countryName(cc, 'en') : undefined, countryCode: cc || undefined, region: text(v.region), city: text(v.city), lat: num(v.lat), lng: num(v.lng), slug: text(v.slug), dentist, openingHours: hours })) set(k, x);
    return out;
  });
  protected readonly selections = computed<Selections>(() => ({ specialties: this.specialties(), languages: this.languages(), services: this.services() }));
  protected readonly progress = computed(() => completeness(this.draft(), this.selections()));
  protected readonly dirty = computed(() => JSON.stringify([this.draft(), this.selections()]) !== this.savedKey());
  protected readonly hoursBad = computed(() => hoursProblem(this.hours()));
  protected readonly wantsLive = computed(() => this.state() === 'published');
  protected readonly blocked = computed(() => (this.wantsLive() ? this.progress().blockers : []));
  protected readonly path = computed(() => { const p = this.draft(); return p['slug'] && p['city'] ? clinicPath(String(p['country'] ?? ''), String(p['city']), String(p['slug'])) : ''; });
  protected readonly liveUrl = computed(() => { const p = this.initial().profile; return p?.['slug'] && p['city'] ? this.origin + clinicPath(String(p['country'] ?? ''), String(p['city']), String(p['slug'])) : ''; });
  protected readonly status = computed<'live' | 'hidden' | 'off'>(() => (this.listed() ? 'live' : this.initial().profile?.['state'] === 'published' ? 'hidden' : 'off'));

  /** Preview from the same component the public page uses, filled with the unsaved draft. */
  protected readonly preview = computed<PublicClinic>(() => {
    const p = this.draft(), d = (p['dentist'] ?? {}) as Prof, k = this.known(), pick = (ids: string[]) => ids.map((id) => ({ id, label: k[id] ?? id }));
    return { path: this.path() || '/clinics/preview/preview/preview', lang: this.lang(), name: String(p['displayName'] ?? this.initial().name), intro: p['intro'] as string | undefined, description: p['description'] as string | undefined,
      address: p['address'] as string | undefined, phone: p['phone'] as string | undefined, whatsapp: p['whatsapp'] as string | undefined, website: p['website'] as string | undefined, instagram: p['instagram'] as string | undefined, facebook: p['facebook'] as string | undefined,
      otherLinks: (p['otherLinks'] as { label: string; url: string }[] | undefined) ?? [], country: p['country'] as string | undefined, countryCode: p['countryCode'] as string | undefined, region: p['region'] as string | undefined, city: p['city'] as string | undefined,
      lat: p['lat'] as number | undefined, lng: p['lng'] as number | undefined, dentist: { name: d['name'] as string | undefined, title: d['title'] as string | undefined, bio: d['bio'] as string | undefined, qualifications: d['qualifications'] as string[] | undefined },
      specialties: pick(this.specialties()), languages: pick(this.languages()), services: this.services().filter((s) => s.visible).map((s) => ({ id: s.id, label: k[s.id] ?? s.id, description: s.description, priceFrom: s.priceFrom, priceTo: s.priceTo })),
      hours: Object.keys(this.hours()).length ? this.hours() : undefined, gallery: [] };
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => this.values.set(this.form.getRawValue()));
    // The web address follows the public name until it is typed by hand.
    this.form.controls.displayName.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe((v) => { if (!this.slugEdited) this.form.controls.slug.setValue(slugify(v, 80)); });
    effect(() => { const i = this.initial(); untracked(() => this.load(i)); });
  }

  private load(i: BuilderInput): void {
    const p = i.profile ?? {}, s = (k: string) => (typeof p[k] === 'string' ? (p[k] as string) : ''), n = (k: string) => (typeof p[k] === 'number' ? String(p[k]) : '');
    const d = (p['dentist'] ?? {}) as Prof, ds = (k: string) => (typeof d[k] === 'string' ? (d[k] as string) : '');
    this.form.reset({ displayName: s('displayName') || i.name, intro: s('intro'), description: s('description'), dentistName: ds('name'), dentistTitle: ds('title'), dentistBio: ds('bio'), countryCode: s('countryCode').toUpperCase() || (s('city') ? '' : 'MA'),
      region: s('region'), city: s('city'), address: s('address'), maps: '', lat: n('lat'), lng: n('lng'), phone: s('phone'), whatsapp: s('whatsapp'), website: s('website'), instagram: s('instagram'), facebook: s('facebook'), slug: s('slug') });
    this.slugEdited = !!s('slug');
    this.qualifications.set(Array.isArray(d['qualifications']) ? (d['qualifications'] as string[]) : []);
    this.links.set(Array.isArray(p['otherLinks']) ? (p['otherLinks'] as { label: string; url: string }[]) : []);
    this.hours.set(typeof p['openingHours'] === 'object' && p['openingHours'] ? ({ ...(p['openingHours'] as Hours) }) : {});
    this.specialties.set([...i.selections.specialties]); this.languages.set([...i.selections.languages]); this.services.set(i.selections.services.map((x) => ({ ...x })));
    this.state.set(s('state') || 'draft'); this.values.set(this.form.getRawValue()); this.submitted.set(false); this.mapsNote.set('');
    this.savedKey.set(JSON.stringify([this.draft(), this.selections()]));
  }

  protected sectionName(id: string): string { return this.t(('pb.s.' + id) as Key); }
  protected done(id: SectionId): boolean { const c = SECTIONS.find((s) => s.id === id)!.checks, m = this.progress().missing; return c.length > 0 && c.every((k) => !m.includes(k)); }
  protected go(id: SectionId): void { this.section.set(id); }
  protected step(by: number): void { const i = SECTIONS.findIndex((s) => s.id === this.section()); this.section.set(SECTIONS[Math.max(0, Math.min(SECTIONS.length - 1, i + by))].id); }
  protected stateName(s: string, hint = false): string { return this.t((`pb.state.${s}${hint ? '.d' : ''}`) as Key); }
  protected missingList(): string { return this.progress().missing.filter((k) => !this.progress().blockers.includes(k)).map((k) => this.missingName(k)).join(', '); }
  protected missingName(k: string): string { return this.t(('pb.m.' + k) as Key); }
  protected err(name: keyof typeof this.form.controls): Key | '' {
    const c = this.form.controls[name]; if (!c.invalid || !(c.touched || this.submitted())) return '';
    return c.hasError('maxlength') ? 'admin.err.max' : name === 'slug' ? 'admin.err.slug' : name === 'lat' || name === 'lng' ? 'pb.err.coord' : 'admin.err.url';
  }
  protected readonly slugError = computed<Key | ''>(() => (this.slugTaken() ? 'pb.err.slugTaken' : ''));

  protected place(name: 'countryCode' | 'city', value: string): void {
    const c = this.form.controls[name]; c.setValue(value); c.markAsDirty();
    if (name === 'countryCode') this.form.controls.city.setValue('');
  }
  protected slugInput(): void { this.slugEdited = true; }
  protected useSuggestion(): void { this.slugEdited = false; this.form.controls.slug.setValue(slugify(this.form.controls.displayName.value, 80)); }
  protected readMaps(): void {
    const r = parseMapsLink(this.form.controls.maps.value);
    if (!r) { this.mapsNote.set('none'); return; }
    this.form.patchValue({ lat: String(r.lat), lng: String(r.lng) }); this.mapsNote.set('ok');
  }

  protected addQual(): void { const v = this.qualInput().trim(); if (v && this.qualifications().length < 10 && !this.qualifications().includes(v)) this.qualifications.update((q) => [...q, v.slice(0, 160)]); this.qualInput.set(''); }
  protected removeQual(q: string): void { this.qualifications.update((x) => x.filter((y) => y !== q)); }
  protected addLink(): void { if (this.links().length < 6) this.links.update((l) => [...l, { label: '', url: '' }]); }
  protected setLink(i: number, k: 'label' | 'url', v: string): void { this.links.update((l) => l.map((x, j) => (j === i ? { ...x, [k]: v } : x))); }
  protected removeLink(i: number): void { this.links.update((l) => l.filter((_, j) => j !== i)); }
  protected linkBad(l: { label: string; url: string }): boolean { return !!l.url && !url.test(l.url.trim()); }

  protected setOpen(d: Day, on: boolean): void { this.hours.update((h) => { const n = { ...h }; if (on) n[d] = [{ open: '09:00', close: '18:00' }]; else delete n[d]; return n; }); }
  protected setTime(d: Day, i: number, k: 'open' | 'close', v: string): void { this.hours.update((h) => ({ ...h, [d]: (h[d] ?? []).map((x, j) => (j === i ? { ...x, [k]: v } : x)) })); }
  protected addBreak(d: Day): void { this.hours.update((h) => { const first = h[d]?.[0]; return first ? { ...h, [d]: [{ open: first.open, close: '12:00' }, { open: '14:00', close: first.close }] } : h; }); }
  protected removeBreak(d: Day): void { this.hours.update((h) => { const iv = h[d]; return iv && iv.length === 2 ? { ...h, [d]: [{ open: iv[0].open, close: iv[1].close }] } : h; }); }
  protected copyMonday(): void { const m = this.hours()['mon']; if (m) this.hours.update((h) => ({ ...h, ...Object.fromEntries((['tue', 'wed', 'thu', 'fri'] as Day[]).map((d) => [d, m.map((x) => ({ ...x }))])) })); }
  protected dayName(d: Day): string { return new Intl.DateTimeFormat(this.lang(), { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2024, 0, 1 + DAYS.indexOf(d)))); }

  protected setServices(ids: string[]): void { this.services.update((cur) => ids.map((id) => cur.find((s) => s.id === id) ?? { id, visible: true })); }
  protected patchService(id: string, k: 'description' | 'priceFrom' | 'priceTo' | 'visible', v: string | boolean): void {
    this.services.update((l) => l.map((s) => (s.id !== id ? s : { ...s, [k]: k === 'visible' ? v === true : k === 'description' ? text(String(v)) : num(String(v)) })));
  }
  protected priceBad(s: SelService): boolean { return (s.priceTo !== undefined && s.priceFrom === undefined) || (s.priceTo !== undefined && s.priceFrom !== undefined && s.priceTo < s.priceFrom); }
  protected readonly pricesBad = computed(() => this.services().some((s) => this.priceBad(s)));

  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) { this.form.markAllAsTouched(); const bad = (['dentistName', 'displayName', 'description'] as const).some((k) => this.form.controls[k].invalid) ? 'identity' : (['countryCode', 'city', 'address', 'lat', 'lng', 'region'] as const).some((k) => this.form.controls[k].invalid) ? 'location' : (['phone', 'whatsapp', 'website', 'instagram', 'facebook'] as const).some((k) => this.form.controls[k].invalid) ? 'contact' : 'address'; this.section.set(bad); return; }
    if (this.hoursBad()) { this.section.set('hours'); return; }
    if (this.pricesBad()) { this.section.set('services'); return; }
    if (this.links().some((l) => this.linkBad(l))) { this.section.set('contact'); return; }
    if (this.blocked().length) { this.section.set('publish'); return; }
    this.saved.emit({ profile: this.draft(), selections: this.selections() });
  }
}
