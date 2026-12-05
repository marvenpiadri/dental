import { Router } from '@angular/router';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { I18n } from '../i18n/i18n.service';
import { Key } from '../i18n/i18n.service';
import { ApiSession } from '../api/api-session.service';
import { apiMessage } from '../api/api.interceptor';
import { Role } from './auth-rules';

export const ROLE_KEY: Record<Role, Key> = { owner: 'team.role.owner', admin: 'team.role.admin', dentist: 'team.role.dentist', assistant: 'team.role.assistant', reception: 'team.role.reception', accountant: 'team.role.accountant' };

@Component({
  selector: 'den-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (sent()) {
        <section class="box" role="status">
          <img class="logo" src="logo.png" alt="" width="56" height="56" />
          <h1>{{ t('auth.signup.sentTitle') }}</h1>
          <p>{{ t('auth.signup.sent') }}</p>
          <button class="btn" type="button" (click)="sent.set(false); mode.set('in')">{{ t('auth.signup.back') }}</button>
        </section>
      } @else if (mode() === 'up') {
        <form class="box" (submit)="$event.preventDefault(); signup(clinic.value, owner.value, mail.value, phone.value, pw.value, pw2.value)">
          <img class="logo" src="logo.png" alt="" width="56" height="56" />
          <h1>{{ t('auth.signup.title') }}</h1>
          <p class="hint">{{ t('auth.signup.hint') }}</p>
          <input class="input" #clinic maxlength="200" required [placeholder]="t('auth.signup.clinic')" [attr.aria-label]="t('auth.signup.clinic')" />
          <input class="input" #owner autocomplete="name" maxlength="200" required [placeholder]="t('auth.signup.owner')" [attr.aria-label]="t('auth.signup.owner')" />
          <input class="input" #mail type="email" autocomplete="email" maxlength="254" required [placeholder]="t('auth.email')" [attr.aria-label]="t('auth.email')" />
          <input class="input" #phone type="tel" autocomplete="tel" maxlength="30" required [placeholder]="t('auth.signup.phone')" [attr.aria-label]="t('auth.signup.phone')" />
          <input class="input" #pw type="password" autocomplete="new-password" minlength="12" maxlength="200" required [placeholder]="t('auth.password')" [attr.aria-label]="t('auth.password')" /><input class="input" #pw2 type="password" autocomplete="new-password" minlength="12" maxlength="200" required [placeholder]="t('auth.signup.confirm')" [attr.aria-label]="t('auth.signup.confirm')" /><small class="hint">{{ t('auth.signup.pwHint') }}</small>
          @if (problem()) { <p class="error-text" role="alert">{{ problem() }}</p> }
          <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ t('auth.signup.submit') }}</button>
          <button class="link" type="button" (click)="mode.set('in'); problem.set('')">{{ t('auth.signup.have') }}</button>
        </form>
      } @else {
      <form class="box" (submit)="$event.preventDefault(); login(email.value, password.value)">
        <img class="logo" src="logo.png" alt="" width="56" height="56" />
        <h1>{{ t('auth.title') }}</h1>
        <input class="input" #email type="email" autocomplete="username" maxlength="254" required [placeholder]="t('auth.email')" [attr.aria-label]="t('auth.email')" />
        <input class="input" #password type="password" autocomplete="current-password" maxlength="200" required [placeholder]="t('auth.password')" [attr.aria-label]="t('auth.password')" />
        @if (problem()) { <p class="error-text" role="alert">{{ problem() }}</p> }
        <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ t('auth.signin') }}</button>
        <button class="link" type="button" (click)="mode.set('up'); problem.set('')">{{ t('auth.signup.link') }}</button>
      </form>
      }
`,
  styles: `
    :host { display: grid; place-items: center; height: 100%; background: var(--app-canvas); padding: 16px; }
    .box { display: grid; gap: 14px; width: min(360px, 100%); padding: 0; }
    h1 { margin: 0; font-size: 17px; }
    .logo { border-radius: 12px; }
    .hint { margin: 0; font-size: 13px; color: var(--app-muted); }
    .link { background: none; border: 0; padding: 4px; font: inherit; font-size: 13px; color: var(--app-muted); text-decoration: underline; cursor: pointer; }`,
})
export class SignInComponent {
  protected readonly t = inject(I18n).t;
  private readonly api = inject(ApiSession);
  private readonly router = inject(Router);
  protected readonly problem = signal('');
  protected readonly busy = signal(false);
  protected readonly mode = signal<'in' | 'up'>('in');
  protected readonly sent = signal(false);

  protected async signup(clinicName: string, ownerName: string, email: string, phone: string, password: string, confirm: string): Promise<void> {
    if (password !== confirm) { this.problem.set(this.t('auth.signup.mismatch')); return; }
    this.busy.set(true); this.problem.set('');
    try { await this.api.signup({ clinicName, ownerName, email, phone, password }); this.sent.set(true); }
    catch (e) { this.problem.set(apiMessage(e, this.t('auth.signup.failed'))); }
    finally { this.busy.set(false); }
  }

  protected async login(email: string, password: string): Promise<void> {
    this.busy.set(true); this.problem.set('');
    try { await this.api.login(email, password); if (this.router.url.startsWith('/login')) await this.router.navigateByUrl('/today'); }
    catch (e) { this.problem.set(apiMessage(e, this.t('auth.wrongLogin'))); }
    finally { this.busy.set(false); }
  }
}
