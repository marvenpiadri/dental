import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { WHATSAPP } from '../core/site';
import { SiteService, pair } from '../core/site-service';
import { Seo } from '../core/seo';

/**
 * Four different business relationships, not four price plans. Every claim is sorted into what exists today, what is agreed individually,
 * or what is planned (core/site.ts AVAILABLE is the source of truth for "planned"). No percentages, fees or guarantees are published here.
 */
type Kind = 'today' | 'agreed' | 'planned' | 'mixed';
type Id = 'independent' | 'cobranding' | 'franchise' | 'affiliates';
interface Proposal {
  id: Id; h: string; summary: string; cta: string;
  who: string; relationship: string; receive: string; today: string; planned: string; keep: string; commitments: string; commercial: string; next: string;
}
interface Pillar { h: string; p: string; k: Kind }
interface Cell { t: string; k?: Kind }

const copy = pair(
  {
    h1: 'Four ways to work with Dontalist. Not four price plans.',
    lead: 'A partnership with Dontalist is a business relationship, and different relationships suit different clinics. Read what each one involves, what exists today and what is still planned, then talk to us. Financial terms are discussed once you understand the offer, never before.',
    legend: { h: 'How to read this page', items: [['today', 'Available today', 'It exists now.'], ['agreed', 'Agreed individually', 'It is set out in your own agreement.'], ['planned', 'Planned', 'It is in development and not available yet.']] },
    status: { today: 'Available today', agreed: 'Agreed individually', planned: 'Planned', mixed: 'Part today, part planned' },
    paths: { h2: 'The four relationships' },
    questions: { who: 'Who it is for', relationship: 'The relationship', receive: 'What you receive', today: 'What Dontalist provides today', planned: 'What is planned', keep: 'What you keep', commitments: 'Commitments involved', commercial: 'How the commercial side works', next: 'Next step' },
    more: 'Read the full proposal',
    proposals: [
      {
        id: 'independent', h: 'Independent clinic',
        summary: 'Use Dontalist’s software and the services you choose, and stay entirely yours. No franchise, no rebranding.',
        who: 'Dentists and clinic owners who want to keep running their own practice under their own name.',
        relationship: 'A software relationship. You use Dontalist’s tools; Dontalist does not become part of your clinic’s brand or business.',
        receive: 'The Dontalist practice software, and the Dontalist services open to you that you decide to adopt.',
        today: 'The Dontalist software and, for subscribed clinics, a public profile page in the Dontalist clinic directory once you publish it.',
        planned: 'Further digital services are in development, such as clinic websites and search optimisation. They are optional and not available yet.',
        keep: 'Your clinic’s name, identity, ownership and independence. You choose which tools and services to adopt.',
        commitments: 'Only the normal terms of using the software. Nothing here asks you to rebrand or to join anything.',
        commercial: 'You subscribe to the software on its own terms. There is no separate partnership agreement on this path.',
        next: 'Tell us about your clinic on WhatsApp and we will answer your questions about the software.',
        cta: 'Talk about independent use',
      },
      {
        id: 'cobranding', h: 'Co-branded clinic',
        summary: 'Keep your own clinic brand and put Dontalist’s name beside it: Dontalist: [your clinic].',
        who: 'Established clinics that want to keep their identity while building a closer relationship with Dontalist.',
        relationship: 'Your clinic operates under its own brand with a Dontalist association or endorsement. The two names sit together in the pattern “Dontalist: [your clinic]”.',
        receive: 'The right to present your clinic with Dontalist’s association, and access to the Dontalist services that apply to your clinic, as agreed with you.',
        today: 'The Dontalist software and a public clinic profile page in the directory. The co-branded name pattern exists; how it is used is agreed individually.',
        planned: 'Marketing collaboration, a wider online presence and connection to other Dontalist partners are in development. None of it is a service yet, and none of it comes with promised patients, revenue or results.',
        keep: 'Your own clinic name, identity and ownership.',
        commitments: 'The terms of the association, meaning how the two names appear and what each side does, are written in an agreement we discuss with you before anything is published.',
        commercial: 'It depends on the scope we agree and is discussed openly once you have seen the proposal. You are not asked to accept a fee before you understand what is offered.',
        next: 'Choose co-branding in the form below. We reply on WhatsApp and talk it through first.',
        cta: 'Talk about co-branding',
      },
      {
        id: 'franchise', h: 'Dontalist franchise',
        summary: 'The most complete relationship: building, developing or running a dental practice in a closer business relationship with Dontalist. It is more than a logo or a software subscription.',
        who: 'Dentists who want to build, develop or operate a practice within Dontalist’s framework instead of starting every business process from scratch.',
        relationship: 'The practice operates primarily under the Dontalist brand, within a framework agreed with Dontalist. This differs from an independent or co-branded clinic, which keeps its own brand.',
        receive: 'What the seven pillars below describe, scoped in your own agreement.',
        today: 'The Dontalist software, a public clinic profile page in the directory, and direct contact with the Dontalist team. Everything else is agreed individually.',
        planned: 'Branding materials, marketing and visibility services, clinic websites, search optimisation, social media support, a wider online presence, communication tools and a partner network are planned or in development. No date is promised, and Dontalist does not yet publish an established franchise operations system.',
        keep: 'This is settled in the agreement before you commit. Unlike an independent clinic, the practice operates within the Dontalist brand framework.',
        commitments: 'The scope, duration, obligations on both sides and brand rules are set in a written agreement. None of them is fixed on this page, and you decide only after seeing the proposal.',
        commercial: 'The financial structure depends on the scope of the partnership. It is explained openly during the proposal process, before you are asked to agree to anything.',
        next: 'Choose franchise in the form below. We start with a conversation about your situation, not with a contract.',
        cta: 'Talk about a franchise',
      },
      {
        id: 'affiliates', h: 'Affiliate and commercial partnership',
        summary: 'For people and businesses who want to work with Dontalist commercially. This is not a clinic franchise.',
        who: 'Individuals, businesses, distributors and suppliers interested in commercial collaboration with Dontalist.',
        relationship: 'A commercial partnership around referrals, distribution, dental products or other ecosystem opportunities. You are a business partner of Dontalist, not a clinic operating under its name.',
        receive: 'To be defined. These are opportunities for discussion; Dontalist does not currently run an established affiliate programme with published terms.',
        today: 'Conversations only. Nothing here is a live programme yet.',
        planned: 'Referral, distribution, dental product and wider ecosystem collaborations are possibilities that may be defined with the right partners.',
        keep: 'Your own business and brand.',
        commitments: 'None until a written agreement exists. We only agree what both sides understand.',
        commercial: 'Agreed case by case. There is no standard commission or price list.',
        next: 'Choose affiliate or commercial partnership in the form below and tell us what you do.',
        cta: 'Talk about a partnership',
      },
    ] as Proposal[],
    pillars: {
      h3: 'What a franchise is built from',
      lead: 'Seven pillars. Each one says what is real today, what is agreed individually and what is still planned.',
      items: [
        { h: 'Brand and identity', k: 'agreed', p: 'Operate within the Dontalist brand framework, with agreed brand assets, identity guidelines and positioning. There is no published brand kit yet; what you receive is agreed with you.' },
        { h: 'Technology', k: 'today', p: 'Access to the Dontalist platform and tools that support clinic operations, digital workflows and the patient-facing clinic profile. The practice software and the public profile page exist today.' },
        { h: 'Marketing and visibility', k: 'mixed', p: 'Today: a profile page in the Dontalist clinic directory. Planned: clinic websites, search optimisation and social media support. No patients, revenue, rankings or marketing results are promised.' },
        { h: 'Business development', k: 'agreed', p: 'The idea is to build a practice inside a broader framework instead of from scratch, with guidance, shared resources and development opportunities where they apply. An established franchise operations system does not exist yet, so what is offered is agreed individually.' },
        { h: 'Network and ecosystem', k: 'planned', p: 'Being connected to other Dontalist partners, services, professionals and future commercial opportunities. The network is under development and is not active today.' },
        { h: 'Support and guidance', k: 'agreed', p: 'Today you deal directly with the Dontalist team. Anything beyond that, such as onboarding or training, is agreed individually and written down. This page does not promise staff, training programmes or logistics.' },
        { h: 'Commercial arrangement', k: 'agreed', p: 'It depends on the scope of the partnership and is discussed transparently during the proposal. No percentages are published here, and no fee is expected before you understand the offer.' },
      ] as Pillar[],
    },
    compare: {
      h2: 'How the relationships differ',
      lead: 'Compared on what each one involves, not on price. A label tells you whether something exists today, is agreed individually or is only planned.',
      caption: 'Comparison of the four relationships',
      cols: ['Independent clinic', 'Co-branded clinic', 'Dontalist franchise', 'Affiliate and commercial'],
      rows: [
        { h: 'Clinic identity', c: [{ t: 'Your own name and identity' }, { t: 'Your own name, with Dontalist’s association' }, { t: 'Operates primarily under the Dontalist brand' }, { t: 'Not a clinic arrangement' }] },
        { h: 'Independence', c: [{ t: 'Complete' }, { t: 'You keep your brand and identity' }, { t: 'Within the brand framework set in your agreement', k: 'agreed' }, { t: 'You run your own business' }] },
        { h: 'Dontalist brand association', c: [{ t: 'None' }, { t: 'Yes, by agreement', k: 'agreed' }, { t: 'Yes, it is the core of the relationship', k: 'agreed' }, { t: 'Only as agreed', k: 'agreed' }] },
        { h: 'Digital tools', c: [{ t: 'Dontalist software', k: 'today' }, { t: 'Dontalist software', k: 'today' }, { t: 'Dontalist software; further tools', k: 'mixed' }, { t: 'Not part of this path' }] },
        { h: 'Marketing collaboration', c: [{ t: 'Directory profile page for subscribed clinics', k: 'today' }, { t: 'Directory profile page; wider collaboration', k: 'mixed' }, { t: 'Directory profile page; wider support', k: 'mixed' }, { t: 'Case by case', k: 'agreed' }] },
        { h: 'Network opportunities', c: [{ t: 'In development', k: 'planned' }, { t: 'In development', k: 'planned' }, { t: 'In development', k: 'planned' }, { t: 'Depends on the arrangement', k: 'agreed' }] },
        { h: 'Business framework', c: [{ t: 'Your own' }, { t: 'Your own' }, { t: 'A shared framework defined in your agreement', k: 'agreed' }, { t: 'Not applicable' }] },
        { h: 'Support scope', c: [{ t: 'Direct contact with the Dontalist team', k: 'today' }, { t: 'Direct contact; more as agreed', k: 'agreed' }, { t: 'Direct contact; more as agreed', k: 'agreed' }, { t: 'As agreed', k: 'agreed' }] },
        { h: 'Commercial agreement', c: [{ t: 'Software subscription terms' }, { t: 'Discussed after the proposal', k: 'agreed' }, { t: 'Depends on scope; discussed after the proposal', k: 'agreed' }, { t: 'Case by case', k: 'agreed' }] },
      ] as { h: string; c: Cell[] }[],
    },
    form: {
      h2: 'Tell us which one interests you.', lead: 'Your message opens in WhatsApp and we reply there. Nothing is signed or committed through this form, and terms are discussed once we have spoken.',
      name: 'Your name', clinic: 'Clinic or business name', city: 'City', contact: 'Email or phone', interest: 'The relationship you are interested in',
      options: [['', 'Choose one'], ['independent', 'Independent clinic / software'], ['cobranding', 'Co-branding'], ['franchise', 'Dontalist franchise'], ['affiliates', 'Affiliate / commercial partnership'], ['unsure', 'I’m not sure yet']],
      message: 'Anything we should know (optional)', send: 'Continue on WhatsApp',
      sent: 'WhatsApp is opening with your message ready. Press send there and we will reply to you directly.',
      intro: 'Hello Dontalist, I would like to talk about a partnership.', fields: ['Name', 'Clinic or business', 'City', 'Contact', 'Relationship of interest', 'Message'],
    },
  },
  {
    h1: 'Quatre façons de travailler avec Dontalist. Pas quatre formules tarifaires.',
    lead: 'Un partenariat avec Dontalist est une relation d’affaires, et chaque cabinet n’a pas besoin de la même. Lisez ce que chacune implique, ce qui existe aujourd’hui et ce qui est encore prévu, puis parlez-nous. Les conditions financières se discutent une fois que vous avez compris l’offre, jamais avant.',
    legend: { h: 'Comment lire cette page', items: [['today', 'Disponible aujourd’hui', 'Cela existe déjà.'], ['agreed', 'Défini au cas par cas', 'Cela figure dans votre propre accord.'], ['planned', 'Prévu', 'Cela est en développement et pas encore disponible.']] },
    status: { today: 'Disponible aujourd’hui', agreed: 'Défini au cas par cas', planned: 'Prévu', mixed: 'En partie disponible, en partie prévu' },
    paths: { h2: 'Les quatre relations' },
    questions: { who: 'Pour qui', relationship: 'La relation', receive: 'Ce que vous recevez', today: 'Ce que Dontalist fournit aujourd’hui', planned: 'Ce qui est prévu', keep: 'Ce que vous gardez', commitments: 'Les engagements possibles', commercial: 'Comment fonctionne l’aspect commercial', next: 'Prochaine étape' },
    more: 'Lire la proposition complète',
    proposals: [
      {
        id: 'independent', h: 'Cabinet indépendant',
        summary: 'Utilisez le logiciel Dontalist et les services de votre choix, tout en restant entièrement maître chez vous. Ni franchise, ni changement de marque.',
        who: 'Les dentistes et propriétaires de cabinet qui veulent continuer à exercer sous leur propre nom.',
        relationship: 'Une relation de logiciel. Vous utilisez les outils de Dontalist ; Dontalist ne devient pas partie de la marque ni de l’activité de votre cabinet.',
        receive: 'Le logiciel de gestion Dontalist, et les services Dontalist accessibles que vous choisissez d’adopter.',
        today: 'Le logiciel Dontalist et, pour les cabinets abonnés, une page de profil public dans l’annuaire des cabinets Dontalist une fois que vous la publiez.',
        planned: 'D’autres services numériques sont en développement, comme des sites de cabinet et l’optimisation pour les moteurs de recherche. Ils sont facultatifs et pas encore disponibles.',
        keep: 'Le nom, l’identité, la propriété et l’indépendance de votre cabinet. Vous choisissez les outils et services à adopter.',
        commitments: 'Uniquement les conditions habituelles d’utilisation du logiciel. Rien ici ne vous demande de changer de marque ni de rejoindre quoi que ce soit.',
        commercial: 'Vous vous abonnez au logiciel selon ses propres conditions. Cette voie ne comporte pas d’accord de partenariat distinct.',
        next: 'Parlez-nous de votre cabinet sur WhatsApp et nous répondrons à vos questions sur le logiciel.',
        cta: 'Parler d’un usage indépendant',
      },
      {
        id: 'cobranding', h: 'Cabinet co-brandé',
        summary: 'Gardez la marque de votre cabinet et placez le nom Dontalist à côté : Dontalist : [votre cabinet].',
        who: 'Les cabinets établis qui veulent garder leur identité tout en construisant une relation plus étroite avec Dontalist.',
        relationship: 'Votre cabinet exerce sous sa propre marque, avec une association ou un soutien de Dontalist. Les deux noms s’affichent ensemble sur le modèle « Dontalist : [votre cabinet] ».',
        receive: 'Le droit de présenter votre cabinet avec l’association Dontalist, et l’accès aux services Dontalist qui s’appliquent à votre cabinet, selon ce qui est convenu avec vous.',
        today: 'Le logiciel Dontalist et une page de profil public dans l’annuaire. Le modèle de nom co-brandé existe ; son usage est défini au cas par cas.',
        planned: 'La collaboration marketing, une présence en ligne élargie et la mise en relation avec d’autres partenaires Dontalist sont en développement. Rien de cela n’est encore un service, et rien ne s’accompagne de promesse de patients, de chiffre d’affaires ou de résultats.',
        keep: 'Le nom, l’identité et la propriété de votre cabinet.',
        commitments: 'Les conditions de l’association, c’est-à-dire la façon dont les deux noms apparaissent et ce que fait chaque partie, sont consignées dans un accord que nous discutons avec vous avant toute publication.',
        commercial: 'Cela dépend du périmètre convenu et se discute ouvertement une fois que vous avez vu la proposition. On ne vous demande pas d’accepter des frais avant d’avoir compris ce qui est proposé.',
        next: 'Choisissez le co-branding dans le formulaire ci-dessous. Nous répondons sur WhatsApp et commençons par en discuter.',
        cta: 'Parler de co-branding',
      },
      {
        id: 'franchise', h: 'Franchise Dontalist',
        summary: 'La relation la plus complète : construire, développer ou exploiter un cabinet dentaire dans une relation d’affaires plus étroite avec Dontalist. C’est plus qu’un logo ou qu’un abonnement logiciel.',
        who: 'Les dentistes qui veulent construire, développer ou exploiter un cabinet dans le cadre de Dontalist plutôt que de repartir de zéro pour chaque processus.',
        relationship: 'Le cabinet exerce principalement sous la marque Dontalist, dans un cadre convenu avec Dontalist. C’est différent d’un cabinet indépendant ou co-brandé, qui garde sa propre marque.',
        receive: 'Ce que décrivent les sept piliers ci-dessous, précisé dans votre propre accord.',
        today: 'Le logiciel Dontalist, une page de profil public dans l’annuaire et un contact direct avec l’équipe Dontalist. Tout le reste est défini au cas par cas.',
        planned: 'Des supports de marque, des services de marketing et de visibilité, des sites de cabinet, l’optimisation pour les moteurs de recherche, un appui sur les réseaux sociaux, une présence en ligne élargie, des outils de communication et un réseau de partenaires sont prévus ou en développement. Aucune date n’est promise, et Dontalist ne publie pas encore de système d’exploitation de franchise établi.',
        keep: 'Cela est réglé dans l’accord avant tout engagement. Contrairement à un cabinet indépendant, le cabinet exerce dans le cadre de la marque Dontalist.',
        commitments: 'Le périmètre, la durée, les obligations de chaque partie et les règles de marque sont fixés dans un accord écrit. Rien de cela n’est arrêté sur cette page, et vous ne décidez qu’après avoir vu la proposition.',
        commercial: 'La structure financière dépend du périmètre du partenariat. Elle est expliquée ouvertement pendant la proposition, avant qu’on vous demande d’accepter quoi que ce soit.',
        next: 'Choisissez la franchise dans le formulaire ci-dessous. Nous commençons par une conversation sur votre situation, pas par un contrat.',
        cta: 'Parler d’une franchise',
      },
      {
        id: 'affiliates', h: 'Affiliation et partenariat commercial',
        summary: 'Pour les personnes et entreprises qui veulent collaborer commercialement avec Dontalist. Ce n’est pas une franchise de cabinet.',
        who: 'Les particuliers, entreprises, distributeurs et fournisseurs intéressés par une collaboration commerciale avec Dontalist.',
        relationship: 'Un partenariat commercial autour de la recommandation, de la distribution, des produits dentaires ou d’autres opportunités de l’écosystème. Vous êtes un partenaire commercial de Dontalist, pas un cabinet exerçant sous son nom.',
        receive: 'À définir. Ce sont des opportunités de discussion ; Dontalist ne gère pas aujourd’hui de programme d’affiliation établi avec des conditions publiées.',
        today: 'Des conversations uniquement. Rien ici n’est encore un programme en place.',
        planned: 'Des collaborations de recommandation, de distribution, de produits dentaires et plus largement de l’écosystème sont des possibilités qui pourront être définies avec les bons partenaires.',
        keep: 'Votre propre activité et votre propre marque.',
        commitments: 'Aucun tant qu’il n’existe pas d’accord écrit. Nous ne convenons que de ce que les deux parties comprennent.',
        commercial: 'Défini au cas par cas. Il n’existe ni commission standard ni grille de prix.',
        next: 'Choisissez affiliation ou partenariat commercial dans le formulaire ci-dessous et dites-nous ce que vous faites.',
        cta: 'Parler d’un partenariat',
      },
    ] as Proposal[],
    pillars: {
      h3: 'De quoi se compose une franchise',
      lead: 'Sept piliers. Chacun indique ce qui existe aujourd’hui, ce qui est défini au cas par cas et ce qui est encore prévu.',
      items: [
        { h: 'Marque et identité', k: 'agreed', p: 'Exercer dans le cadre de la marque Dontalist, avec des éléments de marque, des règles d’identité et un positionnement convenus. Il n’existe pas encore de charte de marque publiée ; ce que vous recevez est convenu avec vous.' },
        { h: 'Technologie', k: 'today', p: 'L’accès à la plateforme et aux outils Dontalist qui soutiennent l’activité du cabinet, les flux numériques et le profil de cabinet visible par les patients. Le logiciel de gestion et la page de profil public existent aujourd’hui.' },
        { h: 'Marketing et visibilité', k: 'mixed', p: 'Aujourd’hui : une page de profil dans l’annuaire des cabinets Dontalist. Prévu : sites de cabinet, optimisation pour les moteurs de recherche et appui sur les réseaux sociaux. Aucun patient, chiffre d’affaires, classement ni résultat marketing n’est promis.' },
        { h: 'Développement de l’activité', k: 'agreed', p: 'L’idée est de construire un cabinet dans un cadre plus large plutôt que de zéro, avec des conseils, des ressources partagées et des opportunités de développement lorsqu’elles s’appliquent. Un système d’exploitation de franchise établi n’existe pas encore ; ce qui est proposé est donc défini au cas par cas.' },
        { h: 'Réseau et écosystème', k: 'planned', p: 'Être relié aux autres partenaires, services et professionnels Dontalist, et à de futures opportunités commerciales. Le réseau est en cours de développement et n’est pas actif aujourd’hui.' },
        { h: 'Accompagnement', k: 'agreed', p: 'Aujourd’hui, vous êtes en contact direct avec l’équipe Dontalist. Tout ce qui va au-delà, comme l’intégration ou la formation, est défini au cas par cas et consigné par écrit. Cette page ne promet ni personnel, ni programme de formation, ni logistique.' },
        { h: 'Arrangement commercial', k: 'agreed', p: 'Il dépend du périmètre du partenariat et se discute en toute transparence pendant la proposition. Aucun pourcentage n’est publié ici, et aucun frais n’est attendu avant que vous ayez compris l’offre.' },
      ] as Pillar[],
    },
    compare: {
      h2: 'En quoi ces relations diffèrent',
      lead: 'Comparées sur ce que chacune implique, pas sur le prix. Une étiquette indique si une chose existe aujourd’hui, est définie au cas par cas ou n’est que prévue.',
      caption: 'Comparaison des quatre relations',
      cols: ['Cabinet indépendant', 'Cabinet co-brandé', 'Franchise Dontalist', 'Affiliation et partenariat commercial'],
      rows: [
        { h: 'Identité du cabinet', c: [{ t: 'Votre propre nom et identité' }, { t: 'Votre propre nom, avec l’association Dontalist' }, { t: 'Exerce principalement sous la marque Dontalist' }, { t: 'Pas un arrangement de cabinet' }] },
        { h: 'Indépendance', c: [{ t: 'Complète' }, { t: 'Vous gardez votre marque et votre identité' }, { t: 'Dans le cadre de marque fixé par votre accord', k: 'agreed' }, { t: 'Vous gérez votre propre activité' }] },
        { h: 'Association à la marque Dontalist', c: [{ t: 'Aucune' }, { t: 'Oui, par accord', k: 'agreed' }, { t: 'Oui, c’est le cœur de la relation', k: 'agreed' }, { t: 'Seulement si convenu', k: 'agreed' }] },
        { h: 'Outils numériques', c: [{ t: 'Logiciel Dontalist', k: 'today' }, { t: 'Logiciel Dontalist', k: 'today' }, { t: 'Logiciel Dontalist ; autres outils', k: 'mixed' }, { t: 'Ne fait pas partie de cette voie' }] },
        { h: 'Collaboration marketing', c: [{ t: 'Page de profil dans l’annuaire pour les cabinets abonnés', k: 'today' }, { t: 'Page de profil dans l’annuaire ; collaboration élargie', k: 'mixed' }, { t: 'Page de profil dans l’annuaire ; appui élargi', k: 'mixed' }, { t: 'Au cas par cas', k: 'agreed' }] },
        { h: 'Opportunités de réseau', c: [{ t: 'En développement', k: 'planned' }, { t: 'En développement', k: 'planned' }, { t: 'En développement', k: 'planned' }, { t: 'Selon l’arrangement', k: 'agreed' }] },
        { h: 'Cadre d’activité', c: [{ t: 'Le vôtre' }, { t: 'Le vôtre' }, { t: 'Un cadre partagé défini dans votre accord', k: 'agreed' }, { t: 'Sans objet' }] },
        { h: 'Étendue de l’accompagnement', c: [{ t: 'Contact direct avec l’équipe Dontalist', k: 'today' }, { t: 'Contact direct ; davantage si convenu', k: 'agreed' }, { t: 'Contact direct ; davantage si convenu', k: 'agreed' }, { t: 'Selon l’accord', k: 'agreed' }] },
        { h: 'Accord commercial', c: [{ t: 'Conditions d’abonnement au logiciel' }, { t: 'Discuté après la proposition', k: 'agreed' }, { t: 'Selon le périmètre ; discuté après la proposition', k: 'agreed' }, { t: 'Au cas par cas', k: 'agreed' }] },
      ] as { h: string; c: Cell[] }[],
    },
    form: {
      h2: 'Dites-nous laquelle vous intéresse.', lead: 'Votre message s’ouvre dans WhatsApp et nous y répondons. Rien n’est signé ni engagé par ce formulaire, et les conditions se discutent une fois que nous avons échangé.',
      name: 'Votre nom', clinic: 'Nom du cabinet ou de l’entreprise', city: 'Ville', contact: 'E-mail ou téléphone', interest: 'La relation qui vous intéresse',
      options: [['', 'Choisir'], ['independent', 'Cabinet indépendant / logiciel'], ['cobranding', 'Co-branding'], ['franchise', 'Franchise Dontalist'], ['affiliates', 'Affiliation / partenariat commercial'], ['unsure', 'Je ne sais pas encore']],
      message: 'Ce que nous devrions savoir (facultatif)', send: 'Continuer sur WhatsApp',
      sent: 'WhatsApp s’ouvre avec votre message prêt. Appuyez sur envoyer et nous vous répondrons directement.',
      intro: 'Bonjour Dontalist, je souhaite parler d’un partenariat.', fields: ['Nom', 'Cabinet ou entreprise', 'Ville', 'Contact', 'Relation envisagée', 'Message'],
    },
  },
);

const seo = pair(
  { title: 'Partnership and Franchise | Dontalist', description: 'Four ways to work with Dontalist: independent clinic, co-branded clinic, franchise, or affiliate and commercial partnership. What exists today and what is planned.' },
  { title: 'Partenariat et franchise | Dontalist', description: 'Quatre façons de travailler avec Dontalist : cabinet indépendant, cabinet co-brandé, franchise, ou partenariat d’affiliation et commercial. Ce qui existe et ce qui est prévu.' },
);

@Component({
  selector: 'ds-partnership',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="top wrap">
      <h1>{{ c().h1 }}</h1><p class="lead">{{ c().lead }}</p>
      <dl class="legend" [attr.aria-label]="c().legend.h">@for (l of c().legend.items; track l[0]) { <div><dt><span class="st" [class]="'st st--' + l[0]">{{ l[1] }}</span></dt><dd>{{ l[2] }}</dd></div> }</dl>
      <nav class="jump" [attr.aria-label]="c().paths.h2"><ul>@for (p of c().proposals; track p.id) { <li><a [href]="'#' + p.id">{{ p.h }}</a></li> }</ul></nav>
    </section>

    @for (p of c().proposals; track p.id) {
      <section class="prop" [class.dark-zone]="p.id === 'franchise'" [id]="p.id" [attr.aria-labelledby]="p.id + '-h'">
        <div class="wrap">
          <div class="head"><h2 [id]="p.id + '-h'">{{ p.h }}</h2><p class="sum">{{ p.summary }}</p>
            <button class="btn" [class.btn--solid]="p.id !== 'franchise'" type="button" (click)="choose(p.id)">{{ p.cta }}</button></div>
          <div class="body">
            @if (p.id === 'franchise') {
              <div class="pillars"><h3>{{ c().pillars.h3 }}</h3><p class="lead">{{ c().pillars.lead }}</p>
                <ul>@for (x of c().pillars.items; track x.h) { <li><h4>{{ x.h }}</h4><span [class]="'st st--' + x.k">{{ c().status[x.k] }}</span><p>{{ x.p }}</p></li> }</ul></div>
            }
            <details>
              <summary>{{ c().more }}<span class="sr"> — {{ p.h }}</span></summary>
              <dl class="qa">
                <div><dt>{{ c().questions.who }}</dt><dd>{{ p.who }}</dd></div>
                <div><dt>{{ c().questions.relationship }}</dt><dd>{{ p.relationship }}</dd></div>
                <div><dt>{{ c().questions.receive }}</dt><dd>{{ p.receive }}</dd></div>
                <div><dt>{{ c().questions.today }}</dt><dd>{{ p.today }}</dd></div>
                <div><dt>{{ c().questions.planned }}</dt><dd>{{ p.planned }}</dd></div>
                <div><dt>{{ c().questions.keep }}</dt><dd>{{ p.keep }}</dd></div>
                <div><dt>{{ c().questions.commitments }}</dt><dd>{{ p.commitments }}</dd></div>
                <div><dt>{{ c().questions.commercial }}</dt><dd>{{ p.commercial }}</dd></div>
                <div><dt>{{ c().questions.next }}</dt><dd>{{ p.next }}</dd></div>
              </dl>
            </details>
          </div>
        </div>
      </section>
    }

    <section class="wrap compare" aria-labelledby="cmp-h">
      <h2 id="cmp-h">{{ c().compare.h2 }}</h2><p class="lead">{{ c().compare.lead }}</p>
      <div class="scroller" tabindex="0" role="region" [attr.aria-labelledby]="'cmp-h'">
        <table><caption class="sr">{{ c().compare.caption }}</caption>
          <thead><tr><td></td>@for (h of c().compare.cols; track h) { <th scope="col">{{ h }}</th> }</tr></thead>
          <tbody>@for (r of c().compare.rows; track r.h) { <tr><th scope="row">{{ r.h }}</th>@for (x of r.c; track $index) { <td>@if (x.k) { <span [class]="'st st--' + x.k">{{ c().status[x.k] }}</span> }{{ x.t }}</td> }</tr> }</tbody>
        </table>
      </div>
    </section>

    <section class="wrap inquiry" id="inquiry" aria-labelledby="inq-h">
      <div class="head"><h2 id="inq-h">{{ c().form.h2 }}</h2><p class="lead">{{ c().form.lead }}</p></div>
      <form (submit)="send($event)" novalidate>
        <label><span>{{ c().form.name }}</span><input name="name" required autocomplete="name"></label>
        <label><span>{{ c().form.clinic }}</span><input name="clinic" autocomplete="organization"></label>
        <label><span>{{ c().form.city }}</span><input name="city" autocomplete="address-level2"></label>
        <label><span>{{ c().form.contact }}</span><input name="contact" required autocomplete="email"></label>
        <label class="wide"><span>{{ c().form.interest }}</span>
          <select id="interest" name="interest">@for (o of c().form.options; track o[0]) { <option [value]="o[0]" [selected]="o[0] === interest()">{{ o[1] }}</option> }</select></label>
        <label class="wide"><span>{{ c().form.message }}</span><textarea name="message" rows="4" maxlength="2000"></textarea></label>
        <input class="trap" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">
        <div class="wide act"><button class="btn btn--solid" type="submit">{{ c().form.send }}</button>
          <p class="status" role="status">@if (sent()) { {{ c().form.sent }} }</p></div>
      </form>
    </section>`,
  styles: `
    :host { display: block; }
    .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
    .top { padding-block: calc(var(--bar) + 88px) 56px; } .top h1 { font-size: clamp(2.4rem, 5.4vw, 4.6rem); max-width: 18ch; } .lead { margin-top: 24px; max-width: 62ch; color: var(--mute); font-size: 1.15rem; }
    h2 { font-size: clamp(1.8rem, 3.2vw, 2.8rem); }
    ul, ol, dl { list-style: none; margin: 0; padding: 0; } dd { margin: 0; }
    .st { display: inline-block; margin: 0 8px 4px 0; padding: 2px 8px; border: 1px solid var(--rule); border-radius: 999px; font: 500 12px/1.4 var(--mono); white-space: nowrap; }
    .st--today { border-color: var(--ink); } .st--planned, .st--mixed { border-style: dashed; }
    .legend { margin-top: 32px; display: flex; flex-wrap: wrap; gap: 12px 32px; } .legend div { display: flex; align-items: baseline; gap: 4px; flex-wrap: wrap; } .legend dd { color: var(--mute); font-size: 15px; }
    .jump { margin-top: 32px; } .jump ul { display: flex; flex-wrap: wrap; gap: 8px 24px; } .jump a { color: var(--ink); text-underline-offset: 4px; }
    .prop { padding-block: 72px; border-top: 1px solid var(--rule); scroll-margin-top: calc(var(--bar) + 8px); }
    .prop .wrap { display: grid; grid-template-columns: minmax(220px, 1fr) 2fr; gap: 48px; align-items: start; }
    .head { display: grid; gap: 20px; justify-items: start; } .sum { max-width: 40ch; color: var(--mute); font-size: 1.1rem; } .prop .btn { margin-top: 4px; }
    .body { display: grid; gap: 32px; }
    .pillars h3 { font-size: clamp(1.4rem, 2.2vw, 1.9rem); } .pillars .lead { margin-top: 10px; font-size: 1rem; }
    .pillars ul { margin-top: 24px; display: grid; grid-template-columns: repeat(2, 1fr); border-top: 1px solid var(--rule); }
    .pillars li { padding: 20px 20px 22px 0; border-bottom: 1px solid var(--rule); } .pillars li:nth-child(even) { padding-left: 20px; border-left: 1px solid var(--rule); }
    .pillars h4 { font-size: 1.1rem; margin-bottom: 8px; } .pillars p { color: var(--mute); font-size: 15px; }
    details { border-top: 1px solid var(--rule); } summary { cursor: pointer; padding-block: 16px; font-size: 1.05rem; list-style: none; display: flex; align-items: center; gap: 10px; }
    summary::-webkit-details-marker { display: none; } summary::before { content: '+'; display: inline-grid; place-items: center; width: 22px; height: 22px; border: 1px solid var(--rule); border-radius: 50%; font: 400 15px/1 var(--mono); }
    details[open] summary::before { content: '–'; } summary:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; }
    .qa { display: grid; } .qa div { display: grid; grid-template-columns: minmax(150px, 1fr) 3fr; gap: 24px; padding-block: 16px; border-top: 1px solid var(--rule); } .qa dt { color: var(--mute); } .qa dd { max-width: 62ch; }
    .compare { padding-block: 96px 72px; border-top: 1px solid var(--rule); } .scroller { margin-top: 40px; overflow-x: auto; } .scroller:focus-visible { outline: 2px solid var(--focus); outline-offset: 4px; }
    table { width: 100%; min-width: 900px; border-collapse: collapse; text-align: left; } th, td { vertical-align: top; padding: 16px 20px 16px 0; border-top: 1px solid var(--rule); font-weight: 400; font-size: 15px; }
    thead th { font-size: 1rem; font-weight: 500; border-top: 0; } tbody th { font-weight: 500; width: 17%; } td { width: 20.75%; }
    .inquiry { padding-block: 24px 140px; display: grid; grid-template-columns: 1fr 1.3fr; gap: 64px; scroll-margin-top: var(--bar); }
    form { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; } .wide { grid-column: 1 / -1; }
    label { display: grid; gap: 6px; font-size: 15px; } label span { color: var(--mute); }
    input, select, textarea { font: inherit; color: var(--ink); background: transparent; border: 0; border-bottom: 1px solid var(--rule); border-radius: 0; padding: 10px 0; width: 100%; } textarea { resize: vertical; }
    select { background: var(--bg); } input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid var(--focus); outline-offset: 2px; border-bottom-color: transparent; }
    .trap { position: absolute; left: -9999px; width: 1px; height: 1px; } .act { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; } .status { color: var(--mute); max-width: 44ch; }
    @media (max-width: 1100px) { .prop .wrap, .inquiry { grid-template-columns: 1fr; gap: 24px; } .inquiry { gap: 32px; } .pillars ul { grid-template-columns: 1fr; } .pillars li:nth-child(even) { padding-left: 0; border-left: 0; } .qa div { grid-template-columns: 1fr; gap: 4px; } }`,
})
export class Partnership {
  private readonly site = inject(SiteService);
  protected readonly c = this.site.pick(copy);
  constructor() { inject(Seo).set(this.site.pick(seo), 'partnership'); }
  protected readonly sent = signal(false);
  protected readonly interest = signal('');

  /** A proposal's button pre-selects it in the form below, so the message names the relationship. */
  protected choose(id: string): void {
    this.interest.set(id);
    const form = document.getElementById('inquiry');
    form?.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    (document.getElementById('interest') as HTMLSelectElement | null)?.focus({ preventScroll: true });
  }

  /** No server: the form builds the message and hands it to WhatsApp, which the visitor sends themselves. */
  protected send(e: Event): void {
    e.preventDefault();
    const f = e.target as HTMLFormElement;
    if (!f.reportValidity()) return;
    const d = Object.fromEntries(new FormData(f)) as Record<string, string>;
    if (d['website']) return; // the hidden field only a bot fills in
    const f_ = this.c().form, opt = d['interest'] ? (f_.options.find((o) => o[0] === d['interest'])?.[1] ?? '') : '';
    const lines = [f_.intro, ...[d['name'], d['clinic'], d['city'], d['contact'], opt, d['message']].map((v, i) => (v?.trim() ? `${f_.fields[i]}: ${v.trim()}` : ''))].filter(Boolean);
    const url = `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lines.join('\n'))}`;
    if (!window.open(url, '_blank', 'noopener')) location.href = url; // a blocked pop-up falls back to the same tab
    this.sent.set(true);
  }
}
