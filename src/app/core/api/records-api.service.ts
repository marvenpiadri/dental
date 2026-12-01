import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { PatientInsurance } from '../../denteus/regional/insurance';
import type { Message } from '../../denteus/models/dental.models';
import type { Letter, PlanProposal, PrescriptionLine, VisitNote } from '../../denteus/models/dental.models';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;

export const toLetter = (r: Dto): Letter => ({
  id: String(r['id']), at: String(r['at']), kind: r['kind'] === 'referral' ? 'referral' : 'certificate', text: String(r['text'] ?? ''),
  ...(r['dentistId'] ? { dentistId: String(r['dentistId']) } : {}), ...(r['to'] ? { to: String(r['to']) } : {}),
  ...(typeof r['restDays'] === 'number' ? { restDays: r['restDays'] } : {}),
});

export const toVisit = (r: Dto): VisitNote => ({
  id: String(r['id']), at: String(r['at']),
  ...(r['appointmentId'] ? { appointmentId: String(r['appointmentId']) } : {}), ...(r['dentistId'] ? { dentistId: String(r['dentistId']) } : {}),
  ...(r['complaint'] ? { complaint: String(r['complaint']) } : {}), ...(r['findings'] ? { findings: String(r['findings']) } : {}), ...(r['care'] ? { care: String(r['care']) } : {}),
  ...(Array.isArray(r['prescription']) && r['prescription'].length ? { prescription: r['prescription'] as PrescriptionLine[] } : {}),
  ...(r['voidedAt'] ? { voidedAt: String(r['voidedAt']), voidReason: String(r['voidReason'] ?? '') } : {}),
});
export const toProposal = (r: Dto): PlanProposal => ({
  id: String(r['id']), version: Number(r['version']), at: String(r['at']), lines: (r['lines'] as PlanProposal['lines']) ?? [], total: Number(r['total']), status: r['status'] as PlanProposal['status'],
  ...(r['decidedAt'] ? { decidedAt: String(r['decidedAt']) } : {}),
});

/** Letters (certificates and referrals): written once, never edited. Reads the newest 50 only. */
@Injectable({ providedIn: 'root' })
export class RecordsApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private patient = (id: string, tail: string): string => this.api.url(`/patients/${encodeURIComponent(id)}${tail}`);

  async letters(patientId: string): Promise<Letter[]> {
    const r = await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId, '/letters'), { params: new HttpParams().set('limit', '50') }));
    return r.items.map(toLetter);
  }

  async addLetter(patientId: string, l: Letter): Promise<string> {
    const body: Dto = { kind: l.kind, text: l.text, ...(l.dentistId ? { dentistId: l.dentistId } : {}), ...(l.to ? { to: l.to } : {}), ...(l.restDays !== undefined ? { restDays: l.restDays } : {}) };
    return (await firstValueFrom(this.http.post<{ id: string }>(this.patient(patientId, '/letters'), body))).id;
  }

  /** The newest 50 visit notes. */
  async visits(patientId: string): Promise<VisitNote[]> {
    return (await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId, '/visits'), { params: new HttpParams().set('limit', '50') }))).items.map(toVisit);
  }
  /** The newest 50 quote versions. */
  async proposals(patientId: string): Promise<PlanProposal[]> {
    return (await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId, '/proposals'), { params: new HttpParams().set('limit', '50') }))).items.map(toProposal);
  }
  /** The server numbers the version and marks the open quote superseded. */
  addProposal(patientId: string, lines: PlanProposal['lines']): Promise<unknown> { return firstValueFrom(this.http.post(this.patient(patientId, '/proposals'), { lines })); }
  decideProposal(id: string, status: 'accepted' | 'declined'): Promise<unknown> { return firstValueFrom(this.http.post(this.api.url(`/proposals/${encodeURIComponent(id)}/decide`), { status })); }

  async insurances(patientId: string): Promise<PatientInsurance[]> {
    return (await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId, '/insurances')))).items.map((r) => ({
      id: String(r['id']), providerId: String(r['providerId']), providerName: String(r['providerName']), number: String(r['number']), addedAt: String(r['addedAt']),
      ...(r['policy'] ? { policy: String(r['policy']) } : {}), ...(r['notes'] ? { notes: String(r['notes']) } : {}),
    }));
  }
  addInsurance(patientId: string, i: PatientInsurance): Promise<unknown> {
    return firstValueFrom(this.http.post(this.patient(patientId, '/insurances'), { providerId: i.providerId, providerName: i.providerName, number: i.number, ...(i.policy ? { policy: i.policy } : {}), ...(i.notes ? { notes: i.notes } : {}) }));
  }
  removeInsurance(id: string): Promise<unknown> { return firstValueFrom(this.http.delete(this.api.url(`/insurances/${encodeURIComponent(id)}`))); }

  /** The newest 50 messages prepared for the patient, oldest first. */
  async messages(patientId: string): Promise<Message[]> {
    const r = await firstValueFrom(this.http.get<{ items: Dto[] }>(this.patient(patientId, '/messages'), { params: new HttpParams().set('limit', '50') }));
    return r.items.map((m) => ({ id: String(m['id']), at: String(m['at']), kind: m['kind'] as Message['kind'], text: String(m['text']), status: m['status'] as Message['status'], ...(m['appointmentId'] ? { appointmentId: String(m['appointmentId']) } : {}), ...(m['externalId'] ? { externalId: String(m['externalId']) } : {}) })).reverse();
  }
  /** The server marks a visit reminder's appointment as reminded in the same step. */
  addMessage(patientId: string, kind: Message['kind'], text: string, appointmentId?: string): Promise<unknown> {
    return firstValueFrom(this.http.post(this.patient(patientId, '/messages'), { kind, text, ...(appointmentId ? { appointmentId } : {}) }));
  }
}
