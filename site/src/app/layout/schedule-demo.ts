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
  template: `
    <div class="dcal-shell" [class.sidebar-open]="sidebarOpen()">
      <!-- Left App Sidebar -->
      <aside class="dcal-sidebar">
        <div class="sb-scroll">
          <div class="sb-sec">
            <p class="sb-h">{{ c().sidebar.dentists }}</p>
            @for (d of c().dentists; track d.id) {
              <label class="sb-cat">
                <input type="checkbox" class="sr-only" [checked]="visibleDentists().has(d.id)" (change)="toggleDentist(d.id)" />
                <span class="sb-box" [class.on]="visibleDentists().has(d.id)" [style.--dc]="d.color">
                  <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path d="M2.2 6.3l2.6 2.6L9.8 3.5" />
                  </svg>
                </span>
                <span class="sb-name">{{ d.name }}</span>
              </label>
            }
          </div>

          <!-- Live Waiting Room -->
          <div class="sb-sec sb-wr">
            <p class="sb-h">
              <span>{{ c().sidebar.waiting }}</span>
              <span class="sb-cnt">{{ waiting().length }}</span>
            </p>
            @for (v of waiting(); track v.id) {
              <button type="button" class="wr-row" (click)="openVisit(v.id)">
                <span class="wr-dot" [style.background]="dentistColor(v.dentistId)"></span>
                <span class="wr-text">
                  <span class="wr-name">{{ patientName(v.patientId) }}</span>
                  <span class="wr-meta">{{ label(v.startMin) }} · {{ dentistName(v.dentistId) }} · 8 {{ c().waitedSuffix }}</span>
                </span>
              </button>
            } @empty {
              <p class="wr-empty">{{ c().sidebar.noWaiting }}</p>
            }
            @if (inTreatmentCount() > 0) {
              <p class="wr-treat">▶ {{ inTreatmentCount() }} {{ c().sidebar.inTreatment }}</p>
            }
          </div>

          <!-- Chair Legend -->
          <div class="sb-sec">
            <p class="sb-h">{{ c().sidebar.chairs }}</p>
            <ul class="sb-chairs">
              @for (ch of c().chairs; track ch.id) {
                <li><span class="ch-sw" [style.background]="ch.color"></span><span>{{ ch.name }}</span></li>
              }
            </ul>
          </div>

          <label class="sb-filter">
            <input type="checkbox" [checked]="showCancelled()" (change)="showCancelled.set($any($event.target).checked)" />
            <span>{{ c().sidebar.showCancelled }}</span>
          </label>
        </div>

        <!-- Mini Calendar -->
        <div class="sb-mini">
          <div class="mini-head">{{ monthLabel() }}</div>
          <div class="mini-grid">
            @for (wd of c().weekdays; track wd) {
              <span class="mini-wd">{{ wd.slice(0, 1) }}</span>
            }
            @for (cell of miniDays(); track cell.offset) {
              <button
                type="button"
                class="mini-day"
                [class.is-today]="cell.offset === 0"
                [class.is-focus]="cell.offset === dayOffset()"
                (click)="jumpDay(cell.offset)"
              >
                {{ cell.dayNum }}
              </button>
            }
          </div>
        </div>
      </aside>

      <!-- Main Calendar Surface -->
      <section class="dcal-main">
        <!-- App Toolbar -->
        <div class="tb-bar">
          <div class="tb-left">
            <button type="button" class="tb-menu-btn" aria-label="Sidebar" (click)="sidebarOpen.set(!sidebarOpen())">☰</button>
            <button type="button" class="tb-new" (click)="openCreate()">
              <span aria-hidden="true">+</span>
              <span>{{ c().newBtn }}</span>
            </button>
          </div>

          <div class="tb-seg" role="tablist">
            <button type="button" role="tab" [class.active]="view() === 'day'" (click)="view.set('day')">{{ c().views.day }}</button>
            <button type="button" role="tab" [class.active]="view() === 'week'" (click)="view.set('week')">{{ c().views.week }}</button>
            <button type="button" role="tab" [class.active]="view() === 'month'" (click)="view.set('month')">{{ c().views.month }}</button>
          </div>

          <div class="tb-right">
            @if (view() === 'day') {
              <div class="tb-group" role="group">
                <button type="button" [class.on]="groupBy() === 'chair'" (click)="groupBy.set('chair')">{{ c().columns.chairs }}</button>
                <button type="button" [class.on]="groupBy() === 'dentist'" (click)="groupBy.set('dentist')">{{ c().columns.dentists }}</button>
              </div>
            }
            <label class="tb-search">
              <svg viewBox="0 0 20 20" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <circle cx="9" cy="9" r="6" />
                <path d="M13.5 13.5L17 17" />
              </svg>
              <input type="search" [placeholder]="c().searchPlaceholder" [value]="search()" (input)="search.set($any($event.target).value)" />
            </label>
          </div>
        </div>

        <!-- Heading & Navigation -->
        <div class="tb-head">
          <h3 class="tb-title">{{ headingTitle() }}</h3>
          <div class="tb-nav">
            <button type="button" class="nav-b sq" aria-label="Previous" (click)="stepDate(-1)">‹</button>
            <button type="button" class="nav-b td" (click)="dayOffset.set(0)">{{ c().todayBtn }}</button>
            <button type="button" class="nav-b sq" aria-label="Next" (click)="stepDate(1)">›</button>
          </div>
        </div>

        <!-- Day / Week Time Grid -->
        @if (view() !== 'month') {
          <div class="tg-wrap">
            <div class="tg-sticky">
              <div class="tg-gutter"></div>
              <div class="tg-head-cols" [style.--cols]="columns().length">
                @for (col of columns(); track col.id) {
                  <div class="tg-head-col" [class.is-today]="col.isToday">
                    <span class="tg-col-title">{{ col.label }}</span>
                    @if (col.sub) {
                      <span class="tg-col-sub">{{ col.sub }}</span>
                    }
                  </div>
                }
              </div>
            </div>

            <div class="tg-body">
              <div class="tg-gutter">
                <div class="tg-hours" [style.height.px]="(to - from) * px">
                  @for (h of hours; track h) {
                    <span class="tg-hour-lbl" [style.top.px]="(h - from) * px">{{ label(h) }}</span>
                  }
                  @if (dayOffset() === 0) {
                    <span class="tg-now-pill" [style.top.px]="(nowMin - from) * px">{{ label(nowMin) }}</span>
                  }
                </div>
              </div>

              <div class="tg-cols" [style.--cols]="columns().length" [style.height.px]="(to - from) * px">
                @if (dayOffset() === 0) {
                  <div class="tg-now-line" [style.top.px]="(nowMin - from) * px"><i class="tg-now-dot"></i></div>
                }
                @for (col of columns(); track col.id) {
                  <div class="tg-col" (click)="onSlotClick($event, col)">
                    @for (v of visitsForColumn(col); track v.id) {
                      <button
                        type="button"
                        class="ev"
                        [class.is-sel]="selectedId() === v.id"
                        [class.is-done]="v.status === 'completed'"
                        [class.is-cancel]="v.status === 'cancelled'"
                        [style.top.px]="(v.startMin - from) * px + 1"
                        [style.height.px]="v.durationMin * px - 3"
                        [style.--ev-bar]="dentistColor(v.dentistId)"
                        [style.--ev-bg]="chairColor(v.chairId)"
                        (click)="onEventClick($event, v.id)"
                      >
                        <div class="ev-top">
                          <span class="ev-name">{{ patientName(v.patientId) }}</span>
                          <span class="ev-time">{{ label(v.startMin) }}</span>
                        </div>
                        <div class="ev-sub">{{ typeName(v.type) }} · {{ c().statuses[v.status] }}</div>
                      </button>
                    }
                  </div>
                }
              </div>
            </div>
          </div>
        } @else {
          <!-- Month View -->
          <div class="mv-wrap">
            <div class="mv-wds">
              @for (wd of c().weekdays; track wd) {
                <span>{{ wd }}</span>
              }
            </div>
            <div class="mv-grid">
              @for (cell of monthCells(); track cell.offset) {
                <div class="mv-cell" [class.is-today]="cell.offset === 0" (click)="jumpToDayView(cell.offset)">
                  <span class="mv-num">{{ cell.dayNum }}</span>
                  <div class="mv-evs">
                    @for (v of visitsForDay(cell.offset).slice(0, 3); track v.id) {
                      <button
                        type="button"
                        class="mv-chip"
                        [style.borderLeftColor]="dentistColor(v.dentistId)"
                        (click)="onEventClick($event, v.id)"
                      >
                        <span>{{ label(v.startMin) }}</span>
                        <b>{{ patientName(v.patientId) }}</b>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>
        }

        <!-- Right-hand Appointment Detail Slide-over Panel (mirrors den-appointment-panel) -->
        @if (selected(); as ap) {
          <aside class="pn" role="complementary">
            <header class="pn-top">
              <span class="pn-status" [class.is-alert]="ap.status === 'arrived'">
                {{ c().statuses[ap.status] }}
              </span>
              <button type="button" class="pn-close" [attr.aria-label]="c().panel.close" (click)="selectedId.set(null)">✕</button>
            </header>

            <div class="pn-body">
              <h4 class="pn-patient">{{ patientName(ap.patientId) }}</h4>
              <p class="pn-phone">{{ patientPhone(ap.patientId) }}</p>

              <dl class="pn-facts">
                <div>
                  <dt>{{ c().panel.when }}</dt>
                  <dd>{{ formatDate(ap.dayOffset) }} · {{ label(ap.startMin) }}–{{ label(ap.startMin + ap.durationMin) }} ({{ ap.durationMin }} {{ c().minSuffix }})</dd>
                </div>
                <div>
                  <dt>{{ c().panel.dentist }}</dt>
                  <dd>
                    <span class="pn-dot" [style.background]="dentistColor(ap.dentistId)"></span>
                    {{ dentistName(ap.dentistId) }} · {{ dentistSpecialty(ap.dentistId) }}
                  </dd>
                </div>
                <div>
                  <dt>{{ c().panel.chair }}</dt>
                  <dd>{{ chairName(ap.chairId) }}</dd>
                </div>
                <div>
                  <dt>{{ c().panel.type }}</dt>
                  <dd>{{ typeName(ap.type) }}</dd>
                </div>
              </dl>

              @if (transitionsFor(ap.status).length) {
                <div class="pn-actions">
                  @for (tr of transitionsFor(ap.status); track tr) {
                    <button
                      type="button"
                      class="pn-act"
                      [class.primary]="tr !== 'cancelled'"
                      [class.danger]="tr === 'cancelled'"
                      (click)="transitionVisit(ap.id, tr)"
                    >
                      {{ c().actions[tr] }}
                    </button>
                  }
                </div>
              }

              <p class="pn-hist-h">{{ c().panel.history }}</p>
              <ol class="pn-hist">
                @for (h of ap.history; track $index) {
                  <li><span>{{ histText(h.text) }}</span><span class="pn-at">{{ histAt(h.at) }}</span></li>
                }
              </ol>
            </div>
          </aside>
        }

        <!-- New Appointment Inline Modal (mirrors den-appointment-editor) -->
        @if (editorOpen()) {
          <div class="ed-backdrop" (click)="editorOpen.set(false)">
            <form class="ed" (click)="$event.stopPropagation()" (submit)="$event.preventDefault(); saveBooking()">
              <div class="ed-top">
                <h4>{{ c().editor.title }}</h4>
                <button type="button" class="pn-close" (click)="editorOpen.set(false)">✕</button>
              </div>
              <div class="ed-fields">
                <label>
                  <span>{{ c().editor.patient }}</span>
                  <select [value]="draftPatient()" (change)="draftPatient.set($any($event.target).value)">
                    @for (p of c().patients; track p.id) {
                      <option [value]="p.id">{{ p.name }}</option>
                    }
                  </select>
                </label>
                <div class="ed-two">
                  <label>
                    <span>{{ c().editor.dentist }}</span>
                    <select [value]="draftDentist()" (change)="draftDentist.set($any($event.target).value)">
                      @for (d of c().dentists; track d.id) {
                        <option [value]="d.id">{{ d.name }}</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>{{ c().editor.chair }}</span>
                    <select [value]="draftChair()" (change)="draftChair.set($any($event.target).value)">
                      @for (ch of c().chairs; track ch.id) {
                        <option [value]="ch.id">{{ ch.name }}</option>
                      }
                    </select>
                  </label>
                </div>
                <div class="ed-two">
                  <label>
                    <span>{{ c().editor.type }}</span>
                    <select [value]="draftType()" (change)="draftType.set($any($event.target).value)">
                      @for (t of c().types; track t.id) {
                        <option [value]="t.id">{{ t.h }} ({{ t.min }} {{ c().minSuffix }})</option>
                      }
                    </select>
                  </label>
                  <label>
                    <span>{{ c().editor.time }}</span>
                    <select [value]="draftTime()" (change)="draftTime.set(+$any($event.target).value)">
                      @for (m of timeSlots; track m) {
                        <option [value]="m">{{ label(m) }}</option>
                      }
                    </select>
                  </label>
                </div>
                @if (bookingError()) {
                  <p class="ed-err">{{ bookingError() }}</p>
                }
              </div>
              <div class="ed-foot">
                <button type="button" class="ed-cancel" (click)="editorOpen.set(false)">{{ c().editor.cancel }}</button>
                <button type="submit" class="ed-save">{{ c().editor.save }}</button>
              </div>
            </form>
          </div>
        }
      </section>
    </div>
  `,
  styles: `
    :host { display: block; color: var(--ink); font-family: var(--sans); }
    .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }

    .dcal-shell {
      position: relative;
      display: grid;
      grid-template-columns: 256px minmax(0, 1fr);
      height: 620px;
      border: 1px solid var(--rule);
      border-radius: 10px;
      overflow: hidden;
      background: var(--bg);
    }

    /* Sidebar */
    .dcal-sidebar {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      border-right: 1px solid var(--rule);
      background: var(--bg2);
      min-height: 0;
    }
    .sb-scroll { overflow-y: auto; padding: 14px 12px; display: grid; gap: 16px; }
    .sb-sec { display: grid; gap: 6px; }
    .sb-h {
      display: flex; align-items: center; justify-content: space-between;
      font: 600 11.5px/1.2 var(--sans); color: var(--mute); padding-inline: 4px;
    }
    .sb-cnt { font: 600 11px/1 var(--mono); color: var(--ink); font-variant-numeric: tabular-nums; }

    .sb-cat {
      display: flex; align-items: center; gap: 9px; padding: 5px 6px; border-radius: 6px; cursor: pointer;
      font-size: 13px; color: var(--ink);
    }
    .sb-cat:hover { background: color-mix(in srgb, var(--ink) 5%, transparent); }
    .sb-box {
      width: 15px; height: 15px; border-radius: 4px; display: grid; place-items: center; flex-shrink: 0;
      border: 1.5px solid var(--dc); color: transparent; transition: background-color 0.14s, color 0.14s;
    }
    .sb-box.on { background: var(--dc); color: #ffffff; }
    .sb-name { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    .wr-row {
      display: flex; align-items: center; gap: 8px; padding: 7px 8px; width: 100%;
      border: 1px solid var(--rule); border-radius: 7px; background: var(--bg);
      text-align: left; cursor: pointer; color: var(--ink);
    }
    .wr-row:hover { border-color: var(--ink); }
    .wr-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .wr-text { display: grid; gap: 1px; min-width: 0; }
    .wr-name { font-size: 12.5px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wr-meta { font-size: 11px; color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-variant-numeric: tabular-nums; }
    .wr-empty { font-size: 12px; color: var(--mute); padding: 4px; }
    .wr-treat { font-size: 11.5px; color: var(--mute); padding: 2px 4px 0; font-weight: 500; }

    .sb-chairs { list-style: none; margin: 0; padding: 0 4px; display: grid; gap: 5px; font-size: 12.5px; color: var(--mute); }
    .sb-chairs li { display: flex; align-items: center; gap: 7px; }
    .ch-sw { width: 10px; height: 10px; border-radius: 3px; flex-shrink: 0; }

    .sb-filter {
      display: flex; align-items: center; gap: 8px; padding: 4px; font-size: 12.5px; color: var(--mute); cursor: pointer;
    }
    .sb-filter input { width: 14px; height: 14px; accent-color: var(--ink); margin: 0; }

    .sb-mini { border-top: 1px solid var(--rule); padding: 10px 12px 12px; background: var(--bg2); }
    .mini-head { font-size: 12px; font-weight: 600; margin-bottom: 6px; color: var(--ink); }
    .mini-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; }
    .mini-wd { font-size: 10.5px; color: var(--mute); padding-bottom: 3px; }
    .mini-day {
      height: 24px; border: 0; border-radius: 5px; background: transparent; color: var(--ink);
      font: 500 11.5px/1 var(--sans); font-variant-numeric: tabular-nums; cursor: pointer;
    }
    .mini-day:hover { background: color-mix(in srgb, var(--ink) 8%, transparent); }
    .mini-day.is-today { font-weight: 700; text-decoration: underline; }
    .mini-day.is-focus { background: var(--ink); color: var(--bg); }

    /* Main Toolbar & Header */
    .dcal-main { position: relative; display: flex; flex-direction: column; min-width: 0; min-height: 0; background: var(--bg); }
    .tb-bar {
      display: grid; grid-template-columns: auto auto minmax(0, 1fr); align-items: center; gap: 10px;
      height: 50px; padding: 0 14px; border-bottom: 1px solid var(--rule);
    }
    .tb-left, .tb-right { display: flex; align-items: center; gap: 8px; min-width: 0; }
    .tb-right { justify-content: flex-end; }
    .tb-menu-btn {
      display: none; width: 32px; height: 32px; border: 1px solid var(--rule); border-radius: 7px;
      background: transparent; color: var(--ink); cursor: pointer;
    }
    .tb-new {
      display: inline-flex; align-items: center; gap: 6px; height: 32px; padding: 0 12px;
      border: 0; border-radius: 7px; background: var(--ink); color: var(--bg);
      font: 600 12.5px/1 var(--sans); white-space: nowrap; cursor: pointer;
    }
    .tb-new:hover { opacity: 0.88; }

    .tb-seg, .tb-group {
      display: flex; padding: 3px; border-radius: 8px; background: var(--bg2); border: 1px solid var(--rule);
    }
    .tb-seg button, .tb-group button {
      height: 26px; padding: 0 11px; border: 0; border-radius: 5px; background: transparent;
      font: 500 12.5px/1 var(--sans); color: var(--mute); cursor: pointer; white-space: nowrap;
    }
    .tb-seg button.active, .tb-group button.on {
      background: var(--bg); color: var(--ink); font-weight: 600;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
    }

    .tb-search {
      display: flex; align-items: center; gap: 6px; width: 180px; height: 32px; padding: 0 9px;
      border: 1px solid var(--rule); border-radius: 8px; background: var(--bg); color: var(--mute);
    }
    .tb-search input {
      border: 0; outline: 0; background: transparent; color: var(--ink); font: 400 12.5px var(--sans); width: 100%; min-width: 0;
    }

    .tb-head {
      display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; border-bottom: 1px solid var(--rule);
    }
    .tb-title { font-family: var(--display); font-size: 1.25rem; font-weight: 600; letter-spacing: -0.02em; }
    .tb-nav { display: flex; align-items: center; gap: 5px; }
    .nav-b {
      height: 30px; border: 1px solid var(--rule); border-radius: 7px; background: var(--bg); color: var(--ink);
      font: 500 12.5px/1 var(--sans); cursor: pointer;
    }
    .nav-b.sq { width: 30px; }
    .nav-b.td { padding: 0 12px; }
    .nav-b:hover { background: var(--bg2); }

    /* Time Grid */
    .tg-wrap { flex: 1; min-height: 0; overflow: auto; }
    .tg-sticky {
      position: sticky; top: 0; z-index: 6; display: flex; min-width: 580px;
      background: var(--bg); border-bottom: 1px solid var(--rule);
    }
    .tg-gutter { width: 58px; flex: none; }
    .tg-head-cols { flex: 1; display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr)); }
    .tg-head-col {
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      height: 44px; padding: 0 6px; border-left: 1px solid var(--rule);
    }
    .tg-head-col.is-today .tg-col-title { text-decoration: underline; text-underline-offset: 4px; }
    .tg-col-title { font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
    .tg-col-sub { font-size: 11px; color: var(--mute); }

    .tg-body { position: relative; display: flex; min-width: 580px; }
    .tg-hours { position: relative; background: var(--bg2); }
    .tg-hour-lbl {
      position: absolute; right: 9px; transform: translateY(-50%);
      font: 500 11px/1 var(--mono); color: var(--mute); font-variant-numeric: tabular-nums;
    }
    .tg-hour-lbl:first-child { transform: translateY(4px); }
    .tg-now-pill {
      position: absolute; right: 4px; transform: translateY(-50%);
      padding: 2px 5px; border-radius: 5px; background: var(--ink); color: var(--bg);
      font: 600 10.5px/1 var(--mono); font-variant-numeric: tabular-nums; z-index: 4;
    }

    .tg-cols {
      position: relative; flex: 1; display: grid; grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
      background-image: repeating-linear-gradient(to bottom, transparent 0, transparent 53px, var(--rule) 53px, var(--rule) 54px);
    }
    .tg-now-line { position: absolute; left: 0; right: 0; height: 2px; background: var(--ink); z-index: 5; pointer-events: none; }
    .tg-now-dot { position: absolute; left: -4px; top: -3px; width: 8px; height: 8px; border-radius: 50%; background: var(--ink); }
    .tg-col { position: relative; border-left: 1px solid var(--rule); cursor: cell; }

    .ev {
      position: absolute; left: 4px; right: 4px; z-index: 2;
      display: flex; flex-direction: column; justify-content: center; gap: 2px;
      padding: 4px 7px 4px 10px; border-radius: 6px; text-align: left; overflow: hidden; cursor: pointer;
      border: 1px solid color-mix(in srgb, var(--ev-bar) 40%, var(--rule));
      background: color-mix(in srgb, var(--ev-bg) 18%, var(--bg));
      color: var(--ink);
      box-shadow: inset 3px 0 0 var(--ev-bar);
    }
    .ev:hover { border-color: var(--ink); }
    .ev.is-sel { outline: 2px solid var(--ink); outline-offset: 1px; z-index: 3; }
    .ev.is-done { opacity: 0.62; }
    .ev.is-cancel { opacity: 0.45; text-decoration: line-through; }
    .ev-top { display: flex; justify-content: space-between; align-items: baseline; gap: 6px; }
    .ev-name { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .ev-time { font: 500 10.5px/1 var(--mono); color: var(--mute); flex-shrink: 0; font-variant-numeric: tabular-nums; }
    .ev-sub { font-size: 11px; color: var(--mute); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }

    /* Month View */
    .mv-wrap { flex: 1; display: flex; flex-direction: column; min-height: 0; }
    .mv-wds { display: grid; grid-template-columns: repeat(7, 1fr); border-bottom: 1px solid var(--rule); background: var(--bg2); }
    .mv-wds span { padding: 8px; text-align: center; font-size: 12px; font-weight: 600; color: var(--mute); }
    .mv-grid { flex: 1; display: grid; grid-template-columns: repeat(7, 1fr); grid-auto-rows: 1fr; }
    .mv-cell {
      border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule);
      padding: 6px; display: flex; flex-direction: column; gap: 4px; cursor: pointer; min-width: 0;
    }
    .mv-cell:hover { background: var(--bg2); }
    .mv-cell.is-today .mv-num { background: var(--ink); color: var(--bg); }
    .mv-num {
      width: 22px; height: 22px; display: grid; place-items: center; border-radius: 50%;
      font: 600 11.5px/1 var(--mono); font-variant-numeric: tabular-nums;
    }
    .mv-evs { display: grid; gap: 3px; }
    .mv-chip {
      display: flex; gap: 4px; align-items: center; padding: 2px 5px; border: 0; border-left: 3px solid;
      border-radius: 4px; background: var(--bg2); color: var(--ink); font-size: 11px; text-align: left;
      white-space: nowrap; overflow: hidden; text-overflow: ellipsis; cursor: pointer;
    }
    .mv-chip span { font: 500 10px/1 var(--mono); color: var(--mute); }
    .mv-chip b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; }

    /* Right Slide-over Appointment Panel */
    .pn {
      position: absolute; inset: 0 0 0 auto; z-index: 20; width: min(330px, 100%);
      background: var(--bg); border-left: 1px solid var(--rule);
      display: flex; flex-direction: column; box-shadow: -12px 0 32px rgba(0, 0, 0, 0.14);
    }
    .pn-top { display: flex; align-items: center; justify-content: space-between; padding: 12px 16px; border-bottom: 1px solid var(--rule); }
    .pn-status { font: 600 12px/1 var(--mono); color: var(--ink); }
    .pn-status.is-alert { color: #0284c7; }
    .pn-close { width: 28px; height: 28px; border: 1px solid var(--rule); border-radius: 6px; background: transparent; color: var(--ink); cursor: pointer; }
    .pn-body { flex: 1; overflow-y: auto; padding: 16px; display: grid; gap: 14px; align-content: start; }
    .pn-patient { margin: 0; font-family: var(--display); font-size: 1.2rem; font-weight: 600; }
    .pn-phone { font: 500 12.5px/1 var(--mono); color: var(--mute); margin-top: -8px; }
    .pn-facts { display: grid; gap: 10px; margin: 0; padding: 12px 0; border-top: 1px solid var(--rule); border-bottom: 1px solid var(--rule); font-size: 13px; }
    .pn-facts dt { font-size: 11.5px; color: var(--mute); margin-bottom: 2px; }
    .pn-facts dd { margin: 0; display: flex; align-items: center; gap: 6px; font-weight: 500; }
    .pn-dot { width: 8px; height: 8px; border-radius: 50%; flex-shrink: 0; }
    .pn-actions { display: flex; flex-wrap: wrap; gap: 6px; }
    .pn-act {
      min-height: 32px; padding: 0 12px; border: 1px solid var(--rule); border-radius: 6px;
      background: var(--bg2); color: var(--ink); font: 600 12px/1 var(--sans); cursor: pointer;
    }
    .pn-act.primary { background: var(--ink); color: var(--bg); border-color: var(--ink); }
    .pn-act.danger { color: #dc2626; }
    .pn-hist-h { font-size: 12px; font-weight: 600; color: var(--mute); }
    .pn-hist { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; font-size: 12px; }
    .pn-hist li { display: flex; justify-content: space-between; gap: 8px; }
    .pn-at { font: 500 11px/1.2 var(--mono); color: var(--mute); }

    /* Booking Editor Modal */
    .ed-backdrop { position: absolute; inset: 0; z-index: 30; background: rgba(0, 0, 0, 0.42); display: grid; place-items: center; padding: 16px; }
    .ed { width: min(420px, 100%); background: var(--bg); border: 1px solid var(--rule); border-radius: 10px; overflow: hidden; box-shadow: 0 24px 48px rgba(0, 0, 0, 0.28); }
    .ed-top { display: flex; align-items: center; justify-content: space-between; padding: 14px 16px; border-bottom: 1px solid var(--rule); }
    .ed-top h4 { margin: 0; font-family: var(--display); font-size: 1.05rem; }
    .ed-fields { padding: 16px; display: grid; gap: 12px; }
    .ed-two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .ed label { display: grid; gap: 5px; font-size: 12.5px; color: var(--mute); }
    .ed select {
      height: 36px; padding: 0 8px; border: 1px solid var(--rule); border-radius: 7px;
      background: var(--bg); color: var(--ink); font: 500 13px var(--sans);
    }
    .ed-err { font-size: 12.5px; color: #dc2626; font-weight: 500; }
    .ed-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--rule); background: var(--bg2); }
    .ed-cancel, .ed-save {
      height: 34px; padding: 0 14px; border-radius: 7px; font: 600 13px/1 var(--sans); cursor: pointer;
    }
    .ed-cancel { border: 1px solid var(--rule); background: var(--bg); color: var(--ink); }
    .ed-save { border: 0; background: var(--ink); color: var(--bg); }

    @media (max-width: 960px) {
      .dcal-shell { grid-template-columns: 1fr; }
      .dcal-sidebar {
        position: absolute; z-index: 25; inset: 0 auto 0 0; width: 260px;
        transform: translateX(-102%); transition: transform 0.2s ease; box-shadow: 12px 0 32px rgba(0, 0, 0, 0.2);
      }
      .dcal-shell.sidebar-open .dcal-sidebar { transform: none; }
      .tb-menu-btn { display: grid; place-items: center; }
      .tb-search { width: 130px; }
    }
  `,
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
