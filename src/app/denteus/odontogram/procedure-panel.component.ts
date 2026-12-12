import { ChangeDetectionStrategy, Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import type { TreatmentItem } from '../models/dental.models';
import { I18n } from '../../core/i18n/i18n.service';
import { DentalStore, PartialProcedureError } from '../services/dental-store.service';
import { PROCEDURE_CHART } from '../patients/procedure-chart';
import { SCOPES, SCOPE_KEY, buildProcedures, teethOfScope, type ProcedureScope } from '../patients/procedure-record';
import { parsePrice, procedureName } from '../patients/treatment-rules';
import { apiMessage } from '../../core/api/api.interceptor';
import { writeChart, type Chart } from './engine/chart';
import { editChart } from './engine/plan';

/**
 * The procedure row of the chart workspace: what was done or is planned, on which teeth, at what price.
 * Every screen writes the same TreatmentItem records through the store; this is the chart's way in.
 */
@Component({
  selector: 'den-procedure-panel',
  templateUrl: './procedure-panel.component.html',
  styleUrl: './procedure-panel.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProcedurePanelComponent {
  readonly patientId = input.required<string>();
  /** The working chart: saved together with the procedure so what was drawn and what was recorded stay in step. */
  readonly chart = input.required<Chart>();
  readonly teeth = input.required<readonly number[]>();
  /** Surfaces picked in the 3D workspace; recorded on a one-tooth procedure so the plan says where on the tooth. */
  readonly surfaces = input<TreatmentItem['surfaces']>(undefined);
  /** Asks the chart to highlight these teeth (a quadrant, an arch, the mouth). */
  readonly highlight = output<readonly number[]>();
  readonly closed = output<void>();

  protected readonly t = inject(I18n).t;
  private readonly store = inject(DentalStore);
  protected readonly catalog = this.store.catalog;
  protected readonly scopes = SCOPES;
  protected readonly nameOf = (id: string, name?: string) => procedureName(this.t, id, name);
  protected scopeName(s: ProcedureScope) { return this.t(SCOPE_KEY[s]); }

  protected readonly date = signal(new Date().toISOString().slice(0, 10));
  protected readonly procedure = signal('');
  protected readonly price = signal('');
  protected readonly done = signal(false); // a new procedure is planned until the dentist says it was performed
  protected readonly scope = signal<ProcedureScope>('teeth');
  protected readonly quadrant = signal<1 | 2 | 3 | 4>(1);
  protected readonly draw = signal(true);
  protected readonly invalid = signal(false);
  protected readonly drawable = computed(() => PROCEDURE_CHART[this.procedure()] ?? null);
  protected readonly perTooth = computed(() => this.scope() === 'teeth');
  protected readonly summary = computed(() => (this.scope() === 'teeth' ? (this.teeth().length ? this.t('procedure.teeth', { n: this.teeth().length, list: this.teeth().join(', ') + (this.teeth().length === 1 && this.surfaces()?.length ? ' · ' + this.surfaces()!.map((x) => this.t(`dc.a.${x}` as 'dc.a.mesial')).join(', ') : '') }) : this.t('procedure.hint')) : this.t(SCOPE_KEY[this.scope()])));

  constructor() {
    effect(() => {
      const first = this.catalog()[0];
      if (first && !this.procedure()) untracked(() => this.setProcedure(first.id));
    });
  }

  protected setProcedure(id: string): void {
    this.procedure.set(id);
    this.price.set(String(this.catalog().find((e) => e.id === id)?.price ?? ''));
    this.invalid.set(false);
  }
  protected setScope(s: ProcedureScope): void { this.scope.set(s); this.highlight.emit(teethOfScope(s, this.quadrant())); }
  protected setQuadrant(q: number): void { this.quadrant.set(q as 1 | 2 | 3 | 4); this.highlight.emit(teethOfScope('quadrant', q)); }

  /** Shown when the server refuses the save (a colleague changed the same tooth, no permission, offline). */
  protected readonly saveError = signal('');
  protected readonly saving = signal(false);

  protected async save(): Promise<void> {
    const entry = this.catalog().find((e) => e.id === this.procedure());
    const price = parsePrice(this.price());
    const teeth = this.scope() === 'teeth' ? this.teeth() : [];
    if (!entry || price === null || !/^\d{4}-\d{2}-\d{2}$/.test(this.date()) || (this.scope() === 'teeth' && !teeth.length)) { this.invalid.set(true); return; }
    const name = this.nameOf(entry.id, entry.name);
    const surf = this.surfaces();
    const items = buildProcedures({ procedure: entry.id, name, price, done: this.done(), date: this.date(), scope: this.scope(), quadrant: this.quadrant(), teeth }, () => crypto.randomUUID());
    if (surf?.length) for (const it of items) if (it.tooth && teeth.length === 1) it.surfaces = [...surf];
    const id = this.patientId();
    const before = this.chart();
    let chart = before;
    const edit = this.drawable();
    if (edit && this.draw() && teeth.length) { // done work shows as a finding on its teeth, planned work in the plan layer
      const out = editChart(chart, this.done() ? 'status' : 'plan', teeth, edit, { confirmed: true });
      if (out.kind !== 'confirm' && out.changed.length) chart = out.chart;
    }
    this.saveError.set(''); this.saving.set(true);
    try {
      // The chart as it was before any recorded work is the baseline the Initial view shows; the store takes it the first time.
      const res = await this.store.recordProcedure({ patientId: id, items, before: structuredClone(writeChart(before)) as unknown as Record<string, unknown>, after: structuredClone(writeChart(chart)) as unknown as Record<string, unknown>, date: this.date(), name, baselineNote: this.t('dc.exam.baseline') });
      if (res.chartError) this.store.persistenceError.set(this.t('procedure.chartNotSaved', { why: res.chartError })); // the procedure is saved; the chart changes stay on screen to save with Save
    } catch (e) {
      this.saveError.set(e instanceof PartialProcedureError ? this.t('procedure.partial', { saved: e.saved, total: e.total }) : apiMessage(e, this.t('er.denied')));
      this.saving.set(false); return;
    }
    this.saving.set(false);
    this.closed.emit();
  }
}
