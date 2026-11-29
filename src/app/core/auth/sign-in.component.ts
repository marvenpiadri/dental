import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18n } from '../i18n/i18n.service';
import { Key } from '../i18n/i18n.service';
import { AuthService } from './auth.service';
import { ApiSession } from '../api/api-session.service';
import { apiMessage } from '../api/api.interceptor';
import { Role, isActive } from './auth-rules';

export const ROLE_KEY: Record<Role, Key> = { owner: 'team.role.owner', admin: 'team.role.admin', dentist: 'team.role.dentist', assistant: 'team.role.assistant', reception: 'team.role.reception', accountant: 'team.role.accountant' };

@Component({
  selector: 'den-sign-in',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (server) {
      @if (sent()) {
        <section class="box" role="status">
          <img class="logo" src="logo.png" alt="" width="56" height="56" />
          <h1>{{ t('auth.signup.sentTitle') }}</h1>
          <p>{{ t('auth.signup.sent') }}</p>
          <button class="btn" type="button" (click)="sent.set(false); mode.set('in')">{{ t('auth.signup.back') }}</button>
        </section>
      } @else if (mode() === 'up') {
        <form class="box" (submit)="$event.preventDefault(); signup(clinic.value, owner.value, mail.value, phone.value, pw.value)">
          <img class="logo" src="logo.png" alt="" width="56" height="56" />
          <h1>{{ t('auth.signup.title') }}</h1>
          <p class="hint">{{ t('auth.signup.hint') }}</p>
          <label class="field"><span class="label">{{ t('auth.signup.clinic') }}</span><input class="input" #clinic maxlength="200" required /></label>
          <label class="field"><span class="label">{{ t('auth.signup.owner') }}</span><input class="input" #owner autocomplete="name" maxlength="200" required /></label>
          <label class="field"><span class="label">{{ t('auth.email') }}</span><input class="input" #mail type="email" autocomplete="email" maxlength="254" required /></label>
          <label class="field"><span class="label">{{ t('auth.signup.phone') }}</span><input class="input" #phone type="tel" autocomplete="tel" maxlength="30" required /></label>
          <label class="field"><span class="label">{{ t('auth.password') }}</span><input class="input" #pw type="password" autocomplete="new-password" minlength="12" maxlength="200" required /><small class="hint">{{ t('auth.signup.pwHint') }}</small></label>
          @if (problem()) { <p class="error-text" role="alert">{{ problem() }}</p> }
          <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ t('auth.signup.submit') }}</button>
          <button class="link" type="button" (click)="mode.set('in'); problem.set('')">{{ t('auth.signup.have') }}</button>
        </form>
      } @else {
      <form class="box" (submit)="$event.preventDefault(); login(email.value, password.value)">
        <img class="logo" src="logo.png" alt="" width="56" height="56" />
        <h1>{{ t('auth.title') }}</h1>
        <label class="field"><span class="label">{{ t('auth.email') }}</span><input class="input" #email type="email" autocomplete="username" maxlength="254" required /></label>
        <label class="field"><span class="label">{{ t('auth.password') }}</span><input class="input" #password type="password" autocomplete="current-password" maxlength="200" required /></label>
        @if (problem()) { <p class="error-text" role="alert">{{ problem() }}</p> }
        <button class="btn btn--primary" type="submit" [disabled]="busy()">{{ t('auth.signin') }}</button>
        <button class="link" type="button" (click)="mode.set('up'); problem.set('')">{{ t('auth.signup.link') }}</button>
      </form>
      }
    } @else {
    <form class="box" (submit)="$event.preventDefault(); go(who.value, pin.value); pin.value = ''">
      <img class="logo" src="logo.png" alt="" width="56" height="56" />
      <h1>{{ t('auth.title') }}</h1>
      <label class="field">
        <span class="label">{{ t('auth.who') }}</span>
        <select class="input" #who>
          @for (s of active(); track s.id) { <option [value]="s.id">{{ s.name }} · {{ t(roleKey[s.role]) }}</option> }
        </select>
      </label>
      <label class="field">
        <span class="label">{{ t('auth.pin') }}</span>
        <input class="input" #pin type="password" inputmode="numeric" autocomplete="off" maxlength="8" [attr.aria-invalid]="wrong()" />
      </label>
      @if (wrong()) { <p class="error-text" role="alert">{{ t('auth.wrong') }}</p> }
      <button class="btn btn--primary" type="submit">{{ t('auth.signin') }}</button>
    </form>
    }`,
  styles: `
    :host { display: grid; place-items: center; height: 100%; background: var(--app-canvas); padding: 16px; }
    .box { display: grid; gap: 14px; width: min(360px, 100%); padding: 28px; border: 1px solid var(--app-line); border-radius: var(--radius-card); background: var(--app-panel); }
    h1 { margin: 0; font-size: 17px; }
    .logo { border-radius: 12px; }
    .hint { margin: 0; font-size: 13px; color: var(--app-muted); }
    .link { background: none; border: 0; padding: 4px; font: inherit; font-size: 13px; color: var(--app-muted); text-decoration: underline; cursor: pointer; }`,
})
export class SignInComponent {
  protected readonly auth = inject(AuthService);
  protected readonly t = inject(I18n).t;
  protected readonly roleKey = ROLE_KEY;
  protected readonly wrong = signal(false);
  private readonly api = inject(ApiSession);
  protected readonly server = this.api.enabled;
  protected readonly problem = signal('');
  protected readonly busy = signal(false);
  protected readonly mode = signal<'in' | 'up'>('in');
  protected readonly sent = signal(false);

  protected async signup(clinicName: string, ownerName: string, email: string, phone: string, password: string): Promise<void> {
    this.busy.set(true); this.problem.set('');
    try { await this.api.signup({ clinicName, ownerName, email, phone, password }); this.sent.set(true); }
    catch (e) { this.problem.set(apiMessage(e, this.t('auth.signup.failed'))); }
    finally { this.busy.set(false); }
  }

  protected async login(email: string, password: string): Promise<void> {
    this.busy.set(true); this.problem.set('');
    try { await this.api.login(email, password); }
    catch (e) { this.problem.set(apiMessage(e, this.t('auth.wrongLogin'))); }
    finally { this.busy.set(false); }
  }
  protected readonly active = computed(() => this.auth.staff().filter(isActive));

  protected async go(id: string, pin: string): Promise<void> {
    this.wrong.set(!(await this.auth.signIn(id, pin)));
  }
}
