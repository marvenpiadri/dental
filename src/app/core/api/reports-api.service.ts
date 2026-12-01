import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Dentist, PaymentMethod } from '../../denteus/models/dental.models';
import { type Overdue, type Owed, type Report } from '../../denteus/reports/report-rules';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;
const DEFAULT_COLOR = '#2563eb';
const at = (s: unknown): Date => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
const dayText = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** The server returns only buckets that received money; the chart wants every day (or month) of the period, as the local report draws it. */
const fill = (from: Date, to: Date, monthly: boolean, rows: Dto[]): { at: Date; amount: number }[] => {
  const sums = new Map(rows.map((x) => [at(x['at']).getTime(), Number(x['amount'])]));
  const out: { at: Date; amount: number }[] = [];
  for (let d = new Date(from); d < to; d = monthly ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) out.push({ at: d, amount: sums.get(d.getTime()) ?? 0 });
  return out;
};

/** Server reports: totals are summed in SQL in the clinic's time zone, so the browser never needs the patients' payments. */
@Injectable({ providedIn: 'root' })
export class ReportsApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private get = <T>(path: string, params: Record<string, string>): Promise<T> => firstValueFrom(this.http.get<T>(this.api.url(`/reports${path}`), { params: new HttpParams({ fromObject: params }) }));

  /** `[from, to)` as the screen's period range; the server takes inclusive days. */
  async summary(from: Date, to: Date, dentists: readonly Dentist[]): Promise<Report> {
    const last = new Date(to.getFullYear(), to.getMonth(), to.getDate() - 1);
    const r = await this.get<Dto>('/summary', { from: dayText(from), to: dayText(last) });
    const byDentist = (r['byDentist'] as Dto[]).map((d) => ({ dentist: dentists.find((x) => x.id === d['dentistId']) ?? ({ id: String(d['dentistId']), name: String(d['name']), specialty: '', color: DEFAULT_COLOR } as Dentist), completed: Number(d['completed']) })).sort((a, b) => b.completed - a.completed);
    return {
      revenue: Number(r['revenue']), charged: Number(r['charged']), byMethod: r['byMethod'] as Record<PaymentMethod, number>,
      completed: Number(r['completed']), noShows: Number(r['noShows']), cancelled: Number(r['cancelled']), noShowRate: r['noShowRate'] === null ? null : Number(r['noShowRate']),
      newPatients: Number(r['newPatients']), byDentist, series: fill(from, to, r['bucket'] === 'month', r['series'] as Dto[]),
    };
  }

  async receivables(): Promise<Owed> {
    const r = await this.get<Dto>('/receivables', { top: '5' });
    return { total: Number(r['total']), owing: Number(r['owing']), top: (r['top'] as Dto[]).map((t) => ({ patient: { id: String(t['patientId']), fullName: String(t['fullName']) }, due: Number(t['due']) })) };
  }

  async overdue(): Promise<Overdue> {
    const r = await this.get<Dto>('/overdue', { top: '5' });
    return { count: Number(r['count']), total: Number(r['total']), top: (r['top'] as Dto[]).map((t) => ({ patient: { id: String(t['patientId']), fullName: String(t['fullName']) }, number: String(t['number']), dueOn: String(t['dueOn']), remaining: Number(t['remaining']) })) };
  }
}
