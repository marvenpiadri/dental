import { ChangeDetectionStrategy, Component, afterNextRender, computed, input, signal } from '@angular/core';
import { DAYS, PublicClinic, PublicService } from '../rules/public-record';
import { COUNTRIES, formatMoney } from '../regional/regional-rules';
import { ClinicMapComponent } from './clinic-map.component';

const L = {
  en: { call: 'Call', whatsapp: 'WhatsApp', directions: 'Directions', about: 'About', dentist: 'Your dentist', services: 'Treatments', specialties: 'Specialties', hours: 'Opening hours', closed: 'Closed', languages: 'Languages spoken', gallery: 'Photographs', find: 'Find us', contact: 'Contact', map: 'Map of the clinic', draft: 'Preview. This page is not public yet.', from: 'Page by', website: 'Website', from_: 'From', follow: 'Follow us', nav: 'Contact the clinic', mapsLabel: 'Google Maps', today: 'Today', sections: 'Sections of this page' },
  fr: { call: 'Appeler', whatsapp: 'WhatsApp', directions: 'Itinéraire', about: 'À propos', dentist: 'Votre dentiste', services: 'Soins', specialties: 'Spécialités', hours: 'Horaires', closed: 'Fermé', languages: 'Langues parlées', gallery: 'Photographies', find: 'Nous trouver', contact: 'Contact', map: 'Plan du cabinet', draft: 'Aperçu. Cette page n\'est pas encore publique.', from: 'Page par', website: 'Site web', from_: 'À partir de', follow: 'Suivez-nous', nav: 'Contacter le cabinet', mapsLabel: 'Google Maps', today: 'Aujourd\'hui', sections: 'Sections de cette page' },
} as const;

const digits = (s: string): string => s.replace(/\D/g, '');

/** The public clinic page. It renders a PublicClinic only, so private data can't reach it. The same component shows the live page and the previews. */
@Component({
  selector: 'den-clinic-page',
  imports: [ClinicMapComponent],
  templateUrl: './clinic-page.component.html',
  styleUrl: './clinic-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ClinicPageComponent {
  readonly clinic = input.required<PublicClinic>();
  /** Shows the "not public yet" banner (previews of drafts). */
  readonly draft = input(false);
  protected readonly l = computed(() => L[this.clinic().lang === 'fr' ? 'fr' : 'en']);
  protected readonly locale = computed(() => (this.clinic().lang === 'fr' ? 'fr' : 'en'));
  protected readonly tel = computed(() => { const p = this.clinic().phone; return p ? `tel:${p.replace(/[^\d+]/g, '')}` : null; });
  protected readonly wa = computed(() => { const w = this.clinic().whatsapp; return w && digits(w) ? `https://wa.me/${digits(w)}` : null; });
  protected readonly route = computed(() => { const c = this.clinic(); return c.lat !== undefined && c.lng !== undefined ? `https://www.google.com/maps/dir/?api=1&destination=${c.lat},${c.lng}` : c.address ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([c.address, c.city].filter(Boolean).join(', '))}` : null; });
  protected readonly place = computed(() => [this.clinic().city, this.clinic().country].filter(Boolean).join(', '));
  protected readonly currency = computed(() => COUNTRIES.find((x) => x.code === this.clinic().countryCode)?.currency);
  protected readonly social = computed(() => { const c = this.clinic(); return [c.website && { label: this.l().website, url: c.website }, c.instagram && { label: 'Instagram', url: c.instagram }, c.facebook && { label: 'Facebook', url: c.facebook }, ...c.otherLinks].filter((x): x is { label: string; url: string } => !!x); });
  protected readonly days = computed(() => {
    const h = this.clinic().hours, fmt = new Intl.DateTimeFormat(this.locale(), { weekday: 'long', timeZone: 'UTC' });
    return DAYS.map((d, i) => ({ name: fmt.format(new Date(Date.UTC(2024, 0, 1 + i))), text: (h?.[d] ?? []).map((x) => `${x.open} – ${x.close}`).join('  ·  ') }));
  });
  protected readonly dentistBio = computed(() => { const d = this.clinic().dentist; return !!(d?.name || d?.bio || d?.qualifications?.length); });

  protected readonly initials = computed(() => this.clinic().name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => Array.from(w)[0]).join('').toUpperCase());
  /** Index in `days()` (Monday first); -1 until the browser knows the visitor's day, so the prerendered page and the hydrated one match. */
  protected readonly today = signal(-1);
  constructor() { afterNextRender(() => this.today.set((new Date().getDay() + 6) % 7)); }

  protected readonly langLabel = (x: { label: string }): string => x.label;

  protected price(s: PublicService): string {
    const cur = this.currency(), f = (n: number) => (cur ? formatMoney(n, cur, this.locale()) : String(n));
    if (s.priceFrom === undefined) return '';
    return s.priceTo !== undefined && s.priceTo !== s.priceFrom ? `${f(s.priceFrom)} – ${f(s.priceTo)}` : `${this.l().from_} ${f(s.priceFrom)}`;
  }
}
