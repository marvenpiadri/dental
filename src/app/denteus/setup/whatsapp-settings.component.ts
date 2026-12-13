import { ChangeDetectionStrategy, Component, DOCUMENT, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { ApiSession } from '../../core/api/api-session.service';
import { WaConnection, WaFailure, WaSetup, WhatsappApi, failure } from '../../core/api/whatsapp-api.service';
import { I18n } from '../../core/i18n/i18n.service';

interface Fb { init(o: object): void; login(cb: (r: { authResponse?: { code?: string } }) => void, o: object): void }
interface Signup { phoneNumberId?: string; wabaId?: string; cancelled?: boolean }
type Phase = 'loading' | 'ready' | 'connecting' | 'error';

/**
 * Settings → Messages → WhatsApp Business. Meta's Embedded Signup runs in a Meta popup: it returns a one-time code and the chosen account and number,
 * which the server exchanges for the access token. The page never sees the token or the app secret. Nothing here sends a message.
 * shortcut: the popup flow is not exercised against Meta (no app credentials in development); verify with a real app before release.
 */
@Component({
  selector: 'den-whatsapp-settings',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" [attr.aria-label]="t('wa.title')">
      <div class="line"><span class="lab">{{ t('wa.title') }}</span>
        <div class="ctl col">
          @switch (phase()) {
            @case ('loading') { <p class="muted" role="status">{{ t('common.loading') }}</p> }
            @default {
              @if (!setup()?.ready) {
                <p class="muted">{{ t('wa.setup') }}</p>
                @if (missing().length) { <p class="muted mono">{{ missing().join(', ') }}</p> }
              } @else {
                <p class="status"><span class="dot" [attr.data-state]="state()"></span>{{ t(stateKey[state()]) }}@if (phase() === 'connecting') { · {{ t('wa.connecting') }} }</p>
                @if (conn().displayPhone || conn().businessName) { <p class="muted">{{ conn().businessName }}{{ conn().businessName && conn().displayPhone ? ' · ' : '' }}{{ conn().displayPhone }}</p> }
                @if (state() === 'needs_attention') { <p class="muted">{{ t('wa.attention') }}</p> }
                @if (state() === 'not_connected') { <p class="muted">{{ t('wa.gives') }}</p> }
                @if (note(); as n) { <p class="muted" [class.warn]="n.bad" role="status">{{ t(n.key) }}</p> }
                @if (error(); as e) { <p class="muted warn" role="alert">{{ t(errKey[e]) }}</p> }
                @if (editable()) {
                  <div class="acts">
                    @if (state() === 'connected') {
                      <button type="button" class="btn" [disabled]="busy()" (click)="test()">{{ t('wa.test') }}</button>
                      <button type="button" class="btn" [disabled]="busy()" (click)="connect()">{{ t('wa.reconnect') }}</button>
                      <button type="button" class="btn" [disabled]="busy()" (click)="confirming.set(true)">{{ t('wa.disconnect') }}</button>
                    } @else {
                      <button type="button" class="btn btn--primary" [disabled]="busy()" (click)="connect()">{{ t(state() === 'not_connected' ? 'wa.connect' : 'wa.reconnect') }}</button>
                      @if (state() === 'needs_attention') { <button type="button" class="btn" [disabled]="busy()" (click)="confirming.set(true)">{{ t('wa.disconnect') }}</button> }
                    }
                  </div>
                } @else { <p class="muted">{{ t('wa.owner') }}</p> }
                @if (confirming()) {
                  <div class="confirm" role="alertdialog" aria-labelledby="wa-q">
                    <h3 id="wa-q">{{ t('wa.disconnect.q') }}</h3>
                    <p>{{ t('wa.disconnect.text') }}</p>
                    <div class="acts"><button type="button" class="btn btn--primary" (click)="disconnect()">{{ t('wa.disconnect') }}</button><button type="button" class="btn" (click)="confirming.set(false)">{{ t('common.cancel') }}</button></div>
                  </div>
                }
              }
            }
          }
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: contents; }
    .line { display: flex; gap: 32px; align-items: flex-start; padding: 0; }
    .card { padding: 32px 0; border-bottom: 1px solid var(--app-line); }
    .lab { flex: 0 0 220px; font-size: 14px; font-weight: 600; padding-top: 2px; } .ctl { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; }
    .muted { margin: 0; color: var(--app-muted); font-size: 13px; line-height: 1.5; max-width: 64ch; } .mono { font-family: ui-monospace, monospace; } .warn { color: var(--app-danger, #b42318); }
    .status { margin: 0; display: flex; align-items: center; gap: 8px; font-weight: 600; } .dot { width: 8px; height: 8px; border-radius: 50%; background: var(--app-muted); }
    .dot[data-state='connected'] { background: var(--app-ok, #1a7f4b); } .dot[data-state='needs_attention'] { background: var(--app-warn, #b7791f); }
    .acts { display: flex; gap: 8px; flex-wrap: wrap; }
    .confirm { padding: 16px; border: 1px solid var(--app-warn, #b7791f); border-radius: 8px; } .confirm h3 { margin: 0 0 6px; font-size: 1rem; } .confirm p { margin: 0 0 12px; color: var(--app-muted); line-height: 1.5; }
    @media (max-width: 900px) { .line { flex-direction: column; gap: 8px; } }
  `,
})
export class WhatsappSettingsComponent implements OnInit, OnDestroy {
  private readonly api = inject(WhatsappApi);
  private readonly session = inject(ApiSession);
  private readonly doc = inject(DOCUMENT);
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly phase = signal<Phase>('loading');
  protected readonly setup = signal<WaSetup | null>(null);
  protected readonly conn = signal<WaConnection>({ state: 'not_connected' });
  protected readonly error = signal<WaFailure | 'cancelled' | 'incomplete' | null>(null);
  protected readonly note = signal<{ key: 'wa.tested' | 'wa.expired' | 'wa.disconnected'; bad: boolean } | null>(null);
  protected readonly confirming = signal(false);
  protected readonly editable = computed(() => this.session.can('settings.manage'));
  protected readonly state = computed(() => this.conn().state);
  protected readonly busy = computed(() => this.phase() === 'connecting');
  protected readonly missing = computed(() => { const s = this.setup(); return s && !s.ready ? s.missing : []; });
  protected readonly stateKey = { not_connected: 'wa.s.none', connected: 'wa.s.connected', needs_attention: 'wa.s.attention', disconnected: 'wa.s.disconnected' } as const;
  protected readonly errKey = { setup: 'wa.e.setup', mismatch: 'wa.e.mismatch', meta: 'wa.e.meta', upstream: 'wa.e.upstream', denied: 'wa.e.denied', failed: 'wa.e.failed', cancelled: 'wa.e.cancelled', incomplete: 'wa.e.incomplete' } as const;
  private signup?: Signup;
  private readonly onMessage = (e: MessageEvent): void => {
    if (!/^https:\/\/(www|web)\.facebook\.com$/.test(e.origin)) return;
    try {
      const d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
      if (d?.type !== 'WA_EMBEDDED_SIGNUP') return;
      if (d.event === 'FINISH' && d.data?.phone_number_id && d.data?.waba_id) this.signup = { phoneNumberId: String(d.data.phone_number_id), wabaId: String(d.data.waba_id) };
      else if (d.event === 'CANCEL') this.signup = { cancelled: true };
    } catch { /* not ours */ }
  };

  ngOnInit(): void { this.doc.defaultView?.addEventListener('message', this.onMessage); void this.load(); }
  ngOnDestroy(): void { this.doc.defaultView?.removeEventListener('message', this.onMessage); }

  private async load(): Promise<void> {
    try { const s = await this.api.status(); this.setup.set(s.setup); this.conn.set(s.connection); this.phase.set('ready'); } catch { this.error.set('failed'); this.phase.set('ready'); }
  }

  private sdk(appId: string, version: string): Promise<Fb> {
    const w = this.doc.defaultView as unknown as { FB?: Fb; fbAsyncInit?: () => void };
    const init = (): Fb => { w.FB!.init({ appId, autoLogAppEvents: false, xfbml: false, version }); return w.FB!; };
    if (w.FB) return Promise.resolve(init());
    return new Promise((done, fail) => {
      w.fbAsyncInit = () => done(init());
      const s = this.doc.createElement('script'); s.src = 'https://connect.facebook.net/en_US/sdk.js'; s.async = true; s.onerror = () => fail(new Error('sdk'));
      this.doc.head.appendChild(s);
    });
  }

  protected async connect(): Promise<void> {
    const s = this.setup(); if (!s?.ready || !this.editable()) return;
    this.error.set(null); this.note.set(null); this.signup = undefined; this.phase.set('connecting');
    try {
      const fb = await this.sdk(s.appId, s.graphVersion);
      const code = await new Promise<string | undefined>((done) => fb.login((r) => done(r.authResponse?.code), { config_id: s.configId, response_type: 'code', override_default_response_type: true, extras: { setup: {}, sessionInfoVersion: '3' } }));
      // Meta posts the chosen account and number just before or after the login callback returns.
      for (let i = 0; i < 20 && !this.signup; i++) await new Promise((r) => setTimeout(r, 150));
      const a = this.signup as Signup | undefined;
      if (!code || a?.cancelled) { this.error.set('cancelled'); this.phase.set('ready'); return; }
      if (!a?.wabaId || !a.phoneNumberId) { this.error.set('incomplete'); this.phase.set('ready'); return; }
      this.conn.set(await this.api.connect(code, a.wabaId, a.phoneNumberId));
      this.phase.set('ready');
    } catch (e) { this.error.set(e instanceof Error && e.message === 'sdk' ? 'upstream' : failure(e)); this.phase.set('ready'); }
  }

  protected async test(): Promise<void> {
    this.error.set(null); this.note.set(null);
    try { const r = await this.api.test(); if (r.ok) this.note.set({ key: 'wa.tested', bad: false }); else { this.note.set({ key: 'wa.expired', bad: true }); await this.load(); } } catch (e) { this.error.set(failure(e)); }
  }

  protected async disconnect(): Promise<void> {
    this.confirming.set(false); this.error.set(null);
    try { await this.api.disconnect(); this.note.set({ key: 'wa.disconnected', bad: false }); await this.load(); } catch (e) { this.error.set(failure(e)); }
  }
}
