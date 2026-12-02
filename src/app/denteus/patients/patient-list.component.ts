import { AuthService } from '../../core/auth/auth.service';
import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { apiMessage } from '../../core/api/api.interceptor';
import { RouterLink } from '@angular/router';
import { isSameDay } from '../../calendar/utils/date.utils';
import { I18n } from '../../core/i18n/i18n.service';
import { Appointment, Patient } from '../models/dental.models';
import { DentalStore } from '../services/dental-store.service';
import { isActive, relativeDay } from '../utils/appointment-labels';
import { ageOn, hasAlert, initials } from './patient-rules';

type Filter = 'all' | 'alert' | 'archived';

interface Row {
  patient: Patient;
  next: Appointment | null;
  last: Appointment | null;
  live: 'arrived' | 'in-progress' | null;
}


@Component({
  selector: 'den-patient-list',
  imports: [RouterLink],
  templateUrl: './patient-list.component.html',
  styleUrl: './patient-list.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ds-page' },
})
export class PatientListComponent {
  protected readonly store = inject(DentalStore);
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly initials = initials;

  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  protected readonly hasAlert = hasAlert;
  /** The database searches, filters, sorts (by name) and pages. */
  protected readonly filters: readonly Filter[] = ['all', 'alert', 'archived'];
  private readonly found = signal<Patient[]>([]);
  protected readonly cursor = signal<string | null>(null);
  protected readonly failed = signal('');
  private ticket = 0;

  private readonly fetchFirst = effect((onCleanup) => {
    const q = this.query(), f = this.filter();
    const timer = setTimeout(() => untracked(() => void this.fetch(q, f, null)), 250); // wait for a pause in typing
    onCleanup(() => clearTimeout(timer));
  });

  private async fetch(q: string, f: Filter, cursor: string | null): Promise<void> {
    const mine = ++this.ticket; // an older, slower answer must not replace a newer one
    try {
      const page = await this.store.loadPatients({ q, archived: f === 'archived', alert: f === 'alert', cursor });
      if (mine !== this.ticket) return;
      this.found.update((list) => (cursor ? [...list, ...page.items] : page.items));
      this.cursor.set(page.nextCursor); this.failed.set('');
    } catch (e) { if (mine === this.ticket) this.failed.set(apiMessage(e)); }
  }

  // Only read after the store has loaded, which only happens in the browser.
  private readonly now = new Date();

  /** One pass over the appointments gives every patient's next visit, last visit and live status. */
  protected readonly rows = computed<Row[]>(() => {
    const meta = new Map<string, Omit<Row, 'patient'>>();
    const get = (id: string) => meta.get(id) ?? meta.set(id, { next: null, last: null, live: null }).get(id)!;
    const now = this.now;
    for (const a of this.store.appointments()) {
      const m = get(a.patientId);
      if (a.status === 'completed' && a.start <= now && (!m.last || a.start > m.last.start)) m.last = a;
      if (isActive(a) && a.status !== 'completed' && a.end >= now && (!m.next || a.start < m.next.start)) m.next = a;
      if ((a.status === 'arrived' || a.status === 'in-progress') && isSameDay(a.start, now)) m.live = a.status;
    }
    return this.found().map((patient) => ({ patient, ...(meta.get(patient.id) ?? { next: null, last: null, live: null }) }));
  });

  protected setQuery(value: string): void {
    this.query.set(value);
  }

  protected setFilter(filter: Filter): void {
    this.filter.set(filter);
  }

  protected showMore(): void {
    if (this.cursor()) void this.fetch(this.query(), this.filter(), this.cursor());
  }

  protected age(patient: Patient): string {
    const years = ageOn(patient.birthDate, this.now);
    return years === null ? '' : this.i18n.tn('profile.age', years);
  }

  protected visit(a: Appointment | null): string {
    return a ? `${relativeDay(this.i18n, a.start, this.now)} · ${this.i18n.time(a.start)}` : this.t('common.notProvided');
  }
}
