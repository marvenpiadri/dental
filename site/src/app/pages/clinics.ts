import { ChangeDetectionStrategy, Component, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { API_URL, APP_URL } from '../core/site';
import { SiteService, pair } from '../core/site-service';
import { Seo } from '../core/seo';

const PAGE = 15;
interface Item { id: string; name: string; intro: string | null; city: string; region: string | null; address: string | null; path: string }
interface Result { total: number; cities: string[]; items: Item[] }
const copy = pair(
  {
    h1: 'Find a clinic that runs on Dontalist.', lead: 'Clinics that subscribe to Dontalist are listed here. Each card opens the clinic’s own page.',
    city: 'City', allCities: 'All cities', search: 'Search by clinic or address', open: 'View clinic',
    prev: 'Previous', next: 'Next', showing: (a: number, b: number, n: number) => `Showing ${a} to ${b} of ${n}`,
    none: 'No clinics are listed yet.', noneP: 'Clinics that subscribe to Dontalist appear here.', cta: 'Become a Dontalist', noMatch: 'No clinic matches your search.',
    loading: 'Loading clinics', failed: 'The list could not be loaded.', retry: 'Try again',
  },
  {
    h1: 'Trouvez un cabinet qui fonctionne avec Dontalist.', lead: 'Les cabinets abonnés à Dontalist sont listés ici. Chaque carte ouvre la page du cabinet.',
    city: 'Ville', allCities: 'Toutes les villes', search: 'Rechercher un cabinet ou une adresse', open: 'Voir le cabinet',
    prev: 'Précédent', next: 'Suivant', showing: (a: number, b: number, n: number) => `Affichage de ${a} à ${b} sur ${n}`,
    none: 'Aucun cabinet n’est encore listé.', noneP: 'Les cabinets abonnés à Dontalist apparaissent ici.', cta: 'Devenir Dontalist', noMatch: 'Aucun cabinet ne correspond à votre recherche.',
    loading: 'Chargement des cabinets', failed: 'La liste n’a pas pu être chargée.', retry: 'Réessayer',
  },
);

const seo = pair(
  { title: 'Clinics Using Dontalist | Dental Clinic Directory', description: 'Dental clinics that use Dontalist, listed with their city, address and public profile page.' },
  { title: 'Cabinets utilisant Dontalist | Annuaire de cabinets dentaires', description: 'Les cabinets dentaires qui utilisent Dontalist, avec leur ville, leur adresse et leur page de profil public.' },
);

@Component({
  selector: 'ds-clinics',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './clinics.html',
  styleUrl: './clinics.css',
})
export class Clinics {
  private readonly site = inject(SiteService);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly c = this.site.pick(copy);
  protected readonly lang = this.site.lang;
  protected readonly app = APP_URL;
  protected readonly state = signal<'loading' | 'ready' | 'error'>('loading');
  protected readonly items = signal<Item[]>([]);
  protected readonly cities = signal<string[]>([]);
  protected readonly total = signal(0);
  protected readonly city = signal(''); protected readonly q = signal(''); protected readonly page = signal(0);
  protected readonly from = () => this.page() * PAGE + 1;
  protected readonly to = () => Math.min(this.total(), this.page() * PAGE + PAGE);
  private timer: ReturnType<typeof setTimeout> | undefined;
  private seq = 0;

  constructor() { inject(Seo).set(() => this.seo(), 'clinics'); if (this.browser) void this.load(); }
  private readonly seo = this.site.pick(seo);

  /** Filtering and paging happen in the database; the page only ever holds one page of results. The latest request wins. */
  protected async load(): Promise<void> {
    const n = ++this.seq; this.state.set('loading');
    const u = new URL('/v1/public/clinics', API_URL); u.searchParams.set('limit', String(PAGE)); u.searchParams.set('offset', String(this.page() * PAGE));
    if (this.city()) u.searchParams.set('city', this.city()); if (this.q().trim()) u.searchParams.set('q', this.q().trim());
    try {
      const r = await fetch(u); if (!r.ok) throw new Error(String(r.status));
      const j = (await r.json()) as Result; if (n !== this.seq) return;
      this.items.set(j.items); this.total.set(j.total); if (!this.city() && !this.q().trim()) this.cities.set(j.cities); this.state.set('ready');
    } catch { if (n === this.seq) this.state.set('error'); }
  }
  protected setCity(e: Event): void { this.city.set((e.target as HTMLSelectElement).value); this.page.set(0); void this.load(); }
  protected setQ(e: Event): void { this.q.set((e.target as HTMLInputElement).value); this.page.set(0); clearTimeout(this.timer); this.timer = setTimeout(() => void this.load(), 300); }
  protected go(d: number): void { this.page.update((p) => p + d); scrollTo({ top: 0 }); void this.load(); }
}
