import { Injectable, inject, signal } from '@angular/core';
import { LibraryApi } from '../../core/api/library-api.service';
import { RxApi } from '../../core/api/rx-api.service';
import { apiMessage } from '../../core/api/api.interceptor';
import { AuthService } from '../../core/auth/auth.service';
import { ClinicDatabase } from '../services/clinic-database.service';
import { DentalStore } from '../services/dental-store.service';
import { AllergyDef, LibMedication, RxTemplate } from '../models/dental.models';
import { allergyDependencies, allergyInUse, allergyProblem, medDeleteBlocks, medDependencies, medProblem, mergeAllergies, readMedications, tidyMedication } from './med-library';

/** The clinic's own libraries: medications (generic and brand), allergies and saved prescriptions. Nothing is built in. */
@Injectable({ providedIn: 'root' })
export class RxLibrary {
  private readonly db = inject(ClinicDatabase);
  private readonly store = inject(DentalStore);
  private readonly auth = inject(AuthService);
  private readonly rxApi = inject(RxApi);
  private readonly libApi = inject(LibraryApi);
  private readonly tplVersion = new Map<string, number>();
  readonly medications = signal<LibMedication[]>([]);
  readonly allergies = signal<AllergyDef[]>([]);
  readonly templates = signal<RxTemplate[]>([]);
  /** Libraries read from this browser. Pages wait for it before reading a patient against them. */
  readonly loaded = signal(false);

  constructor() { void this.load(); }

  get canEdit(): boolean { return this.auth.can('clinical.edit'); }

  private async load(): Promise<void> {
    const arr = async (key: string) => { const v = await this.db.loadSetting<unknown>(key).catch(() => undefined); return Array.isArray(v) ? v : []; };
    if (this.store.server) { await this.loadServerLists(); await this.loadTemplates(); this.loaded.set(true); return; }
    const meds = readMedications(await arr('medications'), () => crypto.randomUUID());
    this.medications.set(meds.list);
    if (meds.migrated) await this.db.saveSetting('medications', meds.list).catch(() => undefined); // the old flat entries, now generic and brand
    this.allergies.set((await arr('allergyDefs')).filter((x): x is AllergyDef => !!x && typeof x.id === 'string' && typeof x.name === 'string'));
    this.templates.set((await arr('rxTemplates')).filter((x): x is RxTemplate => !!x && typeof x.id === 'string' && typeof x.name === 'string').map((t) => ({ ...t, items: Array.isArray(t.items) ? t.items : [] })));
    this.loaded.set(true);
  }

  /** Server mode: the clinic's medication and allergy lists, hidden entries included. */
  private async loadServerLists(): Promise<void> {
    try { const [m, a] = await Promise.all([this.libApi.medications(), this.libApi.allergies()]); this.medications.set(m); this.allergies.set(a); }
    catch (e) { this.store.persistenceError.set(apiMessage(e)); }
  }

  /** Server mode: sends one library change, then re-reads the lists so what is shown is what is stored. */
  private async sync(work: () => Promise<unknown>): Promise<void> {
    try { await work(); } catch (e) { this.store.persistenceError.set(apiMessage(e)); }
    await this.loadServerLists();
  }

  /** Server mode: the templates this person may use (the clinic's and their own). */
  private async loadTemplates(): Promise<void> {
    try {
      const list = (await this.rxApi.templates()) as (RxTemplate & { version: number })[];
      this.tplVersion.clear(); for (const t of list) this.tplVersion.set(t.id, t.version);
      this.templates.set(list.map(({ version: _v, ...t }) => t));
    } catch (e) { this.store.persistenceError.set(apiMessage(e)); }
  }

  private async put(key: string, list: unknown[]): Promise<void> { await this.db.saveSetting(key, list); }

  /* medications */
  async saveMedication(m: LibMedication): Promise<'name' | 'generic' | 'duplicate' | null> {
    if (!this.canEdit) return 'name';
    const next = tidyMedication(m);
    const problem = medProblem(this.medications(), next);
    if (problem) return problem;
    const list = this.medications();
    if (this.store.server) { this.medications.set(list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next]); await this.sync(() => this.libApi.saveMedication(next, list.some((x) => x.id === next.id))); return null; }
    const out = list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next];
    this.medications.set(out);
    await this.put('medications', out);
    return null;
  }
  medicationDeps(id: string) { return medDependencies(id, this.medications(), this.allergies(), this.templates(), this.store.patients()); }
  /** Deletes only when nothing refers to it; otherwise returns what blocks it. Hiding is the alternative. */
  async deleteMedication(id: string) {
    // The server keeps every record that points at a drug, and this browser holds only the patients it has opened, so a delete cannot be checked here: hide instead.
    if (this.store.server) { const m = this.medications().find((x) => x.id === id); if (m && this.canEdit) await this.saveMedication({ ...m, hidden: true }); return []; }
    const blocks = medDeleteBlocks(this.medicationDeps(id));
    if (!this.canEdit || blocks.length) return blocks;
    const out = this.medications().filter((m) => m.id !== id);
    this.medications.set(out);
    await this.put('medications', out);
    return [];
  }

  /* allergies */
  async saveAllergy(a: AllergyDef): Promise<'name' | 'duplicate' | null> {
    if (!this.canEdit) return 'name';
    const next: AllergyDef = { id: a.id, name: a.name.trim(), ...(a.medicationId ? { medicationId: a.medicationId } : {}), ...(a.externalId?.trim() ? { externalId: a.externalId.trim() } : {}), ...(a.hidden ? { hidden: true } : {}) };
    const problem = allergyProblem(this.allergies(), next);
    if (problem) return problem;
    const list = this.allergies();
    if (this.store.server) { this.allergies.set(list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next]); await this.sync(() => this.libApi.saveAllergy(next, list.some((x) => x.id === next.id))); return null; }
    const out = list.some((x) => x.id === next.id) ? list.map((x) => (x.id === next.id ? next : x)) : [...list, next];
    this.allergies.set(out);
    await this.put('allergyDefs', out);
    return null;
  }
  allergyDeps(id: string) { return allergyDependencies(id, this.templates(), this.store.patients()); }
  async deleteAllergy(id: string): Promise<boolean> {
    if (this.store.server) { const a = this.allergies().find((x) => x.id === id); if (a && this.canEdit) await this.saveAllergy({ ...a, hidden: true }); return true; }
    if (!this.canEdit || allergyInUse(this.allergyDeps(id))) return false;
    const out = this.allergies().filter((a) => a.id !== id);
    this.allergies.set(out);
    await this.put('allergyDefs', out);
    return true;
  }
  /** Irreversible: callers confirm first. Moves every patient record and template alert to the kept allergy. */
  async mergeAllergy(fromId: string, toId: string): Promise<number> {
    if (!this.canEdit || this.store.server) return 0; // not offered with the server: it needs every patient record, which this browser does not hold
    const r = mergeAllergies(this.allergies(), this.store.patients(), this.templates(), fromId, toId, new Date().toISOString());
    this.store.patients.set(r.patients);
    this.allergies.set(r.defs);
    this.templates.set(r.templates);
    await Promise.all([this.put('allergyDefs', r.defs), this.put('rxTemplates', r.templates)]);
    return r.moved;
  }

  /* templates */
  async saveTemplate(t: RxTemplate): Promise<void> {
    if (this.store.server) {
      try { const v = this.tplVersion.get(t.id); if (v === undefined) await this.rxApi.createTemplate(t); else await this.rxApi.updateTemplate(t, v); } catch (e) { this.store.persistenceError.set(apiMessage(e)); }
      return this.loadTemplates();
    }
    const list = this.templates();
    const next = list.some((x) => x.id === t.id) ? list.map((x) => (x.id === t.id ? t : x)) : [...list, t];
    this.templates.set(next);
    await this.put('rxTemplates', next);
  }
  async removeTemplate(id: string): Promise<void> {
    if (this.store.server) {
      try { await this.rxApi.removeTemplate(id); } catch (e) { this.store.persistenceError.set(apiMessage(e)); }
      return this.loadTemplates();
    }
    const next = this.templates().filter((x) => x.id !== id);
    this.templates.set(next);
    await this.put('rxTemplates', next);
  }

  /** Replaces all three lists at once (JSON import). Patients and prescriptions are not touched. */
  async replaceLibraries(meds: LibMedication[], allergies: AllergyDef[], templates: RxTemplate[]): Promise<void> {
    this.medications.set(meds); this.allergies.set(allergies); this.templates.set(templates);
    await Promise.all([this.put('medications', meds), this.put('allergyDefs', allergies), this.put('rxTemplates', templates)]);
  }
}
