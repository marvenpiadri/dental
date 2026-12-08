import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';

export interface LaptopScreenItem {
  id: string;
  src: string;
  alt: string;
}

/** A laptop drawn in CSS and SVG. The active screenshot wipes in from the bottom; the others wait behind it. */
@Component({
  selector: 'ds-laptop',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mb-wrap">
      <!-- Articulated Upper Lid & Retina Display -->
      <div class="mb-lid-outer">
        <div class="mb-lid-bezel">
          <div class="mb-notch" aria-hidden="true">
            <span class="mb-cam"></span>
          </div>

          <div class="mb-screen">
            @for (item of screens(); track item.id) {
              @let isActive = item.id === activeId();
              <div
                class="mb-shot"
                [class.is-active]="isActive"
                [attr.aria-hidden]="!isActive"
              >
                @if (!brokenIds().has(item.id)) {
                  <img
                    [src]="item.src"
                    [alt]="isActive ? item.alt : ''"
                    width="1440"
                    height="900"
                    [attr.loading]="isActive ? 'eager' : 'lazy'"
                    decoding="async"
                    referrerpolicy="no-referrer"
                    (error)="markBroken(item.id)"
                  />
                } @else {
                  <div class="mb-fallback" role="img" [attr.aria-label]="item.alt">
                    <span>{{ item.alt }}</span>
                  </div>
                }
              </div>
            }

            <!-- Subtle diagonal studio glass sheen -->
            <div class="mb-sheen" aria-hidden="true"></div>
          </div>
        </div>
        <div class="mb-hinge" aria-hidden="true"></div>
      </div>

      <!-- Precision Unibody Aluminum Deck (Vector Perspective Base) -->
      <div class="mb-deck-wrap" aria-hidden="true">
        <svg viewBox="0 0 1000 137" class="mb-deck-svg" preserveAspectRatio="xMidYMin meet">
          <defs>
            <linearGradient [attr.id]="gradId('top')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" [attr.stop-color]="palette().topStart" />
              <stop offset="0.38" [attr.stop-color]="palette().topMid" />
              <stop offset="1" [attr.stop-color]="palette().topEnd" />
            </linearGradient>
            <linearGradient [attr.id]="gradId('lip')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" [attr.stop-color]="palette().lipStart" />
              <stop offset="1" [attr.stop-color]="palette().lipEnd" />
            </linearGradient>
            <linearGradient [attr.id]="gradId('pad')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" [attr.stop-color]="palette().padStart" />
              <stop offset="1" [attr.stop-color]="palette().padEnd" />
            </linearGradient>
            <linearGradient [attr.id]="gradId('key')" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" [attr.stop-color]="palette().keyStart" />
              <stop offset="1" [attr.stop-color]="palette().keyEnd" />
            </linearGradient>
            <filter [attr.id]="gradId('shadow')" x="-10%" y="-220%" width="120%" height="520%">
              <feGaussianBlur stdDeviation="8" />
            </filter>
          </defs>

          <!-- Soft ambient surface shadow -->
          <ellipse cx="500" cy="122" rx="472" ry="8.5" fill="rgba(11,13,18,0.28)" [attr.filter]="'url(#' + gradId('shadow') + ')'" />

          <!-- Top aluminum unibody trapezoidal plane -->
          <path d="M70,0L930,0L990,104L10,104Z" [attr.fill]="'url(#' + gradId('top') + ')'" />

          <!-- Dark clutch hinge barrel gap -->
          <path d="M70,0L930,0L931,4.2L69,4.2Z" fill="#171a20" />

          <!-- Recessed dark anodized keyboard well -->
          <path d="M178,6.9L822,6.9L842.6,54.9L157.4,54.9Z" fill="#16191f" />

          <!-- Keycaps matrix (6 perspective rows) -->
          <path [attr.d]="keyboardPath" [attr.fill]="'url(#' + gradId('key') + ')'" />

          <!-- Left & Right speaker grilles -->
          <path [attr.d]="speakerPath" [attr.fill]="palette().speaker" opacity="0.55" />

          <!-- Force Touch glass trackpad -->
          <path d="M327.6,62.4L672.4,62.4L680,97.8L320,97.8Z" [attr.fill]="'url(#' + gradId('pad') + ')'" [attr.stroke]="palette().padStroke" stroke-width="0.9" />

          <!-- Front aluminum lip profile -->
          <path d="M10,104L990,104L988,112Q984,117 968,117L32,117Q16,117 12,112Z" [attr.fill]="'url(#' + gradId('lip') + ')'" />
          <path d="M10,104L990,104" [attr.stroke]="palette().edgeHighlight" stroke-width="1.2" />

          <!-- Front thumb notch scoop -->
          <path d="M444,104L556,104Q552,109 540,109L460,109Q448,109 444,104Z" [attr.fill]="palette().notch" />
        </svg>
      </div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
    }
    .mb-wrap {
      position: relative;
      width: 100%;
      max-width: 920px;
      margin-inline: auto;
    }

    /* Upper Aluminum Lid & Bezel */
    .mb-lid-outer {
      position: relative;
      margin-inline: 6.9%;
      padding: 0.34% 0.34% 0;
      border-radius: 16px 16px 0 0;
      background: linear-gradient(180deg, #cfd4dc 0%, #aeb5c0 100%);
      box-shadow: 0 32px 64px -36px rgba(11, 13, 18, 0.55);
      transition: background 0.25s ease;
    }

    .mb-lid-bezel {
      position: relative;
      padding: 1.7% 1.55% 2.15%;
      border-radius: 13px 13px 0 0;
      background: #0a0c10;
    }

    .mb-notch {
      position: absolute;
      left: 50%;
      top: 0;
      z-index: 6;
      transform: translateX(-50%);
      width: 9.2%;
      height: 2.8%;
      min-height: 11px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #0a0c10;
      border-radius: 0 0 7px 7px;
    }
    .mb-cam {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: radial-gradient(circle at 35% 35%, #38bdf8 0%, #0f172a 68%);
      box-shadow: 0 0 0 1px #272d38;
    }

    .mb-screen {
      position: relative;
      aspect-ratio: 16 / 10;
      overflow: hidden;
      border-radius: 4px;
      background: #0b0d12;
    }

    .mb-shot {
      position: absolute;
      inset: 0;
      z-index: 1;
      clip-path: inset(100% 0 0 0);
      opacity: 0.92;
      transition:
        clip-path 0.56s cubic-bezier(0.16, 1, 0.3, 1),
        opacity 0.4s ease;
    }
    .mb-shot.is-active {
      z-index: 2;
      clip-path: inset(0 0 0 0);
      opacity: 1;
    }

    .mb-shot img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      object-position: top left;
      user-select: none;
      display: block;
    }
    .mb-fallback {
      width: 100%;
      height: 100%;
      display: grid;
      place-items: center;
      padding: 24px;
      text-align: center;
      color: #9ca2ae;
      font-size: 14px;
      background: #101216;
    }

    .mb-sheen {
      position: absolute;
      inset: 0;
      z-index: 4;
      pointer-events: none;
      background: linear-gradient(118deg, rgba(255, 255, 255, 0.11) 0%, rgba(255, 255, 255, 0.03) 34%, transparent 35%);
    }

    .mb-hinge {
      position: relative;
      height: 5px;
      background: linear-gradient(180deg, #171a21 0%, #2a303a 100%);
    }

    /* Unibody Deck SVG */
    .mb-deck-wrap {
      margin-top: -1px;
    }
    .mb-deck-svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }
  `,
})
export class Laptop {
  readonly screens = input.required<LaptopScreenItem[]>();
  readonly activeId = input.required<string>();

  protected readonly brokenIds = signal<Set<string>>(new Set());

  private readonly uid = Math.random().toString(36).slice(2, 7);

  protected gradId(name: string): string {
    return `mb-${this.uid}-${name}`;
  }

  protected readonly palette = computed(() => ({
    topStart: '#cfd4db',
    topMid: '#e4e7eb',
    topEnd: '#eef0f3',
    lipStart: '#c4cad2',
    lipEnd: '#8b95a1',
    padStart: '#d6dae0',
    padEnd: '#e2e5e9',
    padStroke: '#b9c0c9',
    keyStart: '#2b3038',
    keyEnd: '#393f48',
    speaker: '#7d8692',
    edgeHighlight: '#f8fafc',
    notch: '#9aa3ae',
  }));

  /** Precision perspective keycap silhouettes matching an open MacBook Pro deck */
  protected readonly keyboardPath = [
    // Function row (14 keys)
    'M186,8.9L227.4,8.9L226,12.8L184.4,12.8ZM231.1,8.9L272.6,8.9L271.4,12.8L229.7,12.8ZM276.2,8.9L317.7,8.9L316.8,12.8L275.1,12.8ZM321.4,8.9L362.8,8.9L362.1,12.8L320.4,12.8ZM366.5,8.9L407.9,8.9L407.5,12.8L365.8,12.8ZM411.6,8.9L453,8.9L452.8,12.8L411.1,12.8ZM456.7,8.9L498.2,8.9L498.2,12.8L456.5,12.8ZM501.8,8.9L543.3,8.9L543.5,12.8L501.8,12.8ZM547,8.9L588.4,8.9L588.9,12.8L547.2,12.8ZM592.1,8.9L633.5,8.9L634.2,12.8L592.5,12.8ZM637.2,8.9L678.6,8.9L679.6,12.8L637.9,12.8ZM682.3,8.9L723.8,8.9L724.9,12.8L683.2,12.8ZM727.4,8.9L768.9,8.9L770.3,12.8L728.6,12.8ZM772.6,8.9L814,8.9L815.6,12.8L774,12.8Z',
    // Number row
    'M183.7,14.5L224,14.5L221.7,20.7L181.1,20.7ZM227.7,14.5L268,14.5L266.1,20.7L225.4,20.7ZM271.7,14.5L312,14.5L310.5,20.7L269.8,20.7ZM315.7,14.5L356,14.5L354.9,20.7L314.2,20.7ZM359.7,14.5L400,14.5L399.2,20.7L358.6,20.7ZM403.7,14.5L444.1,14.5L443.6,20.7L402.9,20.7ZM447.8,14.5L488.1,14.5L488,20.7L447.3,20.7ZM491.8,14.5L532.1,14.5L532.4,20.7L491.7,20.7ZM535.8,14.5L576.1,14.5L576.7,20.7L536.1,20.7ZM579.8,14.5L620.1,14.5L621.1,20.7L580.4,20.7ZM623.8,14.5L664.1,14.5L665.5,20.7L624.8,20.7ZM667.8,14.5L708.1,14.5L709.9,20.7L669.2,20.7ZM711.8,14.5L752.1,14.5L754.2,20.7L713.6,20.7ZM755.8,14.5L816.3,14.5L818.9,20.7L757.9,20.7Z',
    // QWERTY row
    'M180.4,22.4L241.5,22.4L239.4,28.7L177.8,28.7ZM245.2,22.4L286,22.4L284.2,28.7L243.2,28.7ZM289.7,22.4L330.4,22.4L329.1,28.7L288,28.7ZM334.2,22.4L374.9,22.4L373.9,28.7L332.8,28.7ZM378.6,22.4L419.4,22.4L418.7,28.7L377.7,28.7ZM423.1,22.4L463.9,22.4L463.6,28.7L422.5,28.7ZM467.6,22.4L508.3,22.4L508.4,28.7L467.3,28.7ZM512,22.4L552.8,22.4L553.2,28.7L512.2,28.7ZM556.5,22.4L597.3,22.4L598.1,28.7L557,28.7ZM601,22.4L641.7,22.4L642.9,28.7L601.8,28.7ZM645.5,22.4L686.2,22.4L687.7,28.7L646.6,28.7ZM689.9,22.4L730.7,22.4L732.6,28.7L691.5,28.7ZM734.4,22.4L775.2,22.4L777.4,28.7L736.3,28.7ZM778.9,22.4L819.6,22.4L822.2,28.7L781.1,28.7Z',
    // Home row
    'M177.1,30.3L251.2,30.3L249.1,36.6L174.5,36.6ZM254.9,30.3L296,30.3L294.4,36.6L252.9,36.6ZM299.8,30.3L341,30.3L339.7,36.6L298.2,36.6ZM344.7,30.3L385.9,30.3L384.9,36.6L343.5,36.6ZM389.6,30.3L430.8,30.3L430.2,36.6L388.7,36.6ZM434.5,30.3L475.7,30.3L475.5,36.6L434,36.6ZM479.4,30.3L520.6,30.3L520.7,36.6L479.3,36.6ZM524.3,30.3L565.5,30.3L566,36.6L524.5,36.6ZM569.2,30.3L610.4,30.3L611.3,36.6L569.8,36.6ZM614.1,30.3L655.3,30.3L656.5,36.6L615.1,36.6ZM659,30.3L700.2,30.3L701.8,36.6L660.3,36.6ZM704,30.3L745.1,30.3L747.1,36.6L705.6,36.6ZM748.9,30.3L822.9,30.3L825.5,36.6L750.9,36.6Z',
    // Shift row
    'M173.8,38.2L270,38.2L268.2,44.5L171.2,44.5ZM273.8,38.2L315.6,38.2L314.1,44.5L272,44.5ZM319.4,38.2L361.2,38.2L360.1,44.5L318,44.5ZM365,38.2L406.9,38.2L406.1,44.5L364,44.5ZM410.7,38.2L452.5,38.2L452.1,44.5L409.9,44.5ZM456.3,38.2L498.1,38.2L498.1,44.5L455.9,44.5ZM501.9,38.2L543.7,38.2L544.1,44.5L501.9,44.5ZM547.5,38.2L589.4,38.2L590.1,44.5L547.9,44.5ZM593.1,38.2L635,38.2L636,44.5L593.9,44.5ZM638.8,38.2L680.6,38.2L682,44.5L639.9,44.5ZM684.4,38.2L726.2,38.2L728,44.5L685.9,44.5ZM730,38.2L826.2,38.2L828.8,44.5L731.8,44.5Z',
    // Bottom modifier & spacebar row
    'M170.5,46.2L214.7,46.2L212.5,52.4L167.9,52.4ZM218.6,46.2L262.8,46.2L261,52.4L216.4,52.4ZM266.7,46.2L310.9,46.2L309.4,52.4L264.8,52.4ZM314.8,46.2L372.3,46.2L371.3,52.4L313.3,52.4ZM376.1,46.2L623.9,46.2L624.9,52.4L375.1,52.4ZM627.7,46.2L685.3,46.2L686.7,52.4L628.7,52.4ZM689.1,46.2L733.3,46.2L735.2,52.4L690.6,52.4ZM737.2,46.2L781.4,46.2L783.7,52.4L739,52.4ZM785.3,46.2L829.5,46.2L832.1,52.4L787.5,52.4Z',
  ].join('');

  /** Subtle side speaker micro-perforations */
  protected readonly speakerPath = [
    // Left grille rows
    'M102.7,8.7L105.5,8.7L104.9,10L102.1,10ZM118,8.7L120.7,8.7L120.1,10L117.3,10ZM133.2,8.7L136,8.7L135.4,10L132.6,10ZM148.4,8.7L151.2,8.7L150.6,10L147.8,10ZM98.2,14L101,14L100.3,15.3L97.5,15.3ZM113.6,14L116.4,14L115.7,15.3L112.9,15.3ZM129,14L131.8,14L131.1,15.3L128.3,15.3ZM144.4,14L147.2,14L146.5,15.3L143.7,15.3ZM93.6,19.3L96.4,19.3L95.7,20.6L92.9,20.6ZM109.2,19.3L112,19.3L111.3,20.6L108.5,20.6ZM124.8,19.3L127.6,19.3L126.9,20.6L124.1,20.6ZM140.4,19.3L143.2,19.3L142.5,20.6L139.7,20.6ZM89,24.6L91.8,24.6L91.1,25.9L88.3,25.9ZM104.8,24.6L107.6,24.6L106.9,25.9L104.1,25.9ZM120.6,24.6L123.4,24.6L122.7,25.9L119.9,25.9ZM136.4,24.6L139.2,24.6L138.5,25.9L135.7,25.9ZM84.4,29.9L87.2,29.9L86.5,31.2L83.7,31.2ZM100.4,29.9L103.2,29.9L102.5,31.2L99.7,31.2ZM116.4,29.9L119.2,29.9L118.5,31.2L115.7,31.2ZM132.4,29.9L135.2,29.9L134.5,31.2L131.7,31.2ZM79.8,35.2L82.6,35.2L81.9,36.5L79.1,36.5ZM96,35.2L98.8,35.2L98.1,36.5L95.3,36.5ZM112.2,35.2L115,35.2L114.3,36.5L111.5,36.5ZM128.4,35.2L131.2,35.2L130.5,36.5L127.7,36.5ZM75.2,40.5L78,40.5L77.3,41.8L74.5,41.8ZM91.6,40.5L94.4,40.5L93.7,41.8L90.9,41.8ZM108,40.5L110.8,40.5L110.1,41.8L107.3,41.8ZM124.4,40.5L127.2,40.5L126.5,41.8L123.7,41.8ZM70.6,45.8L73.4,45.8L72.7,47.1L69.9,47.1ZM87.2,45.8L90,45.8L89.3,47.1L86.5,47.1ZM103.8,45.8L106.6,45.8L105.9,47.1L103.1,47.1ZM120.4,45.8L123.2,45.8L122.5,47.1L119.7,47.1Z',
    // Right grille rows
    'M848.8,8.7L851.6,8.7L852.2,10L849.4,10ZM864,8.7L866.8,8.7L867.4,10L864.6,10ZM879.2,8.7L882,8.7L882.6,10L879.8,10ZM894.5,8.7L897.3,8.7L897.9,10L895.1,10ZM852.8,14L855.6,14L856.3,15.3L853.5,15.3ZM868.2,14L871,14L871.7,15.3L868.9,15.3ZM883.6,14L886.4,14L887.1,15.3L884.3,15.3ZM899,14L901.8,14L902.5,15.3L899.7,15.3ZM856.8,19.3L859.6,19.3L860.3,20.6L857.5,20.6ZM872.4,19.3L875.2,19.3L875.9,20.6L873.1,20.6ZM888,19.3L890.8,19.3L891.5,20.6L888.7,20.6ZM903.6,19.3L906.4,19.3L907.1,20.6L904.3,20.6ZM860.8,24.6L863.6,24.6L864.3,25.9L861.5,25.9ZM876.6,24.6L879.4,24.6L880.1,25.9L877.3,25.9ZM892.4,24.6L895.2,24.6L895.9,25.9L893.1,25.9ZM908.2,24.6L911,24.6L911.7,25.9L908.9,25.9ZM864.8,29.9L867.6,29.9L868.3,31.2L865.5,31.2ZM880.8,29.9L883.6,29.9L884.3,31.2L881.5,31.2ZM896.8,29.9L899.6,29.9L900.3,31.2L897.5,31.2ZM912.8,29.9L915.6,29.9L916.3,31.2L913.5,31.2ZM868.8,35.2L871.6,35.2L872.3,36.5L869.5,36.5ZM885,35.2L887.8,35.2L888.5,36.5L885.7,36.5ZM901.2,35.2L904,35.2L904.7,36.5L901.9,36.5ZM917.4,35.2L920.2,35.2L920.9,36.5L918.1,36.5ZM872.8,40.5L875.6,40.5L876.3,41.8L873.5,41.8ZM889.2,40.5L892,40.5L892.7,41.8L889.9,41.8ZM905.6,40.5L908.4,40.5L909.1,41.8L906.3,41.8ZM922,40.5L924.8,40.5L925.5,41.8L922.7,41.8ZM876.8,45.8L879.6,45.8L880.3,47.1L877.5,47.1ZM893.4,45.8L896.2,45.8L896.9,47.1L894.1,47.1ZM910,45.8L912.8,45.8L913.5,47.1L910.7,47.1ZM926.6,45.8L929.4,45.8L930.1,47.1L927.3,47.1Z',
  ].join('');

  constructor() {
    effect(() => {
      // Clear any previous broken state when screens list changes (theme/lang toggle)
      this.screens();
      this.brokenIds.set(new Set());
    });
  }

  protected markBroken(id: string): void {
    this.brokenIds.update((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }
}
