import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { I18n, Key } from '../core/i18n/i18n.service';
import { CatalogItem } from './profile-builder-rules';

type Kind = CatalogItem['kind'];
export interface CatalogEdit { id: string; kind: Kind; parentId: string | null; labels: { en: string; fr: string; ar: string }; isNew: boolean }
const KINDS: readonly Kind[] = ['specialty', 'service', 'language'];

/** The lists clinics choose from. Entries are added, renamed and disabled here; they are never deleted, so no clinic loses a choice. */
@Component({
  selector: 'den-catalog-admin',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [ReactiveFormsModule],
  templateUrl: './catalog-admin.component.html',
  styleUrl: './catalog-admin.component.css',
})
export class CatalogAdminComponent {
  readonly items = input.required<readonly CatalogItem[]>();
  readonly busy = input(false);
  readonly problem = input('');
  readonly note = input('');
  readonly saved = output<CatalogEdit>();
  readonly toggled = output<{ id: string; active: boolean }>();

  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly lang = this.i18n.lang;
  private readonly fb = inject(FormBuilder).nonNullable;
  protected readonly kinds = KINDS;
  protected readonly kind = signal<Kind>('specialty');
  protected readonly editing = signal<{ id: string; isNew: boolean } | null>(null);
  protected readonly submitted = signal(false);
  protected readonly shown = computed(() => this.items().filter((i) => i.kind === this.kind()));
  protected readonly specialties = computed(() => this.items().filter((i) => i.kind === 'specialty'));
  protected readonly form = this.fb.group({
    id: ['', [Validators.required, Validators.pattern(/^[a-z][a-z0-9_]{1,59}$/)]],
    parentId: [''],
    en: ['', [Validators.required, Validators.maxLength(80)]], fr: ['', [Validators.required, Validators.maxLength(80)]], ar: ['', [Validators.required, Validators.maxLength(80)]],
  });

  protected kindName(k: Kind): string { return this.t(('cat.kind.' + k) as Key); }
  protected parentName(id: string | null): string { return id ? (this.items().find((i) => i.id === id)?.labels[this.lang() === 'fr' ? 'fr' : 'en'] ?? id) : ''; }
  protected openNew(): void { this.form.reset({ id: '', parentId: '', en: '', fr: '', ar: '' }); this.form.controls.id.enable(); this.submitted.set(false); this.editing.set({ id: '', isNew: true }); }
  protected openEdit(i: CatalogItem): void { this.form.reset({ id: i.id, parentId: i.parentId ?? '', en: i.labels.en, fr: i.labels.fr, ar: i.labels.ar }); this.form.controls.id.disable(); this.submitted.set(false); this.editing.set({ id: i.id, isNew: false }); }
  protected cancel(): void { this.editing.set(null); }
  protected bad(name: 'id' | 'en' | 'fr' | 'ar'): boolean { const c = this.form.controls[name]; return c.invalid && (c.touched || this.submitted()); }
  protected toggle(i: CatalogItem): void {
    if (i.active && (i.uses ?? 0) > 0 && !confirm(this.t('cat.disableAsk', { n: i.uses ?? 0 }))) return;
    this.toggled.emit({ id: i.id, active: !i.active });
  }
  protected submit(): void {
    this.submitted.set(true);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    const v = this.form.getRawValue(), e = this.editing()!;
    const kind = e.isNew ? this.kind() : this.items().find((i) => i.id === e.id)!.kind;
    this.saved.emit({ id: v.id, kind, parentId: kind === 'service' && v.parentId ? v.parentId : null, labels: { en: v.en.trim(), fr: v.fr.trim(), ar: v.ar.trim() }, isNew: e.isNew });
    this.editing.set(null);
  }
}
