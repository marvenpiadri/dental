import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import type { Permission, Role, Staff } from '../auth/auth-rules';
import { ApiSession } from './api-session.service';

type Dto = Record<string, unknown>;

/** The clinic's team on the server. A person is added with an email and a password; removing someone is a suspension, so their history stays. */
@Injectable({ providedIn: 'root' })
export class TeamApi {
  private readonly http = inject(HttpClient);
  private readonly api = inject(ApiSession);
  private url = (path = ''): string => this.api.url(`/staff${path}`);

  async list(): Promise<Staff[]> {
    const r = await firstValueFrom(this.http.get<{ items: Dto[] }>(this.url()));
    return r.items.map((x) => ({
      id: String(x['id']), name: String(x['name']), email: String(x['email']), role: x['role'] as Role,
      ...(x['jobTitle'] ? { jobTitle: String(x['jobTitle']) } : {}),
      ...(x['suspended'] ? { suspendedAt: 'suspended', suspendedReason: String(x['suspendedReason'] ?? '') } : {}),
      extra: x['extra'] as Permission[], removed: x['removed'] as Permission[],
    }));
  }

  add(m: { name: string; email: string; role: Role; password: string; jobTitle?: string }): Promise<unknown> {
    return firstValueFrom(this.http.post(this.url(), { ...m, jobTitle: m.jobTitle?.trim() || undefined }));
  }
  update(id: string, patch: { jobTitle?: string; role?: Role }): Promise<unknown> { return firstValueFrom(this.http.patch(this.url(`/${id}`), patch)); }
  setPermissions(id: string, extra: Permission[], removed: Permission[]): Promise<unknown> { return firstValueFrom(this.http.put(this.url(`/${id}/permissions`), { extra, removed })); }
  suspend(id: string, reason: string): Promise<unknown> { return firstValueFrom(this.http.post(this.url(`/${id}/suspend`), { reason })); }
  reactivate(id: string): Promise<unknown> { return firstValueFrom(this.http.post(this.url(`/${id}/reactivate`), {})); }
}
