import { ChangeDetectionStrategy, Component, ElementRef, HostListener, OnInit, computed, effect, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { ApiSession } from './core/api/api-session.service';
import { AuthService } from './core/auth/auth.service';
import { SignInComponent } from './core/auth/sign-in.component';
import { I18n, Key, LANGS, Lang } from './core/i18n/i18n.service';
import { ThemeService } from './core/theme.service';
import { DentalStore } from './denteus/services/dental-store.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, SignInComponent],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App implements OnInit {
  protected readonly themeService = inject(ThemeService);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly store = inject(DentalStore);

  /** The next language in the list: with two languages the button flips between them. */
  protected nextLang(): Lang {
    const codes = LANGS.map((l) => l.code);
    return codes[(codes.indexOf(this.i18n.lang()) + 1) % codes.length];
  }

  protected nextLangLabel(): string {
    return LANGS.find((l) => l.code === this.nextLang())!.label;
  }

  protected nextLangShort(): string {
    return LANGS.find((l) => l.code === this.nextLang())!.short;
  }

  /** Which rail menu is open: the preferences (settings, language, theme) or the signed-in person's. */
  protected readonly menu = signal<'prefs' | 'user' | null>(null);
  protected toggle(m: 'prefs' | 'user'): void { this.menu.set(this.menu() === m ? null : m); }
  private readonly session = inject(ApiSession);
  protected readonly photoUrl = computed(() => { const id = this.session.who()?.photoFileId; return id ? this.session.url(`/files/${encodeURIComponent(id)}/content`) : ''; });
  private readonly host = inject(ElementRef<HTMLElement>);
  protected initials(name: string): string { return name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?'; }
  protected roleLabel(role: string): string { return this.t(('team.role.' + role) as Key); }
  @HostListener('document:click', ['$event']) closeOnOutside(e: Event): void {
    if (this.menu() && !(e.target as Element).closest('.tools')) this.menu.set(null);
  }
  @HostListener('document:keydown.escape') closeOnEscape(): void { this.menu.set(null); }

  private readonly router = inject(Router);
  /** Public clinic pages and the preview have their own layout: no staff navigation and no sign-in gate. */
  protected readonly publicPage = toSignal(this.router.events.pipe(filter((e) => e instanceof NavigationEnd), map(() => /^\/(\?.*)?$|^\/clinics\/|^\/(admin|preview|partnerships)([/?#]|$)/.test(this.router.url))), { initialValue: false });

  protected readonly auth = inject(AuthService);
  /** Appointment history shows who did what: the signed-in person, or the front desk while the app is open. */
  private readonly actor = effect(() => this.store.actor.set(this.auth.user()?.name ?? 'Front desk'));

  ngOnInit(): void {
    this.auth.init();
    // Load the clinic's records once for every page; failures show as store.loadFailed().
    this.store.init().catch(() => undefined);
  }
}
