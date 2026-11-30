import { Injectable, WritableSignal, inject, signal } from '@angular/core';
import { apiMessage } from '../../core/api/api.interceptor';
import { ApiSession } from '../../core/api/api-session.service';
import { PracticeApi } from '../../core/api/practice-api.service';
import { ClinicDatabase } from '../services/clinic-database.service';
import { DentalStore } from '../services/dental-store.service';
import { PRACTICE_KEYS, PracticeData } from '../services/backup';
import { Equipment, Expense, ImplantRecord, LabOrder, MoveKind, SterilizationCycle, StockItem, StockMovement, Task, recordMovement } from './practice-rules';

/**
 * Expenses, stock, lab orders, tasks, implants, sterilization and equipment.
 * With the server they are read in bounded pages and each change is sent as it happens (see `apply`); without it they stay in the browser database.
 * shortcut (browser only): not part of backups yet, and one saved list per kind.
 */
@Injectable({ providedIn: 'root' })
export class PracticeStore {
  private readonly db = inject(ClinicDatabase);
  private readonly session = inject(ApiSession);
  private readonly rest = inject(PracticeApi);
  private readonly dental = inject(DentalStore);
  private chain: Promise<void> = Promise.resolve();
  readonly loaded = signal(false);
  readonly expenses = signal<Expense[]>([]);
  readonly stock = signal<StockItem[]>([]);
  readonly stockMoves = signal<StockMovement[]>([]);
  readonly lab = signal<LabOrder[]>([]);
  readonly tasks = signal<Task[]>([]);
  readonly implants = signal<ImplantRecord[]>([]);
  readonly cycles = signal<SterilizationCycle[]>([]);
  readonly equipment = signal<Equipment[]>([]);
  private loading?: Promise<void>;

  init(): Promise<void> {
    this.loading ??= (async () => {
      if (this.session.enabled) { await this.loadAll(); this.loaded.set(true); return; }
      const read = async <T>(key: string): Promise<T[]> => (await this.db.loadSetting<T[]>(key).catch(() => undefined)) ?? [];
      this.expenses.set(await read<Expense>('expenses'));
      this.stock.set(await read<StockItem>('stock'));
      this.stockMoves.set(await read<StockMovement>('stockMoves'));
      this.lab.set(await read<LabOrder>('lab'));
      this.tasks.set(await read<Task>('tasks'));
      this.implants.set(await read<ImplantRecord>('implants'));
      this.cycles.set(await read<SterilizationCycle>('steril'));
      this.equipment.set(await read<Equipment>('equipment'));
      this.loaded.set(true);
    })();
    return this.loading;
  }

  /** Server mode: each list is read when the signed-in person may see it; a failed read leaves that list empty and says why. */
  private async loadAll(only?: string): Promise<void> {
    const may = (p: string) => this.session.can(p);
    const to = new Date(), from = new Date(to.getTime() - 399 * 864e5), iso = (d: Date) => d.toISOString().slice(0, 10);
    const run = async <T>(key: string, ok: boolean, read: () => Promise<T[]>, into: WritableSignal<T[]>): Promise<void> => {
      if (!ok || (only && only !== key)) return;
      try { into.set(await read()); } catch (e) { this.dental.persistenceError.set(apiMessage(e)); }
    };
    await Promise.all([
      run('expenses', may('practice.view'), () => this.rest.expenses(iso(from), iso(to)), this.expenses), run('stock', may('practice.view'), () => this.rest.stock(), this.stock),
      run('lab', may('practice.view'), () => this.rest.lab(), this.lab), run('tasks', may('tasks.view'), () => this.rest.tasks(), this.tasks),
      run('implants', may('practice.view'), () => this.rest.implants(), this.implants), run('steril', may('practice.view'), () => this.rest.cycles(), this.cycles),
      run('equipment', may('practice.view'), async () => { const list = await this.rest.equipment(); return Promise.all(list.map(async (e, i) => (i < 20 ? { ...e, log: await this.rest.equipmentLog(e.id).catch(() => []) } : e))); }, this.equipment),
    ]);
  }

  /** Server mode: the newest movements of one item, for its history panel. */
  async loadMoves(itemId: string): Promise<void> {
    if (!this.session.enabled) return;
    try { const m = (await this.rest.stockMoves(itemId)).reverse(); this.stockMoves.update((l) => [...l.filter((x) => x.itemId !== itemId), ...m]); } catch (e) { this.dental.persistenceError.set(apiMessage(e)); }
  }
  /** Server mode: a lab order's full status history (the list carries none). */
  async loadLabHistory(id: string): Promise<void> {
    if (!this.session.enabled) return;
    try { const o = await this.rest.labOrder(id); this.lab.update((l) => l.map((x) => (x.id === id ? { ...x, history: o.history } : x))); } catch (e) { this.dental.persistenceError.set(apiMessage(e)); }
  }

  private async diff<T extends { id: string }>(prev: T[], next: T[], o: { create: (x: T) => Promise<unknown>; update?: (x: T, old: T) => Promise<unknown>; remove?: (x: T) => Promise<unknown> }): Promise<void> {
    const had = new Map(prev.map((x) => [x.id, x]));
    for (const x of next) { const old = had.get(x.id); if (!old) await o.create(x); else if (o.update && JSON.stringify(x) !== JSON.stringify(old)) await o.update(x, old); }
    if (o.remove) for (const old of prev) if (!next.some((x) => x.id === old.id)) await o.remove(old);
  }

  /** What each kind sends to the server for a change, and how to read the kind again afterwards. */
  private readonly sync: Record<string, { run: (prev: never[], next: never[]) => Promise<void>; reload: () => Promise<void> }> = {
    expenses: { run: (p, n) => this.diff<Expense>(p, n, { create: (x) => this.rest.createExpense(x), update: (x) => this.rest.updateExpense(x), remove: (x) => this.rest.voidExpense(x.id, 'Removed') }), reload: () => this.loadAll('expenses') },
    stock: { run: (p, n) => this.diff<StockItem>(p, n, { create: (x) => this.rest.createStock(x), update: (x, o) => (JSON.stringify({ ...x, qty: 0 }) === JSON.stringify({ ...o, qty: 0 }) ? Promise.resolve() : this.rest.updateStock(x)), remove: (x) => this.rest.removeStock(x.id) }), reload: () => this.loadAll('stock') },
    lab: { run: (p, n) => this.diff<LabOrder>(p, n, { create: (x) => this.rest.createLab(x), update: async (x, o) => { const e = x.history?.at(-1); if (x.status !== o.status && e) await this.rest.labStatus(x.id, e); } }), reload: () => this.loadAll('lab') },
    tasks: { run: (p, n) => this.diff<Task>(p, n, { create: (x) => this.rest.createTask(x), update: (x) => this.rest.updateTask(x), remove: (x) => this.rest.removeTask(x.id) }), reload: () => this.loadAll('tasks') },
    implants: { run: (p, n) => this.diff<ImplantRecord>(p, n, { create: (x) => this.rest.createImplant(x) }), reload: () => this.loadAll('implants') },
    steril: { run: (p, n) => this.diff<SterilizationCycle>(p, n, { create: (x) => this.rest.createCycle(x) }), reload: () => this.loadAll('steril') },
    equipment: { run: (p, n) => this.diff<Equipment>(p, n, { create: (x) => this.rest.createEquipment(x), remove: (x) => this.rest.removeEquipment(x.id), update: async (x, o) => {
      if (x.name !== o.name || x.serial !== o.serial || x.location !== o.location || x.everyMonths !== o.everyMonths) await this.rest.updateEquipment(x);
      for (const l of (x.log ?? []).slice((o.log ?? []).length)) await this.rest.addService(x.id, l);
    } }), reload: () => this.loadAll('equipment') },
  };

  private readonly lists = { expenses: this.expenses, stock: this.stock, stockMoves: this.stockMoves, lab: this.lab, tasks: this.tasks, implants: this.implants, steril: this.cycles, equipment: this.equipment } as unknown as Record<(typeof PRACTICE_KEYS)[number], WritableSignal<unknown[]>>;

  /** For backups: what is in the lists now (loads them first, so an early export isn't empty). */
  async snapshot(): Promise<PracticeData> {
    await this.init();
    return Object.fromEntries(PRACTICE_KEYS.map((k) => [k, this.lists[k]()])) as PracticeData;
  }

  /** Replaces the lists with a backup's. Saved first, shown after, like the rest of a restore. */
  async restore(data: PracticeData): Promise<void> {
    await this.init();
    for (const key of PRACTICE_KEYS) await this.db.saveSetting(key, data[key]);
    for (const key of PRACTICE_KEYS) this.lists[key].set(data[key]);
  }

  changeExpenses(change: (list: Expense[]) => Expense[]): void { this.apply(this.expenses, 'expenses', change); }
  changeStock(change: (list: StockItem[]) => StockItem[]): void { this.apply(this.stock, 'stock', change); }
  /**
   * The only way a quantity changes after an item exists. The item is saved before its ledger lines: a crash between the two leaves a balance
   * the history does not explain, which the next movement records as an `opening` line instead of hiding it.
   */
  moveStock(itemId: string, input: { kind: MoveKind; amount: number; reason?: string; day: string; by: string }): ReturnType<typeof recordMovement> | undefined {
    const item = this.stock().find((s) => s.id === itemId);
    if (!item) return undefined;
    const server = this.session.enabled;
    // Server mode holds no full ledger here, so the balance counts as explained (no invented opening line); the server writes the real ledger.
    const known = server ? [{ id: '', itemId, day: input.day, kind: 'opening' as const, change: item.qty, after: item.qty, by: '' }] : this.stockMoves();
    const result = recordMovement(item, known, { ...input, newId: () => crypto.randomUUID() });
    if (result.ok && server) {
      this.stock.update((list) => list.map((s) => (s.id === itemId ? result.item : s)));
      this.queue(async () => { await this.rest.moveStock(itemId, input); await this.loadMoves(itemId); }, 'stock');
    } else if (result.ok) {
      this.apply(this.stock, 'stock', (list) => list.map((s) => (s.id === itemId ? result.item : s)));
      this.apply(this.stockMoves, 'stockMoves', (list) => [...list, ...result.moves]);
    }
    return result;
  }
  /** A new item; any starting quantity is an `opening` movement so the ledger adds up from the first day. */
  addStockItem(item: StockItem, day: string, by: string): void {
    this.apply(this.stock, 'stock', (list) => [...list, item]);
    if (item.qty > 0 && !this.session.enabled) this.apply(this.stockMoves, 'stockMoves', (list) => [...list, { id: crypto.randomUUID(), itemId: item.id, day, kind: 'opening', change: item.qty, after: item.qty, by } as StockMovement]);
  }
  changeLab(change: (list: LabOrder[]) => LabOrder[]): void { this.apply(this.lab, 'lab', change); }

  changeTasks(change: (list: Task[]) => Task[]): void { this.apply(this.tasks, 'tasks', change); }
  changeImplants(change: (list: ImplantRecord[]) => ImplantRecord[]): void { this.apply(this.implants, 'implants', change); }
  changeEquipment(change: (list: Equipment[]) => Equipment[]): void { this.apply(this.equipment, 'equipment', change); }
  changeCycles(change: (list: SterilizationCycle[]) => SterilizationCycle[]): void { this.apply(this.cycles, 'steril', change); }

  private apply<T>(list: WritableSignal<T[]>, key: string, change: (v: T[]) => T[]): void {
    const prev = list(), next = change(prev);
    list.set(next);
    if (!this.session.enabled) { void this.db.saveSetting(key, next); return; }
    this.queue(async () => { await this.sync[key].run(prev as never[], next as never[]); }, key);
  }

  /** Server mode: changes go out one after another; whatever the server says, the lists are then read again so the screen shows what is stored. */
  private queue(work: () => Promise<void>, key?: string): void {
    this.chain = this.chain.then(async () => {
      try { await work(); } catch (e) { this.dental.persistenceError.set(apiMessage(e)); }
      if (key) await this.sync[key].reload().catch((e) => this.dental.persistenceError.set(apiMessage(e)));
    });
  }
}
