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
          <span class="field"><input class="input" #pw [type]="show() ? 'text' : 'password'" autocomplete="new-password" minlength="12" maxlength="200" required [placeholder]="t('auth.password')" [attr.aria-label]="t('auth.password')" /><button class="eye" type="button" (click)="show.set(!show())" [attr.aria-label]="t(show() ? 'auth.hidePassword' : 'auth.showPassword')" [attr.aria-pressed]="show()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">@if (show()) {<path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.5 7a13 13 0 0 1-2.6 3.9M6.1 6.1A13 13 0 0 0 2.5 12c1 2.7 4.5 7 9.5 7 1.5 0 2.8-.4 4-1"/>} @else {<path d="M2.5 12C3.5 9.3 7 5 12 5s8.5 4.3 9.5 7c-1 2.7-4.5 7-9.5 7s-8.5-4.3-9.5-7z"/><circle cx="12" cy="12" r="3"/>}</svg></button></span><span class="field"><input class="input" #pw2 [type]="show() ? 'text' : 'password'" autocomplete="new-password" minlength="12" maxlength="200" required [placeholder]="t('auth.signup.confirm')" [attr.aria-label]="t('auth.signup.confirm')" /><button class="eye" type="button" (click)="show.set(!show())" [attr.aria-label]="t(show() ? 'auth.hidePassword' : 'auth.showPassword')" [attr.aria-pressed]="show()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">@if (show()) {<path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.5 7a13 13 0 0 1-2.6 3.9M6.1 6.1A13 13 0 0 0 2.5 12c1 2.7 4.5 7 9.5 7 1.5 0 2.8-.4 4-1"/>} @else {<path d="M2.5 12C3.5 9.3 7 5 12 5s8.5 4.3 9.5 7c-1 2.7-4.5 7-9.5 7s-8.5-4.3-9.5-7z"/><circle cx="12" cy="12" r="3"/>}</svg></button></span><small class="hint">{{ t('auth.signup.pwHint') }}</small>
          @if (problem()) { <p class="error-text" role="alert">{{ problem() }}</p> }
          <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ t('auth.signup.submit') }}</button>
          <button class="link" type="button" (click)="mode.set('in'); problem.set('')">{{ t('auth.signup.have') }}</button>
        </form>
      } @else {
      <form class="box" (submit)="$event.preventDefault(); login(email.value, password.value)">
        <img class="logo" src="logo.png" alt="" width="56" height="56" />
        <h1>{{ t('auth.title') }}</h1>
        <input class="input" #email type="email" autocomplete="username" maxlength="254" required [placeholder]="t('auth.email')" [attr.aria-label]="t('auth.email')" />
        <span class="field"><input class="input" #password [type]="show() ? 'text' : 'password'" autocomplete="current-password" maxlength="200" required [placeholder]="t('auth.password')" [attr.aria-label]="t('auth.password')" /><button class="eye" type="button" (click)="show.set(!show())" [attr.aria-label]="t(show() ? 'auth.hidePassword' : 'auth.showPassword')" [attr.aria-pressed]="show()"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">@if (show()) {<path d="M3 3l18 18M10.6 10.6a3 3 0 0 0 4.2 4.2M9.9 5.1A9.8 9.8 0 0 1 12 5c5 0 8.5 4.3 9.5 7a13 13 0 0 1-2.6 3.9M6.1 6.1A13 13 0 0 0 2.5 12c1 2.7 4.5 7 9.5 7 1.5 0 2.8-.4 4-1"/>} @else {<path d="M2.5 12C3.5 9.3 7 5 12 5s8.5 4.3 9.5 7c-1 2.7-4.5 7-9.5 7s-8.5-4.3-9.5-7z"/><circle cx="12" cy="12" r="3"/>}</svg></button></span>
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
    .field { position: relative; display: grid; }
    .field .input { padding-right: 40px; }
    .eye { position: absolute; right: 4px; top: 50%; transform: translateY(-50%); display: grid; place-items: center; width: 32px; height: 32px; border: 0; border-radius: 6px; background: none; color: var(--app-muted); cursor: pointer; }
    .eye:hover { color: inherit; }
    .eye:focus-visible { outline: 2px solid currentColor; outline-offset: 1px; }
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
  protected readonly show = signal(false);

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
