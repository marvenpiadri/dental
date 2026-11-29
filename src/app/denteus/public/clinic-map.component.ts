import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, afterNextRender, inject, input, viewChild, ViewEncapsulation } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';

/**
 * The clinic's position on an OpenStreetMap map, with route links. Leaflet loads only in the browser, only when a page has coordinates;
 * the server (and anyone without scripts) still gets the address and the route links. Tiles are drawn black-and-white and follow the light/dark theme in CSS.
 */
@Component({
  selector: 'den-clinic-map',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="cm-canvas" #canvas role="img" [attr.aria-label]="label()"></div>
    <p class="cm-links">
      <a [href]="google()" rel="noopener" target="_blank">{{ googleLabel() }}</a>
      <a [href]="waze()" rel="noopener" target="_blank">Waze</a>
      <a [href]="osm()" rel="noopener" target="_blank">OpenStreetMap</a>
    </p>
  `,
  styleUrls: ['../../../../node_modules/leaflet/dist/leaflet.css', './clinic-map.component.css'],
})
export class ClinicMapComponent implements OnDestroy {
  readonly lat = input.required<number>();
  readonly lng = input.required<number>();
  readonly name = input.required<string>();
  readonly address = input<string | undefined>();
  readonly label = input('Map');
  readonly googleLabel = input('Google Maps');
  private readonly canvas = viewChild.required<ElementRef<HTMLDivElement>>('canvas');
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private map: { remove(): void } | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected google = () => `https://www.google.com/maps/dir/?api=1&destination=${this.lat()},${this.lng()}`;
  protected waze = () => `https://waze.com/ul?ll=${this.lat()},${this.lng()}&navigate=yes`;
  protected osm = () => `https://www.openstreetmap.org/?mlat=${this.lat()}&mlon=${this.lng()}#map=17/${this.lat()}/${this.lng()}`;

  constructor() { afterNextRender(() => { if (this.browser) void this.draw(); }); }

  private async draw(): Promise<void> {
    try {
      const mod = await import('leaflet');
      const L = (typeof mod.map === 'function' ? mod : (mod as unknown as { default: typeof mod }).default) as typeof import('leaflet');
      const at: [number, number] = [this.lat(), this.lng()];
      const map = L.map(this.canvas().nativeElement, { center: at, zoom: 16, scrollWheelZoom: false });
      this.map = map;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      const icon = L.divIcon({ className: 'cm-pin', iconSize: [32, 40], iconAnchor: [16, 40], popupAnchor: [0, -36],
        html: '<svg viewBox="0 0 32 40" width="32" height="40" aria-hidden="true"><path d="M16 1C8 1 2 7 2 15c0 10 14 24 14 24s14-14 14-24C30 7 24 1 16 1z" fill="currentColor" stroke="var(--cm-pin-edge)" stroke-width="2"/><circle cx="16" cy="15" r="5" fill="var(--cm-pin-edge)"/></svg>' });
      const content = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = this.name(); content.append(title);
      if (this.address()) { const a = document.createElement('div'); a.textContent = this.address()!; content.append(a); }
      L.marker(at, { icon, alt: this.name() }).addTo(map).bindPopup(content);
      this.timer = setTimeout(() => { if (this.map) map.invalidateSize(); }, 250);
    } catch { /* the address and route links below stay usable */ }
  }

  ngOnDestroy(): void { clearTimeout(this.timer); this.map?.remove(); this.map = null; }
}
