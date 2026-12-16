import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, computed, effect, inject, input, output, viewChild } from '@angular/core';
import type { ToothRecord } from './engine/chart';
import { DentalStore } from '../services/dental-store.service';
import { SurfaceCubeComponent, type CubeSurface } from './surface-cube.component';
import { ToothSnap } from './tooth-snap.service';
import { LiveTeeth } from './live-teeth.service';

/** A tooth's crown from the biting side, as a 3D picture cut into its five surfaces with visible borders; a click names the surface. The flat drawing only shows when the 3D setting is off; while a picture renders the cell stays empty. */
@Component({
  selector: 'den-crown-top',
  imports: [SurfaceCubeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.view3d()) {
      <span class="live" #liveEl [class.skeleton]="!ready()" [class.ro]="readonly()" aria-hidden="true" (click)="click($event)"></span>
    } @else {
      <den-surface-cube [no]="no()" [state]="state()" [readonly]="readonly()" [marked]="marked()" (pick)="pick.emit($event)" />
    }
  `,
  styles: `
    :host { display: block; width: 100%; max-width: var(--crown-top, 52px); margin-inline: auto; aspect-ratio: 1; }
    .live { width: 100%; height: 100%; display: block; cursor: pointer; border-radius: 0; }
    .wait { min-height: 0; display: block; width: 78%; height: 78%; margin: 11% auto; border-radius: 0; }
    .live.ro { cursor: default; }
  `,
})
export class CrownTopComponent {
  readonly no = input.required<number>();
  readonly state = input.required<ToothRecord>();
  readonly readonly = input(false);
  /** Surfaces picked in the 3D view: lit green on the picture. */
  readonly marked = input<readonly string[]>([]);
  readonly pick = output<CubeSurface>();

  private readonly snap = inject(ToothSnap);
  protected readonly store = inject(DentalStore);
  private readonly liveTeeth = inject(LiveTeeth);
  private readonly liveEl = viewChild<ElementRef<HTMLElement>>('liveEl');
  private liveNo: number | null = null;
  private liveHost: HTMLElement | null = null;
  protected readonly ready = computed(() => this.liveTeeth.drawn().has(this.liveTeeth.key(this.no(), 'top')));

  constructor() {
    effect(() => {
      const el = this.liveEl()?.nativeElement, no = this.no(), st = this.state(), mk = this.marked();
      if (this.liveNo !== null && (this.liveNo !== no || !el)) { if (this.liveHost) this.liveTeeth.remove(this.liveNo, 'top', this.liveHost); this.liveNo = null; }
      if (!el) return;
      this.liveNo = no; this.liveHost = el;
      this.liveTeeth.set(no, 'top', el, st, false, mk);
    });
    inject(DestroyRef).onDestroy(() => { if (this.liveNo !== null && this.liveHost) this.liveTeeth.remove(this.liveNo, 'top', this.liveHost); });
  }

  protected click(e: MouseEvent): void {
    if (this.readonly()) return;
    const r = (e.target as HTMLElement).getBoundingClientRect();
    void this.snap.surfaceAt(this.no(), this.state(), false, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height).then((id) => { if (id) this.pick.emit(id as CubeSurface); });
  }
}
