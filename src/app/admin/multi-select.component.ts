import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { fold } from '../denteus/regional/regional-rules';

export interface Opt { id: string; label: string; group?: string }
let nextId = 0;

/** Pick several entries from a fixed list: type to search, Enter to add, chips to remove. Nothing outside the list can be added. */
@Component({
  selector: 'den-multi-select',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="field">
      <span class="label" [class.vh]="bare()" [id]="listId + '-l'">{{ label() }}</span>
      <div class="box" (click)="inp.focus()">
        @for (id of selected(); track id) {
          <span class="chip">{{ name(id) }}<button type="button" class="x" [attr.aria-label]="removeLabel() + ' ' + name(id)" (click)="remove(id); $event.stopPropagation()">×</button></span>
        }
        <input #inp class="in" type="text" role="combobox" autocomplete="off" spellcheck="false" maxlength="60" [disabled]="disabled()"
          [attr.aria-labelledby]="listId + '-l'" [attr.aria-expanded]="open()" [attr.aria-controls]="listId" aria-autocomplete="list"
          [attr.aria-activedescendant]="open() && matches().length ? listId + '-' + active() : null" [attr.placeholder]="selected().length ? null : placeholder()"
          [value]="q()" (input)="type($any($event.target).value)" (focus)="open.set(true)" (blur)="open.set(false)" (keydown)="key($event)" />
      </div>
      @if (open() && matches().length) {
        <ul class="list" role="listbox" [id]="listId" [attr.aria-multiselectable]="true">
          @for (o of matches(); track o.id; let i = $index) {
            <li role="option" [id]="listId + '-' + i" [attr.aria-selected]="false" [class.on]="i === active()" (mousedown)="$event.preventDefault(); add(o)">{{ o.label }}@if (o.group) { <small>{{ o.group }}</small> }</li>
          }
        </ul>
      } @else if (open() && q()) { <p class="none">{{ noMatch() }}</p> }
    </div>
  `,
  styles: `
    :host { position: relative; display: block; min-width: 0; }
    .vh { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
    .field { display: flex; flex-direction: column; gap: 4px; } .label { font-size: 13px; font-weight: 600; color: var(--app-muted); }
    .box { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; min-height: 44px; padding: 5px 8px; border: 1px solid var(--app-field); border-radius: var(--radius-control, 8px); background: var(--app-panel); cursor: text; }
    .box:focus-within { outline: 2px solid var(--app-focus, #2563eb); outline-offset: 1px; }
    .chip { display: inline-flex; align-items: center; gap: 4px; padding: 3px 4px 3px 10px; border-radius: 999px; background: var(--app-subtle); border: 1px solid var(--app-line); font-size: 13px; }
    .x { border: 0; background: transparent; color: inherit; font-size: 16px; line-height: 1; min-width: 24px; min-height: 24px; border-radius: 50%; cursor: pointer; } .x:hover { background: var(--app-hover, rgba(127,127,127,.18)); }
    .in { flex: 1 1 120px; min-width: 80px; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; min-height: 32px; }
    .list { position: absolute; z-index: 20; inset-inline: 0; top: 100%; margin: 4px 0 0; padding: 4px; list-style: none; max-height: 260px; overflow: auto; background: var(--app-panel); border: 1px solid var(--app-line); border-radius: var(--radius-control, 8px); box-shadow: 0 8px 24px rgba(0,0,0,.12); }
    li { padding: 8px 10px; border-radius: 6px; cursor: pointer; display: flex; justify-content: space-between; gap: 12px; } li.on, li:hover { background: var(--app-hover, rgba(127,127,127,.14)); } li small { color: var(--app-muted); }
    .none { position: absolute; z-index: 20; inset-inline: 0; top: 100%; margin: 4px 0 0; padding: 10px; background: var(--app-panel); border: 1px solid var(--app-line); border-radius: 8px; color: var(--app-muted); font-size: 13px; }
  `,
})
export class MultiSelectComponent {
  readonly label = input.required<string>();
  /** Everything that can be added now. */
  readonly options = input.required<readonly Opt[]>();
  readonly selected = input.required<readonly string[]>();
  /** Labels for chosen entries that are no longer offered (a disabled option stays on the clinics that hold it). */
  readonly known = input<Readonly<Record<string, string>>>({});
  readonly placeholder = input<string | null>(null);
  readonly removeLabel = input('Remove');
  readonly noMatch = input('No match');
  readonly disabled = input(false);
  /** Keeps the name for screen readers and shows only the field (the placeholder says what to pick). */
  readonly bare = input(false);
  readonly changed = output<string[]>();

  protected readonly listId = `den-ms-${nextId++}`;
  protected readonly q = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly matches = computed(() => {
    const q = fold(this.q()), chosen = new Set(this.selected());
    return this.options().filter((o) => !chosen.has(o.id) && (!q || fold(o.label).includes(q) || fold(o.group ?? '').includes(q))).slice(0, 40);
  });

  protected name(id: string): string { return this.options().find((o) => o.id === id)?.label ?? this.known()[id] ?? id; }
  protected type(v: string): void { this.q.set(v); this.active.set(0); this.open.set(true); }
  protected add(o: Opt): void { this.changed.emit([...this.selected(), o.id]); this.q.set(''); this.active.set(0); this.open.set(false); }
  protected remove(id: string): void { this.changed.emit(this.selected().filter((x) => x !== id)); }
  protected key(e: KeyboardEvent): void {
    const n = this.matches().length;
    if (e.key === 'ArrowDown') { e.preventDefault(); this.open.set(true); this.active.set(n ? (this.active() + 1) % n : 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); this.active.set(n ? (this.active() + n - 1) % n : 0); }
    else if (e.key === 'Enter') { if (this.open() && n) { e.preventDefault(); this.add(this.matches()[this.active()]); } }
    else if (e.key === 'Escape') this.open.set(false);
    else if (e.key === 'Backspace' && !this.q() && this.selected().length) this.remove(this.selected()[this.selected().length - 1]);
  }
}
