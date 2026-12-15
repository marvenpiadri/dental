import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiSession } from './api-session.service';

export type WaState = 'not_connected' | 'connected' | 'needs_attention' | 'disconnected';
export interface WaConnection { state: WaState; displayPhone?: string | null; businessName?: string | null; connectedAt?: string | null; checkedAt?: string | null }
export type WaSetup = { ready: false; missing: string[] } | { ready: true; appId: string; configId: string; graphVersion: string };
export interface WaStatus { setup: WaSetup; connection: WaConnection }
export type WaFailure = 'setup' | 'mismatch' | 'meta' | 'upstream' | 'denied' | 'failed';

/** The clinic's WhatsApp Business connection. Only public ids and the connection's display details cross to the browser; the token stays on the server. */
@Injectable({ providedIn: 'root' })
export class WhatsappApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private url = (tail = ''): string => this.api.url('/clinic/whatsapp' + tail);

  status(): Promise<WaStatus> { return firstValueFrom(this.http.get<WaStatus>(this.url())); }
  async connect(code: string, wabaId: string, phoneNumberId: string): Promise<WaConnection> {
    try { return (await firstValueFrom(this.http.post<{ connection: WaConnection }>(this.url('/connect'), { code, wabaId, phoneNumberId }))).connection; } catch (e) { throw failure(e); }
  }
  /** Reads the number back; sends no message. */
  test(): Promise<{ ok: boolean }> { return firstValueFrom(this.http.post<{ ok: boolean }>(this.url('/test'), {})); }
  disconnect(): Promise<unknown> { return firstValueFrom(this.http.delete(this.url())); }
}

export const failure = (e: unknown): WaFailure => {
  if (!(e instanceof HttpErrorResponse)) return 'failed';
  const code = (e.error as { error?: { code?: string } } | null)?.error?.code;
  return code === 'setup_required' ? 'setup' : code === 'asset_mismatch' ? 'mismatch' : code === 'meta_rejected' ? 'meta' : code === 'upstream' ? 'upstream' : e.status === 403 ? 'denied' : 'failed';
};
