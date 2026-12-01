import { Documents } from '../documents/documents.service';
import { AuthService } from '../../core/auth/auth.service';
import { inCurrency, planInCurrency } from '../regional/regional-rules';
import { refundedTotal } from '../patients/invoice-rules';
import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { isSameDay } from '../../calendar/utils/date.utils';
import { I18n } from '../../core/i18n/i18n.service';
import { Appointment } from '../models/dental.models';
import { ClinicDatabase } from '../services/clinic-database.service';
import { backupStale } from '../services/backup';
import { DentalStore } from '../services/dental-store.service';
import { STATUS_KEY, STATUS_TONE, isActive, localIsoDay, typeKey, waitingMinutes } from '../utils/appointment-labels';
import { initials } from '../patients/patient-rules';
import { recallDue } from '../patients/recall-rules';
import { messageLink } from '../patients/reminder-rules';
import { balance } from '../patients/treatment-rules';

/** The front desk's morning view: what is booked, who is waiting, who is next. */
@Component({
  selector: 'den-today',
  imports: [RouterLink],
  templateUrl: './today.component.html',
  styleUrl: './today.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'ds-page' },
})
export class TodayComponent {
  protected readonly docs = inject(Documents);
  protected readonly store = inject(DentalStore);
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly STATUS_KEY = STATUS_KEY;
  protected readonly STATUS_TONE = STATUS_TONE;
  protected readonly typeKey = typeKey;
  protected readonly initials = initials;
  protected readonly isoDay = localIsoDay;
  private readonly database = inject(ClinicDatabase);
  private readonly lastBackup = signal<string | null | undefined>(undefined); // undefined: not read yet
  /** Everything lives in this browser, so say so once a week passes without a downloaded copy. */
  protected readonly needsBackup = computed(() => { const n = this.now(), last = this.lastBackup(); return !!n && last !== undefined && this.auth.can('settings.view') && this.store.patients().length > 0 && backupStale(last, localIsoDay(n)); });

  /**
   * The clock starts empty on the server and is set in the browser: the server's "now" is not the
   * visitor's, and a page that depends on it must not be rendered there.
   */
  protected readonly now = signal<Date | null>(null);

  constructor() {
    const destroyRef = inject(DestroyRef); // must be taken here: inject() doesn't work inside the callback below
    // Server mode: today and the reminder window (tomorrow by default) plus the waiting list, not the whole schedule.
    effect(() => {
      const now = this.now();
      if (!this.store.server || !this.store.loaded() || !now) return;
      const from = new Date(now.getFullYear(), now.getMonth(), now.getDate()), days = 2 + this.store.prefs().reminderDays;
      untracked(() => { void this.store.loadAppointments(from, new Date(from.getFullYear(), from.getMonth(), from.getDate() + days)).catch(() => undefined); void this.store.loadWaiting().catch(() => undefined); });
    });
    afterNextRender(() => {
      this.now.set(new Date());
      if (!this.store.server) void this.database.loadSetting<string>('lastBackup').then((v) => this.lastBackup.set(v ?? null));
      const timer = setInterval(() => this.now.set(new Date()), 30_000);
      destroyRef.onDestroy(() => clearInterval(timer));
    });
  }

  protected readonly dateLabel = computed(() => {
    const now = this.now();
    return now ? this.i18n.date(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  });

  private readonly todays = computed(() => {
    const now = this.now();
    if (!now) return [];
    return this.store
      .appointments()
      .filter((a) => isSameDay(a.start, now))
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  });

  protected readonly problem = signal<string | null>(null);

  /** Waiting room to chair in one click; the store applies the same transition rules as the calendar panel. */
  protected async start(a: Appointment): Promise<void> {
    const result = await this.store.transition(a.id, 'in-progress');
    this.problem.set(result.ok ? null : result.message);
  }

  protected wDate = (iso: string): Date => new Date(iso);
  /** Patients waiting for a slot who have nothing booked ahead, longest wait first. */
  protected readonly waitlist = computed(() => {
    const now = this.now();
    if (!now) return [];
    const booked = new Set(this.store.appointments().filter((a) => a.start > now && a.status !== 'cancelled' && a.status !== 'no-show').map((a) => a.patientId));
    return this.store.patients().filter((p) => p.waiting && !p.archivedAt && !booked.has(p.id)).sort((a, b) => a.waiting!.since.localeCompare(b.waiting!.since)).slice(0, 20);
  });

  /** The chair to the finished visit in one click; completing keeps the same rules as the calendar panel. */
  protected async finish(a: Appointment): Promise<void> {
    if (!this.store.confirmCompletion(a.id)) return;
    const result = await this.store.transition(a.id, 'completed');
    this.problem.set(result.ok ? null : result.message);
  }

  protected readonly inTreatment = computed(() => this.todays().filter((a) => a.status === 'in-progress'));
  protected readonly waiting = computed(() => this.todays().filter((a) => a.status === 'arrived'));
  protected readonly upcoming = computed(() => this.todays().filter((a) => a.status === 'scheduled' || a.status === 'confirmed'));

  protected readonly counts = computed(() => {
    const today = this.todays();
    const count = (status: Appointment['status']) => today.filter((a) => a.status === status).length;
    return {
      booked: today.filter(isActive).length,
      waiting: count('arrived'),
      inTreatment: count('in-progress'),
      completed: count('completed'),
    };
  });

  protected readonly dentists = computed(() => {
    const now = this.now();
    const today = this.todays().filter(isActive);
    return this.store.dentists().map((dentist) => {
      const visits = today.filter((a) => a.dentistId === dentist.id);
      const next = visits.find((a) => now && a.end > now && a.status !== 'completed');
      return { dentist, visits: visits.length, next: next?.start ?? null };
    });
  });

  /** Visits `reminderDays` ahead (tomorrow by default) that still need a reminder: booked or confirmed, with a WhatsApp link when the number allows. */
  protected readonly tomorrow = computed(() => {
    const now = this.now();
    if (!now) return [];
    const ahead = this.store.prefs().reminderDays;
    if (!ahead) return [];
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
    return this.store.appointments()
      .filter((a) => isSameDay(a.start, day) && (a.status === 'scheduled' || a.status === 'confirmed'))
      .sort((a, b) => a.start.getTime() - b.start.getTime())
      .map((a) => {
        const patient = this.store.patientMap().get(a.patientId);
        const vars = {
          name: patient?.fullName ?? '',
          clinic: this.docs.clinicName(),
          day: this.i18n.date(a.start, { weekday: 'long', day: 'numeric', month: 'long' }),
          time: this.i18n.time(a.start),
        };
        const message = this.store.message('appointment', this.t('reminder.message', vars), vars);
        return { appointment: a, patient, message, link: patient ? messageLink(patient, message) : null };
      });
  });

  /** Patients who still owe money, biggest balance first. Only the top few are listed; the total covers everyone. */
  protected readonly owing = computed(() => {
    const rows = this.store.patients()
      .map((patient) => ({ patient, due: balance(planInCurrency(patient.plan ?? [], this.store.currency()), inCurrency(patient.payments ?? [], this.store.currency()), refundedTotal(inCurrency(patient.invoices ?? [], this.store.currency()))).due }))
      .filter((row) => row.due > 0)
      .sort((a, b) => b.due - a.due);
    return { rows: rows.slice(0, 5), count: rows.length, total: rows.reduce((n, row) => n + row.due, 0) };
  });

  /** Patients overdue for a check-up, with a WhatsApp link to invite them. */
  protected readonly recall = computed(() => {
    const now = this.now();
    if (!now) return { rows: [], count: 0 };
    const all = recallDue(this.store.patients(), this.store.appointments(), now);
    const clinic = this.docs.clinicName();
    const rows = all.slice(0, 5).map(({ patient, lastVisit }) => {
      const vars = { name: patient.fullName, clinic };
      const message = this.store.message('recall', this.t('recall.message', vars), vars);
      return { patient, lastVisit, message, link: messageLink(patient, message) };
    });
    return { rows, count: all.length };
  });

  protected patientName(a: Appointment): string {
    return this.store.patientMap().get(a.patientId)?.fullName ?? '—';
  }

  protected dentistOf(a: Appointment) {
    return this.store.dentistMap().get(a.dentistId);
  }

  protected wait(a: Appointment): number | null {
    const now = this.now();
    return now ? waitingMinutes(a, now) : null;
  }
}
