import { Dentist, Patient, PaymentMethod } from '../models/dental.models';

export type Period = 'today' | 'month' | '30d' | 'year';

/** `[from, to)`: the start of the first day up to the start of the day after the last. */
export function periodRange(period: Period, now: Date): { from: Date; to: Date } {
  const day = (offset: number) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  if (period === 'today') return { from: day(0), to: day(1) };
  if (period === '30d') return { from: day(-29), to: day(1) };
  if (period === 'year') return { from: new Date(now.getFullYear(), 0, 1), to: new Date(now.getFullYear() + 1, 0, 1) };
  return { from: new Date(now.getFullYear(), now.getMonth(), 1), to: new Date(now.getFullYear(), now.getMonth() + 1, 1) };
}

export interface Report {
  revenue: number;
  charged: number;
  byMethod: Record<PaymentMethod, number>;
  completed: number;
  noShows: number;
  cancelled: number;
  /** No-shows as a share of visits that were due to happen (completed + no-shows); null when there were none. */
  noShowRate: number | null;
  newPatients: number;
  byDentist: { dentist: Dentist; completed: number }[];
  /** Money received per day, or per month for a year: `at` is the bucket's first day. */
  series: { at: Date; amount: number }[];
}

/** The part of a patient the report lists show; the server returns only these. */
export type PatientRef = Pick<Patient, 'id' | 'fullName'>;
export type Owed = { total: number; owing: number; top: { patient: PatientRef; due: number }[] };
export type Overdue = { count: number; total: number; top: { patient: PatientRef; number: string; dueOn: string; remaining: number }[] };

const within = (value: Date, range: { from: Date; to: Date }) => value >= range.from && value < range.to;

/** Expenses whose day falls in the period. `day` is "YYYY-MM-DD" in local time, so it is compared as a local date, not parsed as UTC. */
export function expensesIn(expenses: readonly { day: string; amount: number }[], period: Period, now: Date): number {
  const { from, to } = periodRange(period, now);
  return expenses.reduce((sum, e) => { const [y, m, d] = e.day.split('-').map(Number); return within(new Date(y, m - 1, d), { from, to }) ? sum + e.amount : sum; }, 0);
}

/** Spending in the period per category, biggest first; expenses without a category count as `other`. */
export function expensesByCategory(expenses: readonly { day: string; amount: number; category?: string }[], period: Period, now: Date): { category: string; total: number }[] {
  const { from, to } = periodRange(period, now);
  const sums = new Map<string, number>();
  for (const e of expenses) {
    const [y, m, d] = e.day.split('-').map(Number);
    if (within(new Date(y, m - 1, d), { from, to })) sums.set(e.category ?? 'other', (sums.get(e.category ?? 'other') ?? 0) + e.amount);
  }
  return [...sums].map(([category, total]) => ({ category, total })).sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));
}
