import { RouterLink } from '@angular/router';
import { ChangeDetectionStrategy, Component, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { I18n, Key } from '../../core/i18n/i18n.service';
import { PAYMENT_METHODS, PaymentMethod } from '../models/dental.models';
import { DentalStore } from '../services/dental-store.service';
import { paymentsCsv } from './payments-csv';
import { PracticeStore } from '../practice/practice-store.service';
import { ReportsApi } from '../../core/api/reports-api.service';
import { Overdue, Owed, Period, Report, buildReport, expensesByCategory, expensesIn, overdueInvoices, periodRange, receivables } from './report-rules';

const PERIOD_KEY: Record<Period, Key> = { today: 'reports.today', month: 'reports.month', '30d': 'reports.30d', year: 'reports.year' };
const METHOD_KEY: Record<PaymentMethod, Key> = { cash: 'pay.cash', card: 'pay.card', transfer: 'pay.transfer', cheque: 'pay.cheque', other: 'pay.other' };

/** How the clinic is doing: money received, visits kept and missed, and who did the work. */
@Component({
  selector: 'den-reports',
  imports: [RouterLink],
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ds-page' },
})
export class ReportsComponent {
  protected readonly store = inject(DentalStore);
  protected readonly i18n = inject(I18n);
  private readonly reportsApi = inject(ReportsApi);
  /** Server mode: what the backend summed for the chosen period (null until it answers). */
  private readonly remote = signal<{ report: Report | null; owed: Owed | null; overdue: Overdue | null }>({ report: null, owed: null, overdue: null });
  protected readonly overdue = computed(() => { if (this.store.server) return this.remote().overdue; const now = this.now(); return now ? overdueInvoices(this.store.patients(), now, this.store.currency()) : null; });
  protected expKey = (c: string): Key => `exp.${c}` as Key;
  protected readonly spentBy = computed(() => { const now = this.now(); return now && this.practice.loaded() ? expensesByCategory(this.practice.expenses(), this.period(), now) : []; });
  protected readonly owed = computed(() => (this.store.server ? this.remote().owed : receivables(this.store.patients(), this.store.currency())));
  private readonly practice = inject(PracticeStore);
  /** Money spent in the period (Practice → Expenses); null until the practice data has loaded. */
  protected readonly spent = computed(() => { const now = this.now(); return now && this.practice.loaded() ? expensesIn(this.practice.expenses(), this.period(), now) : null; });
  protected readonly t = this.i18n.t;
  protected readonly periods = Object.keys(PERIOD_KEY) as Period[];
  protected readonly periodKey = PERIOD_KEY;
  protected readonly methods = PAYMENT_METHODS;
  protected readonly methodKey = METHOD_KEY;

  protected readonly period = signal<Period>('month');
  /** Set in the browser only: the server's clock and time zone are not the clinic's. */
  private readonly now = signal<Date | null>(null);

  constructor() {
    afterNextRender(() => { this.now.set(new Date()); void this.practice.init(); });
    effect(() => {
      const now = this.now();
      if (!this.store.server || !now || !this.store.loaded()) return;
      const { from, to } = periodRange(this.period(), now), dentists = this.store.dentists();
      void Promise.all([this.reportsApi.summary(from, to, dentists), this.reportsApi.receivables(), this.reportsApi.overdue()])
        .then(([report, owed, overdue]) => this.remote.set({ report, owed, overdue }))
        .catch(() => this.store.loadFailed.set(true));
    });
  }

  protected readonly report = computed(() => {
    const now = this.now();
    if (this.store.server) return this.remote().report;
    if (!now || !this.store.loaded()) return null;
    return buildReport({ patients: this.store.patients(), appointments: this.store.appointments(), dentists: this.store.dentists() }, this.period(), now, this.store.currency());
  });

  protected readonly peak = computed(() => Math.max(1, ...(this.report()?.series.map((b) => b.amount) ?? [])));
  protected readonly mostVisits = computed(() => Math.max(1, ...(this.report()?.byDentist.map((d) => d.completed) ?? [])));

  protected label(at: Date): string {
    return this.i18n.date(at, this.period() === 'year' ? { month: 'short' } : { day: 'numeric', month: 'short' });
  }

  protected exportCsv(): void {
    const now = this.now();
    if (!now) return;
    const t = this.t;
    const text = paymentsCsv(this.store.patients(), this.period(), now,
      { date: t('reports.csv.date'), receipt: t('reports.csv.receipt'), patient: t('reports.csv.patient'), method: t('reports.csv.method'), amount: t('reports.csv.amount'), currency: t('reports.csv.currency') },
      (m) => t(this.methodKey[m as PaymentMethod]));
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url; a.download = `payments-${this.period()}-${now.toISOString().slice(0, 10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  protected percent(rate: number | null): string {
    return rate === null ? '—' : `${Math.round(rate * 100)}%`;
  }
}
