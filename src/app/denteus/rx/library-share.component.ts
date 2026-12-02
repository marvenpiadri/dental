import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { I18n } from '../../core/i18n/i18n.service';
import { LibraryPart, exportLibrary } from './library-io';
import { RxLibrary } from './rx-library.service';

/** Appears in this build's package.json as "version"; kept here so exported files say which Dontalist wrote them. */
export const APP_VERSION = '1.0';

/** Export the libraries as JSON. */
@Component({
  selector: 'den-library-share',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="card" aria-labelledby="sh-title">
      <header class="card-head"><h2 class="card-title" id="sh-title"><i class="fa-solid fa-file-export" aria-hidden="true"></i>{{ t('share.title') }}</h2></header>
      <div class="body">
        <p class="hint">{{ t('share.intro') }}</p>
        <div class="row">
          <button type="button" class="btn btn--primary" (click)="download(['medications', 'allergies', 'templates'], 'all')">{{ t('share.export.all') }}</button>
          <button type="button" class="btn" (click)="download(['medications'], 'medications')">{{ t('share.export.med') }}</button>
          <button type="button" class="btn" (click)="download(['allergies'], 'allergies')">{{ t('share.export.alg') }}</button>
          <button type="button" class="btn" (click)="download(['templates'], 'prescriptions')">{{ t('share.export.tpl') }}</button>
        </div>
      </div>
    </section>
  `,
  styles: `
    :host { display: block; } .body { padding: 16px; } .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; } .pad { margin-top: 12px; }
    .hint, .muted { color: var(--app-muted); font-size: 13px; } .error { color: var(--app-danger); font-size: 13px; }
  `,
})
export class LibraryShareComponent {
  protected readonly lib = inject(RxLibrary);
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly libs = computed(() => ({ medications: this.lib.medications(), allergies: this.lib.allergies(), templates: this.lib.templates() }));

  protected download(parts: LibraryPart[], name: string): void {
    const json = JSON.stringify(exportLibrary(parts, this.libs(), APP_VERSION, new Date().toISOString()), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `dontalist-${name}-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
