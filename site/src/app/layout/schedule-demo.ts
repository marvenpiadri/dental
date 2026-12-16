import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export type DemoView = 'day' | 'week' | 'month';
export type DemoGroupBy = 'chair' | 'dentist';
export type DemoStatus = 'scheduled' | 'confirmed' | 'arrived' | 'in-progress' | 'completed' | 'cancelled';

export interface ScheduleCopy {
  newBtn: string;
  searchPlaceholder: string;
  views: { day: string; week: string; month: string };
  todayBtn: string;
  columns: { chairs: string; dentists: string };
  sidebar: { dentists: string; waiting: string; noWaiting: string; inTreatment: string; chairs: string; showCancelled: string };
  statuses: Record<DemoStatus, string>;
  actions: Record<'confirmed' | 'arrived' | 'in-progress' | 'completed' | 'cancelled', string>;
  panel: { when: string; dentist: string; chair: string; type: string; history: string; close: string };
  editor: { title: string; patient: string; dentist: string; chair: string; type: string; time: string; save: string; cancel: string; conflict: string };
  weekdays: string[];
  months: string[];
  types: { id: string; h: string; min: number }[];
  chairs: { id: string; name: string; color: string }[];
  dentists: { id: string; name: string; specialty: string; color: string }[];
  patients: { id: string; name: string; phone: string }[];
  minSuffix: string;
  locale: string;
  rel: { today: string; yesterday: string; twoDays: string; whatsapp: string };
  waitedSuffix: string;
  moreSuffix: string;
}

interface DemoVisit {
  id: number;
  patientId: string;
  dentistId: string;
  chairId: string;
  type: string;
  dayOffset: number; // 0 = reference today
  startMin: number;
  durationMin: number;
  status: DemoStatus;
  history: { at: string; text: string }[];
}

const FROM = 8 * 60;
const TO = 17 * 60;
const HOUR_H = 54; // px per hour
const PX = HOUR_H / 60;
const BASE_DATE = new Date(2026, 11, 8); // Tue Dec 8, 2026 (fixed deterministic demo anchor)

/** Authentic interactive preview replica of the dontalist app DentalCalendarComponent. */
@Component({
  selector: 'ds-schedule-demo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './schedule-demo.html',
  styleUrl: './schedule-demo.css',
})
export class ScheduleDemo {
  readonly c = input.required<ScheduleCopy>();

  protected readonly from = FROM;
  protected readonly to = TO;
  protected readonly px = PX;
  protected readonly nowMin = 10 * 60 + 25;
  protected readonly hours = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) => h * 60);
  protected readonly timeSlots = Array.from({ length: (TO - FROM) / 15 }, (_, i) => FROM + i * 15);

  protected readonly view = signal<DemoView>('day');
  protected readonly groupBy = signal<DemoGroupBy>('chair');
  protected readonly dayOffset = signal(0);
  protected readonly search = signal('');
  protected readonly showCancelled = signal(false);
  protected readonly sidebarOpen = signal(false);
  protected readonly selectedId = signal<number | null>(null); // closed at first, so the whole grid and toolbar are readable
  protected readonly hiddenDentists = signal<Set<string>>(new Set());

  protected readonly editorOpen = signal(false);
  protected readonly draftPatient = signal('p1');
  protected readonly draftDentist = signal('d1');
  protected readonly draftChair = signal('c1');
  protected readonly draftType = signal('consultation');
  protected readonly draftTime = signal(11 * 60);
  protected readonly bookingError = signal('');

  private nextId = 30;

  private readonly visits = signal<DemoVisit[]>([
    {
      id: 1, patientId: 'p1', dentistId: 'd1', chairId: 'c1', type: 'checkup',
      dayOffset: 0, startMin: 8 * 60 + 30, durationMin: 30, status: 'completed',
      history: [{ at: '09:02', text: '~in-progress>completed' }, { at: '08:28', text: '~confirmed>arrived' }],
    },
    {
      id: 2, patientId: 'p2', dentistId: 'd1', chairId: 'c1', type: 'filling',
      dayOffset: 0, startMin: 9 * 60 + 30, durationMin: 60, status: 'in-progress',
      history: [{ at: '09:32', text: '~arrived>in-progress' }, { at: '09:20', text: '~confirmed>arrived' }],
    },
    {
      id: 3, patientId: 'p3', dentistId: 'd1', chairId: 'c1', type: 'cleaning',
      dayOffset: 0, startMin: 11 * 60, durationMin: 45, status: 'arrived',
      history: [{ at: '10:17', text: '~confirmed>arrived' }],
    },
    {
      id: 4, patientId: 'p4', dentistId: 'd2', chairId: 'c2', type: 'orthodontics',
      dayOffset: 0, startMin: 8 * 60 + 45, durationMin: 30, status: 'completed',
      history: [{ at: '09:16', text: '~in-progress>completed' }],
    },
    {
      id: 5, patientId: 'p5', dentistId: 'd2', chairId: 'c2', type: 'consultation',
      dayOffset: 0, startMin: 10 * 60, durationMin: 45, status: 'arrived',
      history: [{ at: '09:56', text: '~confirmed>arrived' }],
    },
    {
      id: 6, patientId: 'p6', dentistId: 'd2', chairId: 'c2', type: 'orthodontics',
      dayOffset: 0, startMin: 13 * 60 + 30, durationMin: 45, status: 'confirmed',
      history: [{ at: '~yesterday', text: '~scheduled>confirmed' }],
    },
    {
      id: 7, patientId: 'p7', dentistId: 'd3', chairId: 'c3', type: 'rootcanal',
      dayOffset: 0, startMin: 9 * 60, durationMin: 90, status: 'in-progress',
      history: [{ at: '09:04', text: '~arrived>in-progress' }],
    },
    {
      id: 8, patientId: 'p8', dentistId: 'd3', chairId: 'c3', type: 'extraction',
      dayOffset: 0, startMin: 14 * 60, durationMin: 45, status: 'scheduled',
      history: [{ at: '~twoDays', text: '~scheduled' }],
    },
    {
      id: 9, patientId: 'p9', dentistId: 'd1', chairId: 'c1', type: 'checkup',
      dayOffset: 1, startMin: 10 * 60, durationMin: 30, status: 'confirmed',
      history: [{ at: '~today', text: '~whatsapp' }],
    },
    {
      id: 10, patientId: 'p10', dentistId: 'd2', chairId: 'c2', type: 'filling',
      dayOffset: 2, startMin: 11 * 60 + 30, durationMin: 60, status: 'scheduled',
      history: [{ at: '~today', text: '~scheduled' }],
    },
    {
      id: 11, patientId: 'p11', dentistId: 'd3', chairId: 'c3', type: 'cleaning',
      dayOffset: -1, startMin: 10 * 60 + 30, durationMin: 45, status: 'completed',
      history: [{ at: '~yesterday', text: '~completed' }],
    },
  ]);

  protected readonly visibleDentists = computed(() => {
    const hidden = this.hiddenDentists();
    return new Set(this.c().dentists.map((d) => d.id).filter((id) => !hidden.has(id)));
  });

  private readonly filteredVisits = computed(() => {
    const q = this.search().trim().toLowerCase();
    const vis = this.visibleDentists();
    const showCan = this.showCancelled();
    return this.visits().filter((v) => {
      if (!vis.has(v.dentistId)) return false;
      if (!showCan && v.status === 'cancelled') return false;
      if (q) {
        const text = `${this.patientName(v.patientId)} ${this.typeName(v.type)} ${this.dentistName(v.dentistId)}`.toLowerCase();
        if (!text.includes(q)) return false;
      }
      return true;
    });
  });

  protected readonly waiting = computed(() =>
    this.filteredVisits().filter((v) => v.dayOffset === 0 && v.status === 'arrived'),
  );

  protected readonly inTreatmentCount = computed(
    () => this.visits().filter((v) => v.dayOffset === 0 && v.status === 'in-progress').length,
  );

  protected readonly selected = computed(
    () => this.visits().find((v) => v.id === this.selectedId()) ?? null,
  );

  protected readonly columns = computed<{ id: string; label: string; sub?: string; dayOffset: number; chairId?: string; dentistId?: string; isToday?: boolean }[]>(() => {
    const v = this.view();
    const offset = this.dayOffset();
    if (v === 'week') {
      const start = offset - ((new Date(BASE_DATE.getTime() + offset * 86400000).getDay() + 6) % 7);
      return Array.from({ length: 7 }, (_, i) => {
        const off = start + i;
        const d = new Date(BASE_DATE.getTime() + off * 86400000);
        return {
          id: `d${off}`,
          label: `${this.c().weekdays[i]} ${d.getDate()}`,
          dayOffset: off,
          isToday: off === 0,
        };
      });
    }
    if (this.groupBy() === 'dentist') {
      return this.c().dentists
        .filter((d) => this.visibleDentists().has(d.id))
        .map((d) => ({ id: d.id, label: d.name, sub: d.specialty, dayOffset: offset, dentistId: d.id }));
    }
    return this.c().chairs.map((ch) => ({ id: ch.id, label: ch.name, dayOffset: offset, chairId: ch.id }));
  });

  protected readonly miniDays = computed(() => {
    const start = -((BASE_DATE.getDay() + 6) % 7) - 7;
    return Array.from({ length: 28 }, (_, i) => {
      const off = start + i;
      const d = new Date(BASE_DATE.getTime() + off * 86400000);
      return { offset: off, dayNum: d.getDate() };
    });
  });

  protected readonly monthCells = computed(() => {
    const start = -((BASE_DATE.getDay() + 6) % 7) - 7;
    return Array.from({ length: 28 }, (_, i) => {
      const off = start + i;
      const d = new Date(BASE_DATE.getTime() + off * 86400000);
      return { offset: off, dayNum: d.getDate() };
    });
  });

  protected readonly monthLabel = computed(() => `${this.c().months[11]} 2026`);

  protected readonly headingTitle = computed(() => {
    if (this.view() === 'month') return this.monthLabel();
    if (this.view() === 'week') {
      const cols = this.columns();
      return `${cols[0]?.label ?? ''} – ${cols[cols.length - 1]?.label ?? ''}`;
    }
    return this.formatDate(this.dayOffset());
  });

  /** Seed history is stored as codes so it follows the page language; entries added while using the demo are already text. */
  protected histText(t: string): string {
    if (!t.startsWith('~')) return t;
    const c = this.c(), st = c.statuses as Record<string, string>;
    return t.slice(1).split('>').map((k) => (k === 'whatsapp' ? c.rel.whatsapp : st[k])).join(' → ');
  }
  protected histAt(a: string): string {
    return a.startsWith('~') ? (this.c().rel as Record<string, string>)[a.slice(1)] : a;
  }

  protected formatDate(offset: number): string {
    const d = new Date(BASE_DATE.getTime() + offset * 86400000);
    return d.toLocaleDateString(this.c().locale, { weekday: 'short', month: 'long', day: 'numeric' });
  }

  protected visitsForColumn(col: { dayOffset: number; chairId?: string; dentistId?: string }): DemoVisit[] {
    return this.filteredVisits().filter((v) => {
      if (v.dayOffset !== col.dayOffset) return false;
      if (col.chairId && v.chairId !== col.chairId) return false;
      if (col.dentistId && v.dentistId !== col.dentistId) return false;
      return true;
    });
  }

  protected waited(v: DemoVisit): number { return Math.max(0, this.nowMin - v.startMin); }

  protected visitsForDay(offset: number): DemoVisit[] {
    return this.filteredVisits().filter((v) => v.dayOffset === offset);
  }

  protected toggleDentist(id: string): void {
    this.hiddenDentists.update((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  protected stepDate(dir: number): void {
    const mult = this.view() === 'week' ? 7 : 1;
    this.dayOffset.update((d) => d + dir * mult);
  }

  protected jumpDay(off: number): void {
    this.dayOffset.set(off);
  }

  protected jumpToDayView(off: number): void {
    this.dayOffset.set(off);
    this.view.set('day');
  }

  protected openVisit(id: number): void {
    this.selectedId.set(id);
    this.sidebarOpen.set(false);
  }

  protected onEventClick(e: Event, id: number): void {
    e.stopPropagation();
    this.selectedId.set(id);
  }

  protected onSlotClick(e: MouseEvent, col: { dayOffset: number; chairId?: string; dentistId?: string }): void {
    const el = e.currentTarget as HTMLElement;
    const y = e.clientY - el.getBoundingClientRect().top;
    const min = Math.max(FROM, Math.min(TO - 30, Math.floor((FROM + y / PX) / 15) * 15));
    this.dayOffset.set(col.dayOffset);
    this.draftTime.set(min);
    if (col.chairId) this.draftChair.set(col.chairId);
    if (col.dentistId) this.draftDentist.set(col.dentistId);
    this.bookingError.set('');
    this.editorOpen.set(true);
  }

  protected openCreate(): void {
    this.bookingError.set('');
    this.editorOpen.set(true);
  }

  protected saveBooking(): void {
    const tDef = this.c().types.find((x) => x.id === this.draftType()) ?? this.c().types[0];
    const start = this.draftTime();
    const end = start + tDef.min;
    const day = this.dayOffset();
    const chair = this.draftChair();
    const conflict = this.visits().some(
      (v) =>
        v.status !== 'cancelled' &&
        v.dayOffset === day &&
        v.chairId === chair &&
        start < v.startMin + v.durationMin &&
        v.startMin < end,
    );
    if (end > TO || conflict) {
      this.bookingError.set(this.c().editor.conflict);
      return;
    }
    const id = ++this.nextId;
    this.visits.update((list) => [
      ...list,
      {
        id,
        patientId: this.draftPatient(),
        dentistId: this.draftDentist(),
        chairId: chair,
        type: tDef.id,
        dayOffset: day,
        startMin: start,
        durationMin: tDef.min,
        status: 'scheduled',
        history: [{ at: this.label(this.nowMin), text: this.c().statuses.scheduled }],
      },
    ]);
    this.editorOpen.set(false);
    this.selectedId.set(id);
  }

  protected transitionsFor(st: DemoStatus): ('confirmed' | 'arrived' | 'in-progress' | 'completed' | 'cancelled')[] {
    switch (st) {
      case 'scheduled':
        return ['confirmed', 'arrived', 'cancelled'];
      case 'confirmed':
        return ['arrived', 'in-progress', 'cancelled'];
      case 'arrived':
        return ['in-progress', 'cancelled'];
      case 'in-progress':
        return ['completed'];
      default:
        return [];
    }
  }

  protected transitionVisit(id: number, to: DemoStatus): void {
    this.visits.update((list) =>
      list.map((v) =>
        v.id === id
          ? {
              ...v,
              status: to,
              history: [{ at: this.label(this.nowMin), text: `${this.c().statuses[v.status]} → ${this.c().statuses[to]}` }, ...v.history],
            }
          : v,
      ),
    );
  }

  protected label(m: number): string {
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  protected patientName(id: string): string {
    return this.c().patients.find((p) => p.id === id)?.name ?? id;
  }

  protected patientPhone(id: string): string {
    return this.c().patients.find((p) => p.id === id)?.phone ?? '';
  }

  protected dentistName(id: string): string {
    return this.c().dentists.find((d) => d.id === id)?.name ?? id;
  }

  protected dentistSpecialty(id: string): string {
    return this.c().dentists.find((d) => d.id === id)?.specialty ?? '';
  }

  protected dentistColor(id: string): string {
    return this.c().dentists.find((d) => d.id === id)?.color ?? '#0ea5e9';
  }

  protected chairName(id: string): string {
    return this.c().chairs.find((c) => c.id === id)?.name ?? id;
  }

  protected chairColor(id: string): string {
    return this.c().chairs.find((c) => c.id === id)?.color ?? '#0ea5e9';
  }

  protected typeName(id: string): string {
    return this.c().types.find((t) => t.id === id)?.h ?? id;
  }
}
