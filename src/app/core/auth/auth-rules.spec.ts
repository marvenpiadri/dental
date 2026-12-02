import { ROLES, canManageRole, can, defaultsOf, diffFromRole, effective, Permission } from './auth-rules';

const who = (role: (typeof ROLES)[number], extra: Permission[] = [], removed: Permission[] = []) => ({ role, extra, removed });

describe('role defaults', () => {
  it('keeps clinical data away from front desk and billing roles', () => {
    for (const r of ['reception', 'accountant'] as const) for (const p of ['clinical.view', 'clinical.create', 'clinical.edit'] as const) expect(can(who(r), p)).toBe(false);
    expect(can(who('dentist'), 'clinical.edit')).toBe(true);
    expect(can(who('assistant'), 'clinical.edit')).toBe(true);
  });
  it('keeps dentist-only decisions away from assistants', () => {
    expect(can(who('assistant'), 'clinical.approve')).toBe(false);
    expect(can(who('assistant'), 'clinical.void')).toBe(false);
    expect(can(who('dentist'), 'clinical.approve')).toBe(true);
  });
  it('keeps money with billing roles', () => {
    expect(can(who('accountant'), 'billing.void')).toBe(true);
    expect(can(who('reception'), 'billing.create')).toBe(true);
    expect(can(who('reception'), 'billing.void')).toBe(false);
    expect(can(who('dentist'), 'billing.view')).toBe(false);
  });
  it('lets only the owner touch clinic identity', () => {
    expect(can(who('owner'), 'profile.edit')).toBe(true);
    for (const r of ROLES.filter((x) => x !== 'owner')) expect(can(who(r), 'profile.edit')).toBe(false);
  });
  it('gives the administrator operations but not ownership', () => {
    expect(can(who('admin'), 'team.manage')).toBe(true);
    expect(can(who('admin'), 'settings.edit')).toBe(true);
    expect(can(who('admin'), 'team.approve')).toBe(false);
  });
});

describe('customization', () => {
  it('applies owner changes on top of the role', () => {
    const w = who('reception', ['reports.view'], ['billing.create']);
    expect(can(w, 'reports.view')).toBe(true);
    expect(can(w, 'billing.create')).toBe(false);
  });
  it('never grants owner-only permissions and never trims the owner', () => {
    expect(can(who('admin', ['profile.edit']), 'profile.edit')).toBe(false);
    expect(can(who('owner', [], ['profile.edit']), 'profile.edit')).toBe(true);
  });
  it('turns a wanted set back into changes', () => {
    const wanted = new Set(effective(who('reception', ['reports.view'], ['billing.create'])));
    expect(diffFromRole('reception', wanted)).toEqual({ extra: ['reports.view'], removed: ['billing.create'] });
    expect(diffFromRole('reception', new Set(defaultsOf('reception')))).toEqual({ extra: [], removed: [] });
    expect(diffFromRole('reception', new Set([...wanted, 'profile.edit' as Permission])).extra).toEqual(['reports.view']);
  });
});

describe('managing people', () => {
  it('stops non-owners managing owners', () => {
    expect(canManageRole(who('admin'), 'owner')).toBe(false);
    expect(canManageRole(who('admin'), 'dentist')).toBe(true);
    expect(canManageRole(who('dentist'), 'reception')).toBe(false);
    expect(canManageRole(who('owner'), 'owner')).toBe(true);
  });
});

describe('daily operations by role', () => {
  const day: [string, Permission][] = [
    ['register a patient', 'patients.create'], ['book an appointment', 'appointments.create'], ['record an insurance number or edit a patient', 'patients.edit'],
    ['record a payment', 'billing.create'], ['void a payment', 'billing.void'], ['write a prescription', 'clinical.create'], ['change settings', 'settings.edit'],
  ];
  const expected: Record<string, string[]> = {
    owner: day.map(([n]) => n),
    admin: ['register a patient', 'book an appointment', 'record an insurance number or edit a patient', 'record a payment', 'change settings'],
    dentist: ['register a patient', 'book an appointment', 'record an insurance number or edit a patient', 'write a prescription'],
    assistant: ['write a prescription'],
    reception: ['register a patient', 'book an appointment', 'record an insurance number or edit a patient', 'record a payment'],
    accountant: ['record a payment', 'void a payment'],
  };
  for (const role of ROLES) {
    it(`${role} can do exactly what the front-desk day needs`, () => {
      expect(day.filter(([, p]) => can(who(role), p)).map(([n]) => n)).toEqual(expected[role]);
    });
  }
});

describe('prescribing right', () => {
  it('only owner and dentist hold clinical.approve, so only they issue or correct prescriptions', () => {
    const holders = ROLES.filter((r) => can({ role: r }, 'clinical.approve'));
    expect(holders.sort()).toEqual(['dentist', 'owner']);
  });
});

describe('what the Practice screen relies on', () => {
  const grid = (role: (typeof ROLES)[number]) => (['practice.view', 'practice.create', 'practice.edit', 'billing.create', 'billing.edit', 'tasks.create', 'tasks.edit'] as const).map((p) => (can({ role, extra: [], removed: [] }, p) ? 1 : 0)).join('');
  it('gives each role exactly these: view, add, change, expense, expense change, task, task change', () => {
    expect(grid('owner')).toBe('1111111');
    expect(grid('admin')).toBe('1111111');
    expect(grid('dentist')).toBe('1100011'); // adds and records, cannot delete or touch money
    expect(grid('assistant')).toBe('1110011');
    expect(grid('accountant')).toBe('1001100'); // records expenses, cannot touch clinical stock
    expect(grid('reception')).toBe('0001011'); // no Practice screen at all (no practice.view)
  });
});
