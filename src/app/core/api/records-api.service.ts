import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Letter } from '../../denteus/models/dental.models';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;

export const toLetter = (r: Dto): Letter => ({
  id: String(r['id']), at: String(r['at']), kind: r['kind'] === 'referral' ? 'referral' : 'certificate', text: String(r['text'] ?? ''),
  ...(r['dentistId'] ? { dentistId: String(r['dentistId']) } : {}), ...(r['to'] ? { to: String(r['to']) } : {}),
  ...(typeof r['restDays'] === 'number' ? { restDays: r['restDays'] } : {}),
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
}
