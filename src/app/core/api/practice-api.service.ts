import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Equipment, Expense, ImplantRecord, LabEvent, LabOrder, MoveKind, SterilizationCycle, StockItem, StockMovement, Task } from '../../denteus/practice/practice-rules';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;
const opt = <T>(v: unknown): T | undefined => (v === null || v === undefined || v === '' ? undefined : (v as T));
const drop = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export const toExpense = (r: Dto): Expense => drop({ id: String(r['id']), day: String(r['day']), label: String(r['label']), amount: Number(r['amount']), category: opt<Expense['category']>(r['category']) });
export const toStock = (r: Dto): StockItem => drop({ id: String(r['id']), name: String(r['name']), qty: Number(r['qty']), min: Number(r['min']), unit: opt<string>(r['unit']), expires: opt<string>(r['expires']), supplier: opt<string>(r['supplier']) });
export const toMove = (itemId: string, r: Dto): StockMovement => drop({ id: String(r['id']), itemId, day: String(r['day']), kind: r['kind'] as StockMovement['kind'], change: Number(r['change']), after: Number(r['after']), reason: opt<string>(r['reason']), by: String(r['by'] ?? '') });
export const toLab = (r: Dto): LabOrder => {
  const history = Array.isArray(r['history']) ? (r['history'] as Dto[]).map((e): LabEvent => drop({ day: String(e['day']), status: e['status'] as LabEvent['status'], by: String(e['by'] ?? ''), note: opt<string>(e['note']) })) : undefined;
  return drop({ id: String(r['id']), patientId: String(r['patientId']), work: String(r['work']), lab: String(r['lab']), due: String(r['due']), status: r['status'] as LabOrder['status'], tooth: opt<string>(r['tooth']), shade: opt<string>(r['shade']), cost: r['cost'] === undefined || r['cost'] === null ? undefined : Number(r['cost']), history });
};
export const toTask = (r: Dto): Task => ({ id: String(r['id']), text: String(r['text']), done: !!r['done'] });
export const toImplant = (r: Dto): ImplantRecord => ({ id: String(r['id']), patientId: String(r['patientId']), tooth: String(r['tooth']), brand: String(r['brand']), lot: String(r['lot']), day: String(r['day']) });
export const toCycle = (r: Dto): SterilizationCycle => ({ id: String(r['id']), day: String(r['day']), device: String(r['device']), lot: String(r['lot']), operator: String(r['operator']) });
export const toEquipment = (r: Dto): Equipment => drop({ id: String(r['id']), name: String(r['name']), serial: opt<string>(r['serial']), location: opt<string>(r['location']), everyMonths: opt<number>(r['everyMonths']), lastService: opt<string>(r['lastService']) });

/** Expenses, stock, lab orders, tasks, implant and sterilization records, equipment. Every read is bounded: a date range or a page cap. */
@Injectable({ providedIn: 'root' })
export class PracticeApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private u = (p: string): string => this.api.url(`/practice${p}`);

  /** Follows nextCursor for at most `pages` pages of 100. shortcut: older rows past the cap are not shown; upgrade to filters or search when a clinic reaches it. */
  private async paged(url: string, params: Record<string, string>, pages: number, limit = 100): Promise<Dto[]> {
    const out: Dto[] = []; let cursor: string | null = null;
    for (let i = 0; i < pages; i++) {
      let p = new HttpParams().set('limit', String(limit)); for (const [k, v] of Object.entries(params)) p = p.set(k, v); if (cursor) p = p.set('cursor', cursor);
      const r: { items: Dto[]; nextCursor: string | null } = await firstValueFrom(this.http.get<{ items: Dto[]; nextCursor: string | null }>(url, { params: p }));
      out.push(...r.items); cursor = r.nextCursor; if (!cursor) break;
    }
    return out;
  }
  private post = (url: string, body: object): Promise<unknown> => firstValueFrom(this.http.post(url, body));
  private patch = (url: string, body: object): Promise<unknown> => firstValueFrom(this.http.patch(url, body));
  private del = (url: string): Promise<unknown> => firstValueFrom(this.http.delete(url));

  async expenses(from: string, to: string): Promise<Expense[]> { return (await this.paged(this.u('/expenses'), { from, to }, 5)).map(toExpense); }
  createExpense(e: Expense): Promise<unknown> { return this.post(this.u('/expenses'), drop({ id: e.id, day: e.day, label: e.label, amount: e.amount, category: e.category })); }
  updateExpense(e: Expense): Promise<unknown> { return this.patch(this.u(`/expenses/${e.id}`), { day: e.day, label: e.label, amount: e.amount, ...(e.category ? { category: e.category } : {}) }); }
  voidExpense(id: string, reason: string): Promise<unknown> { return this.post(this.u(`/expenses/${id}/void`), { reason }); }

  async stock(): Promise<StockItem[]> { return (await this.paged(this.u('/stock'), {}, 20)).map(toStock); }
  createStock(s: StockItem): Promise<unknown> { return this.post(this.u('/stock'), drop({ id: s.id, name: s.name, qty: s.qty, min: s.min, unit: s.unit, expires: s.expires, supplier: s.supplier })); }
  updateStock(s: StockItem): Promise<unknown> { return this.patch(this.u(`/stock/${s.id}`), { name: s.name, min: s.min, unit: s.unit ?? null, expires: s.expires ?? null, supplier: s.supplier ?? null }); }
  removeStock(id: string): Promise<unknown> { return this.del(this.u(`/stock/${id}`)); }
  moveStock(id: string, m: { kind: MoveKind; amount: number; reason?: string; day: string }): Promise<unknown> { return this.post(this.u(`/stock/${id}/moves`), drop({ kind: m.kind, amount: m.amount, reason: m.reason?.trim() || undefined, day: m.day })); }
  async stockMoves(id: string): Promise<StockMovement[]> { return (await this.paged(this.u(`/stock/${id}/moves`), {}, 1, 50)).map((r) => toMove(id, r)); }

  async lab(): Promise<LabOrder[]> { return (await this.paged(this.u('/lab'), {}, 5)).map(toLab); }
  async labOrder(id: string): Promise<LabOrder> { return toLab(await firstValueFrom(this.http.get<Dto>(this.u(`/lab/${id}`)))); }
  createLab(o: LabOrder): Promise<unknown> { return this.post(this.u('/lab'), drop({ id: o.id, patientId: o.patientId, work: o.work, lab: o.lab, due: o.due, tooth: o.tooth, shade: o.shade, cost: o.cost })); }
  labStatus(id: string, e: LabEvent): Promise<unknown> { return this.post(this.u(`/lab/${id}/status`), drop({ status: e.status, day: e.day, note: e.note })); }

  async tasks(): Promise<Task[]> { return (await this.paged(this.api.url('/tasks'), {}, 5)).map(toTask); }
  createTask(t: Task): Promise<unknown> { return this.post(this.api.url('/tasks'), { id: t.id, text: t.text }); }
  updateTask(t: Task): Promise<unknown> { return this.patch(this.api.url(`/tasks/${t.id}`), { text: t.text, done: t.done }); }
  removeTask(id: string): Promise<unknown> { return this.del(this.api.url(`/tasks/${id}`)); }

  async implants(): Promise<ImplantRecord[]> { return (await this.paged(this.u('/implants'), {}, 3)).map(toImplant); }
  createImplant(r: ImplantRecord): Promise<unknown> { return this.post(this.u('/implants'), r); }
  async cycles(): Promise<SterilizationCycle[]> { return (await this.paged(this.u('/sterilization'), {}, 3)).map(toCycle); }
  createCycle(c: SterilizationCycle): Promise<unknown> { return this.post(this.u('/sterilization'), c); }

  async equipment(): Promise<Equipment[]> { return (await this.paged(this.u('/equipment'), {}, 3)).map(toEquipment); }
  async equipmentLog(id: string): Promise<{ day: string; note?: string }[]> { return (await this.paged(this.u(`/equipment/${id}/services`), {}, 1, 3)).map((r) => drop({ day: String(r['day']), note: opt<string>(r['note']) })).reverse(); }
  createEquipment(e: Equipment): Promise<unknown> { return this.post(this.u('/equipment'), drop({ id: e.id, name: e.name, serial: e.serial, location: e.location, everyMonths: e.everyMonths, lastService: e.lastService })); }
  updateEquipment(e: Equipment): Promise<unknown> { return this.patch(this.u(`/equipment/${e.id}`), { name: e.name, serial: e.serial ?? null, location: e.location ?? null, everyMonths: e.everyMonths ?? null }); }
  removeEquipment(id: string): Promise<unknown> { return this.del(this.u(`/equipment/${id}`)); }
  addService(id: string, s: { day: string; note?: string }): Promise<unknown> { return this.post(this.u(`/equipment/${id}/services`), drop({ day: s.day, note: s.note })); }
}
