import { LiveTeeth } from './live-teeth.service';
import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, HostListener, inject, input, linkedSignal, output, signal, untracked, viewChild } from '@angular/core';
import { I18n, type Key } from '../../core/i18n/i18n.service';
import { Documents } from '../documents/documents.service';
import { ALL_TEETH, WISDOM_TEETH, isBlankTooth, needsReview, newChart, readChart, writeChart, type Chart, type ChartPayload, type ImportIssue, type ToothRecord } from './engine/chart';
import type { ToothEdit } from './engine/edits';
import { chartPageHtml } from '../documents/chart-export';
import { exportFhir, exportJson, importFhir, importJson } from './engine/io';
import type { TreatmentItem } from '../models/dental.models';
import { compareExaminations, makeExamination, suggestedDiagnoses, type Examination, type PerioKind, type SuggestedDiagnosis } from './engine/exam';
import { editChart, plannedTeeth, setEdentulous, type ChartMode } from './engine/plan';
import { defaultState } from './engine/vendor/state/payload';
import { label } from './labels';
import { findingRows, planRows, reportHtml } from './chart-report';
import { classifyPerio, indexSummary, perioSummary } from './engine/perio';
import { NUMBERING_SYSTEMS, formatTooth, primaryOf, type NumberingSystem } from './engine/numbering';
import { patchCaseMeta, type CaseMeta } from './engine/perio';
import { PerioGraphComponent } from './perio-graph.component';
import { PerioSummaryComponent } from './perio-summary.component';
import { PerioSheetComponent } from './perio-sheet.component';
import { PerioEditorComponent } from './perio-editor.component';
import { PeriodontogramComponent, type PerioSel } from './perio-chart.component';
import { toothViz } from './perio-viz';
import { toothTimeline, type ToothSnapshot } from './engine/tooth-history';
import { ProcedurePanelComponent } from './procedure-panel.component';
import { ToothEditorComponent } from './tooth-editor.component';
import { ToothFilesComponent } from './tooth-files.component';
import { DentalStore } from '../services/dental-store.service';
import { apiMessage } from '../../core/api/api.interceptor';
import { Tooth3dComponent } from './tooth-3d.component';
import { type CubeSurface } from './surface-cube.component';
import { CrownTopComponent } from './crown-top.component';
import { ToothTileComponent } from './tooth-tile.component';

const NUMBERING_KEY = 'dontalist.numbering';
function storedNumbering(): NumberingSystem {
  try { return NUMBERING_SYSTEMS.find((s) => s === (localStorage.getItem(NUMBERING_KEY) ?? localStorage.getItem('dentaleus.numbering'))) ?? 'fdi'; } catch { return 'fdi'; }
}

type Tab = 'perio' | 'findings' | 'history';
interface Pending { edit: ToothEdit | 'edentulous'; teeth: number[]; diverging: number[]; erases: { tooth: number; fields: string[] }[] }

/**
 * The patient's dental chart. Holds this patient's chart and nothing global: a new patient means a new
 * component instance (the parent keys it by patient id), so no state can leak between patients.
 * Saves the engine's plain-JSON payload after every accepted edit; history is explicit examination records.
 */
@Component({
  selector: 'den-dental-chart',
  imports: [PeriodontogramComponent, ProcedurePanelComponent, PerioGraphComponent, ToothFilesComponent, ToothTileComponent, CrownTopComponent, Tooth3dComponent, ToothEditorComponent, PerioEditorComponent, PerioSummaryComponent, PerioSheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dental-chart.component.html',
  styleUrl: './dental-chart.component.css',
})
export class DentalChartComponent {
  protected readonly liveTeeth = inject(LiveTeeth);
  /** Both pictures of a tooth (front and biting side) are on the canvas: until then the cell shows one loading block. */
  protected toothReady(n: number): boolean { const d = this.liveTeeth.drawn(); return d.has(this.liveTeeth.key(n, 'front')) && d.has(this.liveTeeth.key(n, 'top')); }
  private readonly archesEl = viewChild<ElementRef<HTMLElement>>('arches');
  private readonly attachLive = effect(() => { const el = this.archesEl()?.nativeElement ?? null; if (el) this.liveTeeth.attach(el); });
  private readonly detachLive = inject(DestroyRef).onDestroy(() => { const el = this.archesEl()?.nativeElement; if (el) this.liveTeeth.detach(el); });

  private readonly i18n = inject(I18n);
  private readonly docs = inject(Documents);
  protected readonly store = inject(DentalStore);
  protected readonly t = this.i18n.t;

  readonly patientId = input.required<string>();
  /** Stored chart payload for this patient (undefined = never charted). */
  readonly raw = input<unknown>(undefined);
  /** For the printed report only. */
  readonly patientName = input('');
  readonly clinicName = input('');
  readonly examinations = input<readonly Examination[]>([]);
  /** History view: nothing can be edited, side and top views are shown together. Procedures are added from the toolbar. */
  readonly readonlyView = input(false);
  readonly hideSaveExam = input(false);
  readonly selection = output<readonly number[]>();
  readonly save = output<ChartPayload>();
  readonly examSave = output<Examination>();
  /** Emitted when someone chooses to continue with the repaired copy of a chart that could not be read cleanly. */
  readonly recover = output<{ chart: ChartPayload; issues: ImportIssue[] }>();

  protected readonly source = computed(() => (this.raw() == null ? { chart: newChart(), issues: [] } : readChart(this.raw())));
  /** An unreadable stored chart is never overwritten: the chart stays locked until someone looks at it. */
  protected readonly locked = computed(() => this.source().chart === null || needsReview(this.source().issues));
  /** Readable but changed on load: editing stays off until someone chooses to keep a copy of the original and continue. */
  protected readonly reviewable = computed(() => this.source().chart !== null && needsReview(this.source().issues));
  protected keepAndContinue(): void { const s = this.source(); if (s.chart) this.recover.emit({ chart: writeChart(s.chart), issues: s.issues }); }
  protected readonly chart = linkedSignal<Chart>(() => this.source().chart ?? newChart());
  protected readonly mode = signal<ChartMode>('status');
  protected readonly numberings = NUMBERING_SYSTEMS;
  protected readonly numbering = signal<NumberingSystem>(storedNumbering());
  protected setNumbering(v: string): void {
    const s = NUMBERING_SYSTEMS.find((x) => x === v) ?? 'fdi';
    this.numbering.set(s);
    try { localStorage.setItem(NUMBERING_KEY, s); } catch { /* preference only; private mode just forgets it */ }
  }
  protected num(n: number): string { return formatTooth(String(this.shown().status.get(n)?.toothSelection) === 'milktooth' ? primaryOf(n) : n, this.numbering()); }
  protected numLabel(s: NumberingSystem): Key { return `dc.num.${s}`; }
  protected readonly selected = signal<readonly number[]>([]);
  private readonly emitSelection = effect(() => this.selection.emit(this.selected()));
  protected readonly tab = signal<Tab>('findings');
  protected readonly pending = signal<Pending | null>(null);
  protected readonly notice = signal('');
  protected readonly viewing = signal<Examination | null>(null);
  protected readonly comparing = signal<Examination | null>(null);
  protected readonly issuesOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly examDate = signal('');
  protected readonly examExaminer = signal('');
  protected readonly examNote = signal('');

  protected readonly tabs: { id: Tab; key: Key; icon: string }[] = [{ id: 'perio', key: 'dc.tab.perio', icon: 'fa-chart-line' }, { id: 'findings', key: 'dc.tab.findings', icon: 'fa-stethoscope' }, { id: 'history', key: 'dc.tab.history', icon: 'fa-clock-rotate-left' }]
  protected tabCount(id: Tab): number { return id === 'findings' ? this.diagnoses().filter((d) => !this.isConfirmed(d)).length : id === 'history' ? this.examinations().length : 0; };
  protected readonly upper = ALL_TEETH.slice(0, 16);
  protected readonly lower = ALL_TEETH.slice(16);
  /** What is drawn: a saved examination (read-only) or the working chart. */
  protected readonly shown = computed<Chart>(() => {
    const v = this.viewing();
    return v ? (readChart(v.chart).chart ?? this.chart()) : this.chart();
  });
  /** Adding a procedure makes the history view editable until it is saved or cancelled. */
  protected readonly procMode = signal(false);
  /** The perio site chosen in the table or the 3D view: one signal, so both always show the same one. */
  protected readonly perioSel = signal<PerioSel | null>(null);
  /** The compact Initial / Current / Plan switch is shown on the patient page; editing is available either way. */
  protected readonly historyBar = computed(() => this.readonlyView());
  protected readonly readOnly = computed(() => this.locked() || this.viewing() !== null);
  /** From the open tooth: keep it selected and move to the procedure row. */
  protected readonly procSurfaces = signal<TreatmentItem['surfaces']>(undefined);
  protected addFromOverlay(): void { const s = this.areas().filter((a) => ['buccal', 'mesial', 'occlusal', 'distal', 'lingual'].includes(a)); this.procSurfaces.set(s.length && this.editTeeth().length === 1 ? (s as TreatmentItem['surfaces']) : undefined); this.selected.set(this.editTeeth()); this.procMode.set(true); this.closeTooth(); }
  /** Leave procedure mode. Saving a procedure updates the stored chart, which resets this one; cancelling keeps any unsaved chart changes. */
  protected endProc(): void {
    this.procMode.set(false); this.selected.set([]); this.open3d.set(null);
  }
  /** Wisdom teeth can be hidden for a cleaner chart, but never when something is recorded on them. */
  /** Display only, per browser: not part of the chart. */

  protected readonly hiddenFn = (n: number) => this.hiddenTooth(n);
  protected readonly numFn = (n: number) => this.num(n);
  protected hiddenTooth(n: number): boolean {
    const c = this.chart();
    return !c.globals.wisdomVisible && WISDOM_TEETH.includes(n) && isBlankTooth(c, n);
  }
  protected setGlobal(key: 'wisdomVisible' | 'showHealthyPulp' | 'showBase', on: boolean): void {
    if (this.readOnly()) return;
    this.commit({ ...this.chart(), globals: { ...this.chart().globals, [key]: on } });
  }
  protected readonly planned = computed(() => plannedTeeth(this.chart()));
  protected readonly firstSelected = computed(() => this.selected()[0] ?? null);
  protected readonly firstState = computed<ToothRecord | null>(() => {
    const n = this.firstSelected();
    return n === null ? null : this.stateOf(n);
  });
  protected readonly diagnoses = computed<SuggestedDiagnosis[]>(() => suggestedDiagnoses(this.shown()));
  protected readonly dismissed = computed(() => {
    const out: { tooth: number; key: string }[] = [];
    for (const [n, s] of this.shown().status) for (const [key, mode] of s.dxOverrides as Map<string, string>) if (mode === 'suppress') out.push({ tooth: n, key });
    return out;
  });
  protected readonly diff = computed(() => {
    const other = this.comparing();
    return other ? compareExaminations(other, makeExamination(this.patientId(), this.chart(), { id: 'working', date: '9999-12-31' })) : null;
  });
  protected readonly issues = computed(() => this.source().issues);

  protected stateOf(n: number): ToothRecord {
    const c = this.shown();
    return (this.mode() === 'plan' ? c.plan?.get(n) : null) ?? c.status.get(n) ?? defaultState();
  }
  protected findingsOf(n: number): ToothRecord | null { return this.mode() === 'plan' ? (this.shown().status.get(n) ?? null) : null; }
  protected isPlanned(n: number): boolean { return this.planned().includes(n); }
  protected toothLabel(n: number): string { return `${this.num(n)}${this.isPlanned(n) ? ' · ' + this.t('dc.planned') : ''}`; }
  protected name(code: string): string { return label(code, this.i18n.lang()); }
  protected today(): string { return new Date().toISOString().slice(0, 10); }

  protected pick(n: number, ev: MouseEvent): void {
    const cur = this.selected();
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey) this.selected.set(cur.includes(n) ? cur.filter((x) => x !== n) : [...cur, n]);
    else this.selected.set([n]);
    // A click only selects (Shift/Ctrl builds a group). A workspace that is already open follows a plain click to the new tooth.
    if (!(ev.ctrlKey || ev.metaKey || ev.shiftKey) && this.open3d() !== null) this.open3d.set(n);
    if (this.areasTooth !== n) { this.areas.set([]); this.areasTooth = n; }
  }
  /** Opens the tooth workspace on purpose: the first selected tooth, or the one given (double-click). */
  protected openTooth(n: number | undefined = this.selected()[0]): void {
    if (n === undefined) return;
    if (!this.selected().includes(n)) this.selected.set([n]);
    if (this.areasTooth !== n) this.areas.set([]);
    this.areasTooth = n; this.open3d.set(n);
    if (typeof document !== 'undefined') { if (document.activeElement instanceof HTMLElement && !document.activeElement.closest('.ov')) this.opener = document.activeElement; setTimeout(() => document.querySelector<HTMLElement>('den-dental-chart .ov')?.focus()); }
  }
  /** The teeth the overlay edits: the whole group when the open tooth belongs to it. */
  protected editTeeth(): readonly number[] { const n = this.open3d(); return n !== null && this.selected().includes(n) ? this.selected() : n === null ? [] : [n]; }
  /** The tooth shown in the 3D overlay; closing it leaves the selection alone. */
  protected readonly open3d = signal<number | null>(null);
  protected readonly pulp3d = signal(false);
  /** Gums and probing drawn around the open tooth, and the earlier exam its changes are measured against. */
  protected readonly perio3d = signal(false);
  protected readonly compareTo = signal<Examination | null>(null);
  protected examById(id: string): Examination | null { return this.examinations().find((e) => e.id === id) ?? null; }
  protected readonly perioViz3d = computed(() => { const n = this.open3d(); return this.perio3d() && n !== null ? toothViz(this.shown(), n) : null; });
  protected readonly perioBefore3d = computed(() => { const n = this.open3d(), e = this.compareTo(); const c = e ? readChart(e.chart).chart : null; return n !== null && c ? toothViz(c, n) : null; });
  protected readonly otab = signal<'surf' | 'tooth' | 'endo' | 'wear' | 'plan' | 'history'>('surf');
  protected readonly otabs = ['surf', 'tooth', 'endo', 'wear', 'plan', 'history'] as const;
  /** A tooth that is not natural has no surfaces to chart, so the panel opens on the tooth itself. */
  protected tabNow(n: number): 'surf' | 'tooth' | 'endo' | 'wear' | 'plan' | 'history' {
    const sel = String(this.stateOf(n).toothSelection);
    return this.otab() === 'surf' && sel !== 'tooth-base' && sel !== 'milktooth' ? 'tooth' : this.otab();
  }
  protected tabName(k: string): string { return this.t(`dc.ot.${k}` as 'dc.ot.surf'); }
  /** How far the 3D tooth is pulled apart into its surfaces and horns (0 = whole). */
  protected readonly explode3d = signal(0);
  /** Areas picked in the 3D view: crown surfaces and thirds of the root. */
  protected readonly areas = signal<readonly string[]>([]);
  protected readonly hovered3d = signal<string | null>(null);
  /** The roots of the open tooth, reported by the 3D view (a molar has up to three). */
  /** The colour key of the realistic chart; the shader uses the same values. */
  protected readonly legend = [
    ['#8c0d1a', 'caries'], ['#6b7890', 'amalgam'], ['#29b8d9', 'composite'], ['#9fd640', 'glass'], ['#f580ad', 'temporary'], ['#bfd9f2', 'sealant'],
    ['#b3d1f7', 'crown'], ['#c29eeb', 'bridge'], ['#9eebe0', 'veneer'], ['#fac773', 'inlay'], ['#e63333', 'extraction'], ['#ff8c1a', 'replace'], ['#4080f2', 'needed'],
    ['#e6739b', 'resorption'], ['#d9626b', 'pulp'], ['#a1101f', 'pulpitis'], ['#3a3a3a', 'necrosis'], ['#e49aa6', 'endo'],
  ] as const;
  protected legendName(k: string): string { return this.t(`dc.lg.${k}` as 'dc.lg.title'); }
  protected readonly roots3d = signal<{ slot: number; key: string }[]>([]);
  /** A zone clicked on a top-view tile: it cycles clean → caries → filling like the cube faces. */
  protected pickSurface(n: number, id: string): void { this.selected.set([n]); this.cube(n, id as CubeSurface); }
  /** A click on a zone adds it to the selection, or removes it when it is already selected. */
  protected pickArea(id: string): void {
    const cur = this.areas();
    this.areas.set(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
  }
  /** The tooth the picked zones belong to: the selection survives closing and reopening the workspace on it. */
  private areasTooth: number | null = null;
  private opener: HTMLElement | null = null;
  protected closeTooth(): void {
    this.open3d.set(null);
    if (typeof document !== 'undefined') setTimeout(() => { const t = document.querySelector<HTMLElement>('den-dental-chart .tc.sel button'); (this.opener?.isConnected ? this.opener : t)?.focus(); });
  }
  /** Keeps Tab inside the open workspace. */
  protected trapTab(e: Event, back: boolean): void {
    const root = (e.currentTarget as HTMLElement), f = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])')].filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], at = document.activeElement;
    if (back && (at === first || at === root)) { e.preventDefault(); last.focus(); } else if (!back && at === last) { e.preventDefault(); first.focus(); }
  }
  /** Dental names for this tooth: front teeth have an incisal edge and a labial face, upper teeth a palatal face. */
  protected readonly areaNames = computed<Record<string, string>>(() => {
    const n = this.open3d() ?? 0, front = n % 10 <= 3, upper = n < 30, t = this.t;
    const names: Record<string, string> = {
      occlusal: t(front ? 'dc.a.incisal' : 'dc.a.occlusal'), buccal: t(front ? 'dc.a.labial' : 'dc.a.buccal'), lingual: t(upper ? 'dc.a.palatal' : 'dc.a.lingual'),
      mesial: t('dc.a.mesial'), distal: t('dc.a.distal'), cervical: t('dc.a.cervical'),
    };
    const many = this.roots3d().length > 1;
    for (const r of this.roots3d()) names[`root-${r.slot}`] = many ? t(`dc.root.${r.key}` as 'dc.root.p') : t('dc.a.radicular');
    return names;
  });
  protected readonly areaText = computed(() => this.areas().map((a) => this.areaNames()[a] ?? a).join(' · '));
  protected selectCoronal(): void { this.areas.set(['occlusal', 'buccal', 'lingual', 'mesial', 'distal']); }
  protected selectRadicular(): void { this.areas.set(this.roots3d().map((r) => `root-${r.slot}`)); }
  protected readonly areaSurfaces = computed(() => this.areas().filter((a) => ['occlusal', 'buccal', 'lingual', 'mesial', 'distal'].includes(a)));
  protected readonly areaRoots = computed(() => this.areas().filter((a) => a.startsWith('root-')));
  /** Selected roots that are fractured / not (a fracture belongs to one root, so only whole roots are toggled). */
  protected readonly pickedRoots = computed(() => this.areas().filter((a) => a.startsWith('root-')).map((a) => Number(a.slice(5))));
  protected rootBroken(k: number): boolean { const n = this.open3d(); return n !== null && !!(this.stateOf(n) as unknown as Record<string, boolean>)[`brokenRoot${k}`]; }
  protected allBroken(): boolean { const ks = this.pickedRoots(); return ks.length > 0 && ks.every((k) => this.rootBroken(k)); }
  protected toggleBroken(): void {
    const n = this.open3d(); if (n === null) return;
    const ks = this.pickedRoots(), on = !this.allBroken();
    for (const k of ks) this.apply({ kind: 'flag', field: `brokenRoot${k}`, on } as ToothEdit, false, [n]);
  }
  /** Applies a condition to every selected area of the open tooth. */
  protected applyAreas(what: 'caries' | 'filling' | 'clean'): void {
    const n = this.open3d(); if (n === null) return;
    const t = this.stateOf(n);
    const to = (e: ToothEdit) => this.apply(e, false, [n]);
    for (const s of this.areaSurfaces()) {
      if (what === 'caries') { if (t.fillingSurfaces.has(s)) to({ kind: 'fillingSurface', surface: s, on: false }); to({ kind: 'caries', surface: s, on: true }); }
      else if (what === 'filling') {
        if (this.stateOf(n).fillingMaterial === 'none') to({ kind: 'fillingMaterial', value: 'composite' });
        to({ kind: 'caries', surface: s, on: false }); to({ kind: 'fillingSurface', surface: s, on: true });
      } else { to({ kind: 'caries', surface: s, on: false }); to({ kind: 'fillingSurface', surface: s, on: false }); }
    }
    // A horn is marked treated (green) or cleared; decay belongs to the crown surfaces.
    for (const k of this.pickedRoots()) {
      to({ kind: 'flag', field: `rootWork${k}`, on: what === 'filling' } as ToothEdit);
    }
  }
  /** Everything recorded for the overlay's tooth, newest first: each examination with what changed since the one before, and its procedures. */
  protected readonly toothHistory = computed(() => {
    const n = this.open3d();
    if (n === null) return [];
    return toothTimeline(n, this.examinations(), this.store.patients().find((p) => p.id === this.patientId())?.plan ?? []);
  });
  /** One line per recorded finding, in the words the chart uses elsewhere. */
  protected snapshotText(s: ToothSnapshot): string {
    const t = this.t, p: string[] = [];
    if (s.caries.length) p.push(`${t('dc.3d.caries')} ${s.caries.join(', ')}`);
    if (s.fillings.length) p.push(`${t('dc.3d.fillings')} ${s.fillings.map((f) => `${f.surface} ${f.material}`).join(', ')}`);
    for (const x of [s.restoration, s.endo, s.pulp, s.apical, s.mobility && `${t('dc.hist.mobility')} ${s.mobility}`]) if (x) p.push(x);
    if (s.perio) p.push(`${t('dc.perio.pd')} ${s.perio.maxPd} · ${t('dc.perio.cal')} ${s.perio.maxCal} · ${t('dc.hist.bop')} ${s.perio.bop}`);
    return p.length ? p.join(' · ') : t('dc.3d.clean');
  }
  /** Click a face: clean → caries → filling → clean. */
  protected cube(n: number, s: CubeSurface): void {
    const t = this.stateOf(n);
    const to = (e: ToothEdit) => this.apply(e, false, [n]);
    if (t.fillingSurfaces.has(s)) to({ kind: 'fillingSurface', surface: s, on: false });
    else if (t.caries.has('caries-' + s)) {
      if (t.fillingMaterial === 'none') to({ kind: 'fillingMaterial', value: 'composite' });
      to({ kind: 'caries', surface: s, on: false });
      to({ kind: 'fillingSurface', surface: s, on: true });
    } else to({ kind: 'caries', surface: s, on: true });
  }
  protected selectArch(teeth: readonly number[]): void { this.selected.set(teeth); }

  /** Every change to the working chart goes through here so it can be undone (Ctrl+Z) and redone (Ctrl+Y). */
  private readonly undoStack = signal<Chart[]>([]);
  private readonly redoStack = signal<Chart[]>([]);
  protected readonly canUndo = computed(() => this.undoStack().length > 0 && !this.readOnly());
  protected readonly canRedo = computed(() => this.redoStack().length > 0 && !this.readOnly());
  private commit(next: Chart): void {
    this.undoStack.update((u) => [...u.slice(-49), this.chart()]);
    this.redoStack.set([]);
    this.chart.set(next);
  }

  /** What is stored, as text: the working chart differs from it exactly when there is something to save. */
  private readonly storedJson = computed(() => JSON.stringify(writeChart(this.source().chart ?? newChart())));
  protected readonly dirty = computed(() => !this.locked() && this.viewing() === null && JSON.stringify(writeChart(this.chart())) !== this.storedJson());
  protected readonly chartSaving = signal(false);
  protected readonly saveMessage = signal<{ ok: boolean; text: string } | null>(null);
  private draftKey = (): string => `dontalist.chartDraft.${this.patientId()}`;
  /** Unsaved changes survive a reload or a failed save: they are kept in this browser until confirmed or discarded. */
  private readonly keepDraft = effect(() => {
    const dirty = this.dirty(), json = dirty ? JSON.stringify(writeChart(this.chart())) : null, key = this.draftKey();
    untracked(() => { try { if (json) localStorage.setItem(key, json); else localStorage.removeItem(key); } catch { /* storage unavailable: the changes stay in memory */ } });
  });
  private restoredFor = '';
  private readonly restoreDraft = effect(() => {
    const id = this.patientId(), locked = this.locked(), stored = this.storedJson();
    if (this.restoredFor === id || locked) return;
    this.restoredFor = id;
    untracked(() => {
      try {
        const raw = localStorage.getItem(this.draftKey());
        if (!raw || raw === stored) return;
        const r = readChart(JSON.parse(raw));
        if (r.chart && !needsReview(r.issues)) { this.chart.set(r.chart); this.saveMessage.set({ ok: true, text: this.t('dc.draftRestored') }); }
      } catch { /* an unreadable draft is ignored */ }
    });
  });
  @HostListener('window:beforeunload', ['$event']) protected warnUnsaved(e: BeforeUnloadEvent): void { if (this.dirty()) e.preventDefault(); }
  /** The explicit confirmation: stores the working chart. On failure the working chart stays exactly as it was. */
  protected async saveFindings(): Promise<boolean> {
    if (!this.dirty() || this.chartSaving()) return false;
    const attempt = this.chart(), payload = writeChart(attempt);
    this.chartSaving.set(true); this.saveMessage.set(null);
    try {
      await this.store.saveChart(this.patientId(), payload as unknown as Record<string, unknown>);
      this.undoStack.set([]); this.redoStack.set([]);
      this.save.emit(payload);
      this.saveMessage.set({ ok: true, text: this.t('dc.savedOk') });
      return true;
    } catch (e) {
      this.chart.set(attempt); // a failed save may have reloaded the stored chart; the dentist's changes are put back
      this.saveMessage.set({ ok: false, text: this.t('dc.saveFailed', { why: apiMessage(e) }) });
      return false;
    } finally { this.chartSaving.set(false); }
  }
  /** A patient may have no odontogram: nothing is created until the dentist starts one (the first Save creates it). */
  protected readonly started = signal(false);
  protected readonly hasChart = computed(() => !this.historyBar() || this.raw() != null || this.started() || this.dirty());
  protected readonly perioKind = signal<PerioKind>('review');
  protected readonly perioNote = signal('');
  /** A periodontal exam is its own record: it stores the chart as charted (no procedure, no price) and freezes it with a kind. Missing sites stay missing. */
  protected async recordPerioExam(): Promise<void> {
    if (this.chartSaving() || this.readOnly()) return;
    if (this.dirty() && !(await this.saveFindings())) return;
    this.chartSaving.set(true);
    try {
      await this.store.recordExam(this.patientId(), makeExamination(this.patientId(), this.chart(), { id: crypto.randomUUID(), date: this.today(), note: this.perioNote().trim() || undefined, kind: this.perioKind() }));
      this.perioNote.set(''); this.saveMessage.set({ ok: true, text: this.t('dc.perio.exam.done') });
    } catch (e) { this.saveMessage.set({ ok: false, text: this.t('dc.perio.exam.failed', { why: apiMessage(e) }) }); }
    finally { this.chartSaving.set(false); }
  }
  protected kindLabel(k: PerioKind): string { return this.t(`dc.perio.kind.${k}` as never); }
  protected discardChanges(): void {
    this.chart.set(this.source().chart ?? newChart()); this.undoStack.set([]); this.redoStack.set([]); this.saveMessage.set(null); this.pending.set(null);
  }
  protected undo(): void {
    const u = this.undoStack(); if (!u.length || this.readOnly()) return;
    this.redoStack.update((r) => [...r, this.chart()]); this.undoStack.set(u.slice(0, -1));
    this.chart.set(u[u.length - 1]);
  }
  protected redo(): void {
    const r = this.redoStack(); if (!r.length || this.readOnly()) return;
    this.undoStack.update((u) => [...u, this.chart()]); this.redoStack.set(r.slice(0, -1));
    this.chart.set(r[r.length - 1]);
  }
  protected onKey(e: KeyboardEvent): void {
    const el = e.target as HTMLElement | null;
    if (!(e.ctrlKey || e.metaKey) || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName ?? '')) return;
    const k = e.key.toLowerCase();
    if (k === 'z' && !e.shiftKey) { e.preventDefault(); this.undo(); } else if (k === 'y' || (k === 'z' && e.shiftKey)) { e.preventDefault(); this.redo(); }
  }

  protected apply(edit: ToothEdit, confirmed = false, teeth: readonly number[] = this.selected()): void {
    if (this.readOnly() || !teeth.length) return;
    this.notice.set('');
    const out = editChart(this.chart(), this.mode(), teeth, edit, { confirmed, erasureConfirmed: confirmed });
    if (out.kind === 'confirm') { this.pending.set({ edit, teeth: [...teeth], diverging: out.teeth, erases: out.erases ?? [] }); return; }
    this.pending.set(null);
    if (out.rejected.length) this.notice.set(out.rejected.map((r) => `${r.tooth}: ${r.reason}`).join(' · '));
    if (out.changed.length) this.commit(out.chart);
  }
  /** Full braces mode: bonded brackets, molar bands and one archwire on a whole arch (or both), or all removed. */
  protected braces(which: string): void {
    const teeth = which === 'upper' ? this.upper : which === 'lower' ? this.lower : this.upper.concat(this.lower);
    if (which) this.apply({ kind: 'enum', field: 'orthoAppliance', value: which === 'none' ? 'none' : 'braces' }, false, teeth);
  }
  protected edentulous(confirmed = false): void {
    if (this.readOnly()) return;
    const out = setEdentulous(this.chart(), this.mode(), { confirmed, erasureConfirmed: confirmed });
    if (out.kind === 'confirm') { this.pending.set({ edit: 'edentulous', teeth: [...ALL_TEETH], diverging: out.teeth, erases: out.erases ?? [] }); return; }
    this.pending.set(null);
    if (out.changed.length) this.commit(out.chart);
  }
  protected confirmPending(): void {
    const p = this.pending();
    if (!p) return;
    if (p.edit === 'edentulous') this.edentulous(true); else this.apply(p.edit, true, p.teeth);
  }

  protected patchMeta(p: Partial<CaseMeta>): void {
    if (this.readOnly()) return;
    this.commit(patchCaseMeta(this.chart(), p));
  }
  protected readonly incoming = signal<{ chart: Chart; issues: number } | null>(null);
  protected download(kind: 'json' | 'fhir'): void {
    const text = kind === 'json' ? exportJson(this.shown()) : exportFhir(this.shown());
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `dental-chart-${this.patientId()}.${kind === 'json' ? 'json' : 'fhir.json'}`; a.click();
    URL.revokeObjectURL(url);
  }
  protected exportSvg(blank: boolean): void {
    const url = URL.createObjectURL(new Blob([this.docs.standaloneChart(this.raw(), blank)], { type: 'image/svg+xml' }));
    const a = document.createElement('a');
    a.href = url; a.download = `dental-chart-${blank ? 'blank' : this.patientId()}.svg`; a.click();
    URL.revokeObjectURL(url);
  }
  protected printChart(blank: boolean): void {
    this.docs.print(chartPageHtml(this.docs.standaloneChart(this.raw(), blank), {
      title: this.t('dc.export.title'), patient: blank ? '' : this.patientName(), date: blank ? '' : (this.viewing()?.date ?? new Date().toISOString().slice(0, 10)), lang: this.i18n.lang(), clinic: this.clinicName(), logo: this.docs.clinicLogo(),
    }));
  }
  protected printReport(): void {
    const t = this.t, c = this.shown(), lang = this.i18n.lang();
    const tpl = this.docs.templateFor('report');
    const html = reportHtml({
      clinic: this.clinicName(), patient: this.patientName(), date: this.viewing()?.date ?? new Date().toISOString().slice(0, 10), lang, dir: 'ltr',
      findings: findingRows(c, lang, undefined, (n) => this.num(n)), planned: this.viewing() ? [] : planRows(c, lang, (n) => this.num(n)),
      suggested: this.diagnoses().map((d) => `${this.num(d.tooth)} · ${d.display}${d.icd10 ? ` (${d.icd10})` : ''}`),
      labels: { title: t('dc.report.title'), patient: t('dc.report.patient'), date: t('dc.report.date'), findings: t('dc.report.findings'), planned: t('dc.report.planned'), plannedNote: t('dc.report.plannedNote'),
        suggested: t('dc.report.suggested'), suggestedNote: t('dc.report.suggestedNote'), none: t('dc.report.none') },
    }, tpl, this.docs.chartFor('report', tpl, this.raw(), 'status'));
    this.docs.print(html);
  }
  protected async pickFile(e: Event): Promise<void> {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || this.readOnly()) return;
    const text = await file.text();
    const r = text.includes('"resourceType"') ? importFhir(text) : importJson(text);
    if (!r.chart) { this.notice.set(this.t('dc.import.bad', { why: r.error ?? r.issues[0]?.message ?? '' })); return; }
    this.notice.set('');
    this.incoming.set({ chart: r.chart, issues: r.issues.length });
  }
  protected applyImport(): void {
    const inc = this.incoming();
    if (!inc) return;
    this.commit(inc.chart); this.incoming.set(null); this.selected.set([]);
  }
  protected setDx(d: { tooth: number; key: string }, mode: 'add' | 'suppress' | null): void { this.apply({ kind: 'dxOverride', key: d.key, mode }, false, [d.tooth]); }
  protected isConfirmed(d: SuggestedDiagnosis): boolean {
    const o = this.shown().status.get(d.tooth)?.dxOverrides as Map<string, string> | undefined;
    return o?.get(d.key) === 'add';
  }

  protected openSave(): void { this.examDate.set(this.today()); this.saving.set(true); }
  protected saveExam(): void {
    const date = this.examDate();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || this.locked()) return;
    this.examSave.emit(makeExamination(this.patientId(), this.chart(), { id: crypto.randomUUID(), date, examiner: this.examExaminer().trim() || undefined, note: this.examNote().trim() || undefined }));
    this.saving.set(false); this.examNote.set('');
  }
  /** Read-only chart modes: the first saved examination, the chart as it is now, or the planned work. */
  protected setView(k: 'initial' | 'current' | 'plan'): void {
    if (k === 'initial') { const first = this.examinations()[0]; if (first) this.view(first); return; }
    this.view(null);
    this.mode.set(k === 'plan' ? 'plan' : 'status');
  }
  protected view(e: Examination | null): void { this.viewing.set(e); this.selected.set([]); this.pending.set(null); }
  protected inputValue(e: Event): string { return (e.target as HTMLInputElement).value; }
  protected fieldDiff(v: unknown): string { const s = JSON.stringify(v); return s === undefined ? '–' : s.length > 40 ? s.slice(0, 37) + '…' : s; }
}
