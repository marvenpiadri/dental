import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { AllergyDef, AuditEntry, LibMedication, PatientAllergy, PatientMedication } from '../../denteus/models/dental.models';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const history = (v: unknown): AuditEntry[] => (Array.isArray(v) ? v.map((h: Dto) => ({ at: String(h['at']), what: String(h['what']), ...(str(h['note']) ? { note: str(h['note']) } : {}) })) : []);

export const toLibMedication = (r: Dto): LibMedication => ({
  id: String(r['id']), kind: r['kind'] === 'brand' ? 'brand' : 'generic', name: String(r['name']),
  ...(str(r['genericId']) ? { genericId: str(r['genericId']) } : {}), ...(str(r['notes']) ? { notes: str(r['notes']) } : {}),
  ...(Array.isArray(r['reviewConditions']) && r['reviewConditions'].length ? { reviewConditions: r['reviewConditions'] as string[] } : {}),
  ...(r['hidden'] ? { hidden: true } : {}), ...(str(r['externalId']) ? { externalId: str(r['externalId']) } : {}),
});
export const toAllergyDef = (r: Dto): AllergyDef => ({
  id: String(r['id']), name: String(r['name']), ...(str(r['medicationId']) ? { medicationId: str(r['medicationId']) } : {}),
  ...(str(r['externalId']) ? { externalId: str(r['externalId']) } : {}), ...(r['hidden'] ? { hidden: true } : {}),
});
export const toPatientAllergy = (r: Dto): PatientAllergy => ({
  id: String(r['id']), allergyId: String(r['allergyId']), label: String(r['label']), active: !!r['active'], createdAt: String(r['createdAt']), history: history(r['history']),
  ...(str(r['reaction']) ? { reaction: str(r['reaction']) } : {}), ...(str(r['reactionDate']) ? { reactionDate: str(r['reactionDate']) } : {}), ...(str(r['legacyText']) ? { legacyText: str(r['legacyText']) } : {}),
});
export const toPatientMedication = (r: Dto): PatientMedication => ({
  id: String(r['id']), medicationId: String(r['medicationId']), label: String(r['label']), active: !!r['active'], createdAt: String(r['createdAt']), history: history(r['history']),
  ...(str(r['notes']) ? { notes: str(r['notes']) } : {}), ...(str(r['start']) ? { start: str(r['start']) } : {}), ...(str(r['stop']) ? { stop: str(r['stop']) } : {}),
  ...(r['source'] ? { source: r['source'] as PatientMedication['source'] } : {}), ...(str(r['prescriptionId']) ? { prescriptionId: str(r['prescriptionId']) } : {}), ...(str(r['legacyText']) ? { legacyText: str(r['legacyText']) } : {}),
});

/** The clinic's medication and allergy lists, and each patient's allergy and medication records. The server keeps each record's history. */
@Injectable({ providedIn: 'root' })
export class LibraryApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private readonly u = (p: string): string => this.api.url(p);

  /** Every page of a name-ordered list, hidden items included. shortcut: capped at 60 pages of 100 (the server holds at most 5,000 medications); upgrade to search-as-you-type if a clinic outgrows it. */
  private async all(path: string): Promise<Dto[]> {
    const out: Dto[] = []; let cursor: string | null = null;
    for (let i = 0; i < 60; i++) {
      let params = new HttpParams().set('limit', '100').set('hidden', 'true'); if (cursor) params = params.set('cursor', cursor);
      const r: { items: Dto[]; nextCursor: string | null } = await firstValueFrom(this.http.get<{ items: Dto[]; nextCursor: string | null }>(this.u(path), { params }));
      out.push(...r.items); cursor = r.nextCursor; if (!cursor) break;
    }
    return out;
  }
  async medications(): Promise<LibMedication[]> { return (await this.all('/library/medications')).map(toLibMedication); }
  async allergies(): Promise<AllergyDef[]> { return (await this.all('/library/allergies')).map(toAllergyDef); }

  saveMedication(m: LibMedication, exists: boolean): Promise<unknown> {
    const body: Dto = { name: m.name, reviewConditions: m.reviewConditions ?? [], hidden: !!m.hidden, externalId: m.externalId ?? '', ...(m.kind === 'generic' ? { notes: m.notes ?? '' } : {}) };
    return exists ? firstValueFrom(this.http.patch(this.u(`/library/medications/${m.id}`), body))
      : firstValueFrom(this.http.post(this.u('/library/medications'), { id: m.id, kind: m.kind, ...(m.genericId ? { genericId: m.genericId } : {}), ...body }));
  }
  saveAllergy(a: AllergyDef, exists: boolean): Promise<unknown> {
    return exists ? firstValueFrom(this.http.patch(this.u(`/library/allergies/${a.id}`), { name: a.name, hidden: !!a.hidden, externalId: a.externalId ?? '' }))
      : firstValueFrom(this.http.post(this.u('/library/allergies'), { id: a.id, name: a.name, ...(a.medicationId ? { medicationId: a.medicationId } : {}), ...(a.externalId ? { externalId: a.externalId } : {}) }));
  }

  private p = (id: string, tail: string): string => this.u(`/patients/${encodeURIComponent(id)}${tail}`);
  async patientAllergies(id: string): Promise<PatientAllergy[]> { return (await firstValueFrom(this.http.get<{ items: Dto[] }>(this.p(id, '/allergies')))).items.map(toPatientAllergy); }
  async patientMedications(id: string): Promise<PatientMedication[]> { return (await firstValueFrom(this.http.get<{ items: Dto[] }>(this.p(id, '/medications')))).items.map(toPatientMedication); }
  addAllergy(pid: string, a: PatientAllergy): Promise<unknown> {
    return firstValueFrom(this.http.post(this.p(pid, '/allergies'), { id: a.id, allergyId: a.allergyId, label: a.label, ...(a.reaction ? { reaction: a.reaction } : {}), ...(a.reactionDate ? { reactionDate: a.reactionDate } : {}), ...(a.legacyText ? { legacyText: a.legacyText } : {}) }));
  }
  addMedication(pid: string, m: PatientMedication, prescriptionOk: boolean): Promise<unknown> {
    return firstValueFrom(this.http.post(this.p(pid, '/medications'), { id: m.id, medicationId: m.medicationId, label: m.label, ...(m.notes ? { notes: m.notes } : {}), ...(m.start ? { start: m.start } : {}), ...(m.stop ? { stop: m.stop } : {}), ...(m.source ? { source: m.source } : {}), ...(prescriptionOk && m.prescriptionId ? { prescriptionId: m.prescriptionId } : {}), ...(m.legacyText ? { legacyText: m.legacyText } : {}) }));
  }
  patchAllergy(id: string, body: Dto): Promise<unknown> { return firstValueFrom(this.http.patch(this.u(`/patient-allergies/${id}`), body)); }
  patchMedication(id: string, body: Dto): Promise<unknown> { return firstValueFrom(this.http.patch(this.u(`/patient-medications/${id}`), body)); }
  removeAllergy(id: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.u(`/patient-allergies/${id}`))); }
  removeMedication(id: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.u(`/patient-medications/${id}`))); }
}
