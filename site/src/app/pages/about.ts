import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteService, pair } from '../core/site-service';
import { APP_URL } from '../core/site';
import { Seo } from '../core/seo';

const copy = pair(
  { seo: { title: 'About Dontalist | Building Tools for Dental Clinics', description: 'Learn what Dontalist is building: dental practice management software available today and a wider dental-services ecosystem in development.' },
    h1: 'About Dontalist', intro: 'Dontalist is being built around the work of running a dental clinic.',
    why: { h2: 'Why Dontalist', ps: [
      'The starting point is practice-management software that brings the patient record, clinical charting and the day-to-day clinic workflow into one place.',
      'The longer-term ambition is to build services and partnerships around the clinic, beyond the software itself. Those wider services are still in development and stay marked as planned until they are available.',
    ] },
    now: { h2: 'Where it stands', items: [
      { h: 'The software is available today', p: 'The Dontalist Dental Practice Management System covers patients, appointments, charting, treatment plans and billing, and runs at app.dontalist.com.', st: 'Available now' },
      { h: 'The rest is planned', p: 'Websites, search visibility, branding, professional networking and growth support are in development. They are not operating services yet, and nothing here promises dates, patients or results.', st: 'Planned' },
    ] },
    how: { h2: 'Principles of the product', items: [
      { h: 'Clinic ownership and access', p: 'An account stands for a single clinic location, with its own team and its own patients. Each person on the team gets the access their role needs.' },
      { h: 'Payment recording', p: 'The clinic records the payments it receives. Patients are never sent to an online checkout.' },
      { h: 'Languages', p: 'The software and this site work in English and French, on desktop and tablet.' },
    ] },
    next: { h2: 'Where to go next', software: 'Open Dontalist', softwareP: 'Use the software on its own. No partnership is needed.', partner: 'Explore partnerships', partnerP: 'To talk about co-branding, a franchise or an affiliate relationship.' },
  },
  { seo: { title: 'À propos de Dontalist | Des outils pour les cabinets dentaires', description: 'Découvrez ce que Dontalist construit : un logiciel de gestion de cabinet dentaire disponible aujourd’hui et un écosystème de services dentaires en développement.' },
    h1: 'À propos de Dontalist', intro: 'Dontalist se construit autour du travail de gestion d’un cabinet dentaire.',
    why: { h2: 'Pourquoi Dontalist', ps: [
      'Le point de départ est un logiciel de gestion de cabinet qui réunit au même endroit le dossier patient, le schéma dentaire et le fonctionnement quotidien du cabinet.',
      'L’ambition à plus long terme est de bâtir des services et des partenariats autour du cabinet, au-delà du logiciel. Ces services sont encore en développement et restent indiqués comme prévus tant qu’ils ne sont pas disponibles.',
    ] },
    now: { h2: 'Où nous en sommes', items: [
      { h: 'Le logiciel est disponible aujourd’hui', p: 'Le système de gestion de cabinet dentaire Dontalist couvre les patients, les rendez-vous, le schéma dentaire, les plans de traitement et la facturation, et fonctionne sur app.dontalist.com.', st: 'Disponible' },
      { h: 'Le reste est prévu', p: 'Sites web, visibilité en ligne, image de marque, réseau professionnel et accompagnement de croissance sont en cours de développement. Ce ne sont pas encore des services en fonctionnement, et rien ici ne promet de dates, de patients ou de résultats.', st: 'Prévu' },
    ] },
    how: { h2: 'Principes du produit', items: [
      { h: 'Un cabinet, ses accès', p: 'Un compte correspond à un seul lieu d’exercice, avec son équipe et ses patients. Chaque membre de l’équipe a l’accès dont son rôle a besoin.' },
      { h: 'Enregistrement des paiements', p: 'Le cabinet enregistre les paiements qu’il reçoit. Les patients ne sont jamais envoyés vers un paiement en ligne.' },
      { h: 'Langues', p: 'Le logiciel et ce site fonctionnent en français et en anglais, sur ordinateur et tablette.' },
    ] },
    next: { h2: 'Et maintenant', software: 'Ouvrir Dontalist', softwareP: 'Utilisez le logiciel seul. Aucun partenariat n’est nécessaire.', partner: 'Explorer les partenariats', partnerP: 'Pour parler de co-branding, de franchise ou d’un partenariat d’affiliation.' },
  },
);

@Component({
  selector: 'ds-about', changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<section class="wrap about"><h1>{{ c().h1 }}</h1><p class="intro">{{ c().intro }}</p>
    <div class="grid"><h2>{{ c().why.h2 }}</h2><div class="prose">@for (t of c().why.ps; track t) { <p>{{ t }}</p> }</div></div>
    <div class="grid"><h2>{{ c().now.h2 }}</h2><ul>@for (it of c().now.items; track it.h) { <li><h3>{{ it.h }}</h3><p>{{ it.p }}</p><p class="st">{{ it.st }}</p></li> }</ul></div>
    <div class="grid"><h2>{{ c().how.h2 }}</h2><ul>@for (it of c().how.items; track it.h) { <li><h3>{{ it.h }}</h3><p>{{ it.p }}</p></li> }</ul></div>
    <div class="grid"><h2>{{ c().next.h2 }}</h2><ul>
      <li><h3><a class="link" [href]="appUrl">{{ c().next.software }}</a></h3><p>{{ c().next.softwareP }}</p></li>
      <li><h3><a class="link" [routerLink]="['/', lang(), 'partnership']">{{ c().next.partner }}</a></h3><p>{{ c().next.partnerP }}</p></li>
    </ul></div>
  </section>`,
  styles: `.about { padding-block: calc(var(--bar) + 88px) 140px; } h1 { font-size: clamp(2.6rem, 6vw, 5.2rem); } .intro { margin-top: 24px; max-width: 52ch; color: var(--mute); font-size: 1.2rem; }
    h2 { font-size: clamp(1.8rem, 3vw, 2.6rem); } .grid { display: grid; grid-template-columns: 1fr 2fr; gap: 48px; margin-top: 88px; padding-top: 32px; border-top: 1px solid var(--rule); }
    ul { list-style: none; margin: 0; padding: 0; } .grid li { padding-bottom: 28px; } .grid li + li { padding-top: 28px; border-top: 1px solid var(--rule); } h3 { font-size: 1.35rem; margin-bottom: 8px; } .grid p { max-width: 58ch; color: var(--mute); } .st { margin-top: 10px; font: 500 14px/1 var(--mono); color: var(--ink) !important; }
    .prose p { max-width: 58ch; color: var(--mute); font-size: 1.1rem; } .prose p + p { margin-top: 16px; } h3 .link { font-size: inherit; } .credits p { color: var(--mute); }
    @media (max-width: 1100px) { .grid { grid-template-columns: 1fr; gap: 24px; } }`,
  imports: [RouterLink],
})
export class About {
  private readonly site = inject(SiteService);
  protected readonly c = this.site.pick(copy);
  protected readonly lang = this.site.lang;
  protected readonly appUrl = `${APP_URL}/login`;
  constructor() { inject(Seo).set(() => this.c().seo, 'about'); }
}
