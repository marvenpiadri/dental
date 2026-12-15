import { newChart, type Chart } from './chart';
import { makeExamination } from './exam';
import { toothTimeline } from './tooth-history';
import type { TreatmentItem } from '../../models/dental.models';

const exam = (id: string, date: string, f: (c: Chart) => void) => { const c = newChart(); f(c); return makeExamination('p1', c, { id, date }); };
const item = (o: Partial<TreatmentItem>): TreatmentItem => ({ id: 'i', procedure: 'filling', price: 1, status: 'planned', ...o });

describe('toothTimeline', () => {
  const e1 = exam('e1', '2026-01-10', (c) => { const t = c.status.get(16)!; t.caries.add('caries-occlusal'); t.perio.pd.set('MB', 3); });
  const e2 = exam('e2', '2026-06-10', (c) => {
    const t = c.status.get(16)!; t.fillingSurfaces.add('occlusal'); t.fillingSurfaceMaterials.set('occlusal', 'composite'); t.mobility = 'm1';
    t.perio.pd.set('MB', 6); t.perio.bop.add('MB');
  });

  it('lists exams newest first, the first without a diff', () => {
    const tl = toothTimeline(16, [e2, e1]);
    expect(tl.map((e) => e.date)).toEqual(['2026-06-10', '2026-01-10']);
    const [late, early] = tl;
    expect(early.type === 'exam' && early.first && early.changes.length === 0).toBe(true);
    expect(early.type === 'exam' && early.snapshot.caries).toEqual(['occlusal']);
    expect(late.type === 'exam' && late.changes.some((f) => f.field === 'mobility')).toBe(true);
    expect(late.type === 'exam' && late.snapshot.fillings).toEqual([{ surface: 'occlusal', material: 'composite' }]);
  });

  it('reports probing change and the deepest site of each exam', () => {
    const late = toothTimeline(16, [e1, e2])[0];
    if (late.type !== 'exam') throw new Error('exam expected');
    expect(late.snapshot.perio).toEqual({ maxPd: 6, bop: 1, maxCal: 6 });
    expect(late.perioDelta?.[0]).toEqual(expect.objectContaining({ site: 'MB', pdFrom: 3, pdTo: 6 }));
  });

  it('keeps other teeth out and adds this tooth\'s procedures only', () => {
    const tl = toothTimeline(16, [e1], [item({ id: 'a', tooth: '16', status: 'done', date: '2026-03-01', surfaces: ['occlusal'] }), item({ id: 'b', tooth: '26' }), item({ id: 'c', scope: 'mouth' })]);
    expect(tl.filter((e) => e.type === 'procedure').map((e) => e.id)).toEqual(['a']);
    expect(tl.map((e) => e.date)).toEqual(['2026-03-01', '2026-01-10']);
  });
});
