import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Prescription, RxItem, RxTemplate } from '../../denteus/models/dental.models';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);

export const toPrescription = (r: Dto): Prescription => ({
  id: String(r['id']), status: r['status'] as Prescription['status'], createdAt: String(r['createdAt']), updatedAt: String(r['updatedAt']), version: Number(r['version']),
  items: Array.isArray(r['items']) ? (r['items'] as RxItem[]) : [],
  number: str(r['number']), issuedAt: str(r['issuedAt']), dentistId: str(r['dentistId']), appointmentId: str(r['appointmentId']), templateId: str(r['templateId']), notes: str(r['notes']),
  snapshot: (r['snapshot'] as Prescription['snapshot']) ?? undefined, acknowledged: Array.isArray(r['acknowledged']) ? (r['acknowledged'] as string[]) : undefined,
  correctsId: str(r['correctsId']), correctionReason: str(r['correctionReason']), supersededById: str(r['supersededById']), voidedAt: str(r['voidedAt']), voidReason: str(r['voidReason']),
});

export const toTemplate = (r: Dto): RxTemplate & { version: number; scope: 'clinic' | 'dentist' } => ({
  id: String(r['id']), name: String(r['name']), description: str(r['description']), items: Array.isArray(r['items']) ? (r['items'] as RxItem[]) : [],
  updatedAt: String(r['updatedAt']), version: Number(r['version']), scope: r['scope'] === 'clinic' ? 'clinic' : 'dentist',
});

/** Prescriptions and their templates. The server assigns ids, versions and the RX number; issued ones are frozen there. */
@Injectable({ providedIn: 'root' })
export class RxApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private patient = (id: string, tail = ''): string => this.api.url(`/patients/${encodeURIComponent(id)}/prescriptions${tail}`);
  private one = (id: string, tail = ''): string => this.api.url(`/prescriptions/${encodeURIComponent(id)}${tail}`);

  /** The newest 100 whole prescriptions of one patient. */
  async list(patientId: string): Promise<Prescription[]> {
    const r = await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId), { params: new HttpParams().set('full', '1').set('limit', '100') }));
    return r.items.map(toPrescription);
  }
  async create(patientId: string, d: Prescription): Promise<string> {
    const body: Dto = { items: d.items, ...(d.notes ? { notes: d.notes } : {}), ...(d.dentistId ? { dentistId: d.dentistId } : {}), ...(d.appointmentId ? { appointmentId: d.appointmentId } : {}), ...(d.templateId ? { templateId: d.templateId } : {}) };
    return (await firstValueFrom(this.http.post<{ id: string }>(this.patient(patientId), body))).id;
  }
  update(d: Prescription): Promise<unknown> {
    return firstValueFrom(this.http.put(this.one(d.id), { expectedVersion: d.version, items: d.items, notes: d.notes ?? null, ...(d.dentistId ? { dentistId: d.dentistId } : {}) }));
  }
  discard(id: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.one(id))); }
  async version(id: string): Promise<number> { return Number((await firstValueFrom(this.http.get<Dto>(this.one(id))))['version']); }
  issue(id: string, expectedVersion: number, acknowledged: string[]): Promise<unknown> { return firstValueFrom(this.http.post(this.one(id, '/issue'), { expectedVersion, acknowledged })); }
  voidIt(id: string, reason: string): Promise<unknown> { return firstValueFrom(this.http.post(this.one(id, '/void'), { reason })); }
  correct(id: string, reason: string): Promise<unknown> { return firstValueFrom(this.http.post(this.one(id, '/correct'), { reason })); }

  /** Templates the person may use: the clinic's and their own. */
  async templates(): Promise<RxTemplate[]> {
    const r = await firstValueFrom(this.http.get<{ items: Dto[] }>(this.api.url('/rx-templates'), { params: new HttpParams().set('limit', '100') }));
    return r.items.map(toTemplate);
  }
  async createTemplate(t: RxTemplate): Promise<string> {
    return (await firstValueFrom(this.http.post<{ id: string }>(this.api.url('/rx-templates'), { name: t.name, items: t.items, ...(t.description ? { description: t.description } : {}) }))).id;
  }
  updateTemplate(t: RxTemplate, expectedVersion: number): Promise<unknown> {
    return firstValueFrom(this.http.put(this.api.url(`/rx-templates/${encodeURIComponent(t.id)}`), { expectedVersion, name: t.name, items: t.items, ...(t.description ? { description: t.description } : {}) }));
  }
  removeTemplate(id: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.api.url(`/rx-templates/${encodeURIComponent(id)}`))); }
}
