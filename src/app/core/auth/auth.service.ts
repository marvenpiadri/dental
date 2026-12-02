import { Injectable, computed, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';
import { ApiSession } from '../api/api-session.service';
import { TeamApi } from '../api/team-api.service';
import { Permission, Role, Staff, Who, can, canManageRole, diffFromRole } from './auth-rules';

/**
 * Who is signed in, and the clinic's team. The person is whoever the server signed in; permissions come from the server
 * (this service only decides what the screens show, the server enforces every action).
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly api = inject(ApiSession);
  private readonly team = inject(TeamApi);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private loading?: Promise<void>;

  /** The team, read when the Team screen opens (`loadStaff`). */
  readonly staff = signal<Staff[]>([]);
  readonly ready = signal(false);

  readonly user = computed<Staff | null>(() => { const me = this.api.who(); return me ? { id: me.id, name: me.name, role: me.role as Role } : null; });
  /** True while the sign-in screen must cover the app. */
  readonly gate = computed(() => this.ready() && !this.user());
  readonly role = computed<Role>(() => this.user()?.role ?? 'accountant');
  private readonly me = computed<Who>(() => ({ role: this.role() }));

  can(permission: Permission): boolean { return this.api.can(permission); }
  canAny(...permissions: Permission[]): boolean { return permissions.some((p) => this.can(p)); }
  /** May the signed-in person manage someone with this role? */
  canManage(role: Role): boolean { return canManageRole(this.me(), role); }

  init(): Promise<void> {
    if (!this.browser) return Promise.resolve();
    this.loading ??= (async () => { await this.api.refresh(); this.ready.set(true); })();
    return this.loading;
  }

  signOut(): void { void this.api.logout(); }

  async loadStaff(): Promise<void> { if (this.can('team.view')) this.staff.set(await this.team.list()); }

  /** The server refuses what the person may not do (a role above theirs, an email already used); that comes back as `false`. */
  private async change(work: () => Promise<unknown>): Promise<boolean> {
    try { await work(); } catch { return false; }
    await this.loadStaff().catch(() => undefined);
    return true;
  }

  addStaff(m: { name: string; email: string; role: Role; password: string; jobTitle?: string }): Promise<boolean> {
    if (!m.name.trim() || !this.can('team.create') || !this.canManage(m.role)) return Promise.resolve(false);
    return this.change(() => this.team.add({ ...m, name: m.name.trim(), email: m.email.trim() }));
  }

  /** Changes a person's role, job title or permissions (the wanted set, stored as changes to the role's defaults). Permission changes are the owner's. */
  async updateStaff(id: string, patch: { role?: Role; jobTitle?: string; wanted?: ReadonlySet<Permission> }): Promise<boolean> {
    const target = this.staff().find((s) => s.id === id);
    if (!target || !this.can('team.edit') || !this.canManage(target.role) || (patch.role && !this.canManage(patch.role))) return false;
    if (patch.wanted && this.role() !== 'owner') return false;
    return this.change(async () => {
      const role = patch.role ?? target.role;
      if (patch.role !== undefined || patch.jobTitle !== undefined) await this.team.update(id, { ...(patch.jobTitle !== undefined ? { jobTitle: patch.jobTitle.trim() } : {}), ...(patch.role ? { role: patch.role } : {}) });
      if (patch.wanted) { const d = diffFromRole(role, patch.wanted); await this.team.setPermissions(id, d.extra ?? [], d.removed ?? []); }
      else if (patch.role && patch.role !== target.role && patch.role !== 'owner') await this.team.setPermissions(id, [], []); // a new role starts from its own defaults
    });
  }

  /** Suspends sign-in without deleting anything the person did, and ends their sessions. A reason is required. */
  suspend(id: string, reason: string): Promise<boolean> {
    const target = this.staff().find((s) => s.id === id);
    if (!target || !reason.trim() || !this.can('team.manage') || !this.canManage(target.role)) return Promise.resolve(false);
    return this.change(() => this.team.suspend(id, reason.trim()));
  }

  reactivate(id: string): Promise<boolean> {
    const target = this.staff().find((s) => s.id === id);
    if (!target || !this.can('team.manage') || !this.canManage(target.role)) return Promise.resolve(false);
    return this.change(() => this.team.reactivate(id));
  }
}
