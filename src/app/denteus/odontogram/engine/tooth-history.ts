// One tooth across time. Reads only what is already stored: the frozen examination snapshots and the patient's treatment items.
// Nothing here is saved; the timeline is derived each time, so history is never rewritten.
import { readChart, type Chart } from './chart';
import { compareExaminations, sortExaminations, type Examination, type ToothChange } from './exam';
import type { TreatmentItem } from '../../models/dental.models';

/** What one examination recorded for the tooth, in the order the chart shows it. */
export interface ToothSnapshot {
  caries: string[];
  fillings: { surface: string; material: string }[];
  restoration?: string;
  endo?: string;
  pulp?: string;
  apical?: string;
  mobility?: string;
  /** Deepest probing depth and the number of bleeding sites, when the tooth was probed in this exam. */
  perio?: { maxPd: number; bop: number; maxCal: number };
}

export interface ToothExamEvent {
  type: 'exam';
  id: string;
  date: string;
  kind?: Examination['kind'];
  examiner?: string;
  note?: string;
  snapshot: ToothSnapshot;
  /** Changed fields since the previous examination of this patient; empty for the first one (nothing earlier to compare with). */
  changes: ToothChange['fields'];
  /** Probing change at this tooth since the previous exam: positive = deeper. */
  perioDelta?: { site: string; pdFrom: number | null; pdTo: number | null; calFrom: number | null; calTo: number | null }[];
  first: boolean;
}
export interface ToothProcedureEvent {
  type: 'procedure';
  id: string;
  date: string;
  name: string;
  status: TreatmentItem['status'];
  surfaces: string[];
}
export type ToothEvent = ToothExamEvent | ToothProcedureEvent;

const NONE = new Set(['none', 'normal', 'natural', '']);

/** The tooth's recorded findings in one examination. Read through the engine so a stored value is validated like any other. */
export function snapshotOf(chart: Chart | null, tooth: number): ToothSnapshot {
  const t = chart?.status.get(tooth);
  if (!t) return { caries: [], fillings: [] };
  const s = (k: string) => String((t as unknown as Record<string, unknown>)[k] ?? '');
  const out: ToothSnapshot = {
    caries: [...t.caries].map((c) => String(c).replace('caries-', '')),
    fillings: [...t.fillingSurfaces].map((surface) => ({ surface: String(surface), material: String(t.fillingSurfaceMaterials.get(surface) ?? t.fillingMaterial) })),
  };
  if (!NONE.has(s('restorationType'))) out.restoration = s('restorationType') + (NONE.has(s('restorationMaterial')) ? '' : ` (${s('restorationMaterial')})`);
  if (!NONE.has(s('endo'))) out.endo = s('endo');
  if (!NONE.has(s('pulpDx'))) out.pulp = s('pulpDx');
  if (!NONE.has(s('apicalDx'))) out.apical = s('apicalDx');
  if (!NONE.has(s('mobility'))) out.mobility = s('mobility');
  const pds = [...t.perio.pd.values()];
  if (pds.length) {
    const cals = [...t.perio.pd].map(([site, pd]) => pd + (t.perio.gm.get(site) ?? 0));
    out.perio = { maxPd: Math.max(...pds), bop: [...t.perio.bop].filter((site) => t.perio.pd.has(site)).length, maxCal: Math.max(...cals) };
  }
  return out;
}

/** True when a treatment item is about this tooth (a quadrant or whole-mouth act is not shown on a single tooth). */
const aboutTooth = (i: TreatmentItem, tooth: number): boolean => i.tooth === String(tooth) && !i.scope;

/**
 * Everything recorded for one tooth, newest first: each examination (what was found, what changed since the one before)
 * and each planned or completed procedure on it. A first examination reports `changes: []` and `first: true`, never a diff against nothing.
 */
export function toothTimeline(tooth: number, exams: readonly Examination[], plan: readonly TreatmentItem[] = []): ToothEvent[] {
  const asc = [...sortExaminations(exams)].reverse();
  const events: ToothEvent[] = asc.map((e, i) => {
    const prev = i > 0 ? asc[i - 1] : null;
    const d = prev ? compareExaminations(prev, e) : null;
    const delta = d?.perio.changed.filter((c) => c.toothNo === tooth).map((c) => ({ site: c.site, pdFrom: c.pdFrom, pdTo: c.pdTo, calFrom: c.calFrom, calTo: c.calTo }));
    return {
      type: 'exam', id: e.id, date: e.date, kind: e.kind, examiner: e.examiner, note: e.note, first: !prev,
      snapshot: snapshotOf(readChart(e.chart).chart, tooth),
      changes: d?.teeth.find((c) => c.tooth === tooth)?.fields ?? [],
      ...(delta?.length ? { perioDelta: delta } : {}),
    };
  });
  for (const i of plan) {
    if (!aboutTooth(i, tooth)) continue;
    const date = i.status === 'done' ? (i.date ?? i.doneAt?.slice(0, 10) ?? '') : (i.date ?? '');
    events.push({ type: 'procedure', id: i.id, date, name: i.name ?? i.procedure, status: i.status, surfaces: i.surfaces ?? [] });
  }
  // newest first; undated planned work goes last; on the same day the exam comes before the procedure
  return events.sort((a, b) => b.date.localeCompare(a.date) || (a.type === b.type ? 0 : a.type === 'exam' ? -1 : 1));
}
