import { ChangeDetectionStrategy, Component, ElementRef, OnDestroy, PLATFORM_ID, afterNextRender, effect, inject, input, viewChild, ViewEncapsulation } from '@angular/core';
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
  private map: import('leaflet').Map | null = null;
  private marker: import('leaflet').Marker | null = null;
  private gone = false;
  private at = '';
  private timer: ReturnType<typeof setTimeout> | undefined;

  protected google = () => `https://www.google.com/maps/dir/?api=1&destination=${this.lat()},${this.lng()}`;
  protected waze = () => `https://waze.com/ul?ll=${this.lat()},${this.lng()}&navigate=yes`;
  protected osm = () => `https://www.openstreetmap.org/?mlat=${this.lat()}&mlon=${this.lng()}#map=17/${this.lat()}/${this.lng()}`;

  constructor() {
    afterNextRender(() => { if (this.browser) void this.draw(); });
    // A new import moves the pin and the view at once; the map is not drawn again.
    effect(() => {
      const at: [number, number] = [this.lat(), this.lng()], name = this.name(), address = this.address();
      if (!this.map || !this.marker) return;
      this.marker.setPopupContent(this.popup(name, address));
      if (String(at) === this.at) return; // only a new place moves the view, so the visitor's panning is kept when the name or address changes
      this.at = String(at); this.marker.setLatLng(at); this.map.setView(at, this.map.getZoom());
    });
  }

  private popup(name: string, address?: string): HTMLElement {
    const content = document.createElement('div');
    const title = document.createElement('strong'); title.textContent = name; content.append(title);
    if (address) { const a = document.createElement('div'); a.textContent = address; content.append(a); }
    return content;
  }

  private async draw(): Promise<void> {
    try {
      const mod = await import('leaflet');
      const L = (typeof mod.map === 'function' ? mod : (mod as unknown as { default: typeof mod }).default) as typeof import('leaflet');
      if (this.gone) return;
      const at: [number, number] = [this.lat(), this.lng()]; this.at = String(at);
      const map = L.map(this.canvas().nativeElement, { center: at, zoom: 16, scrollWheelZoom: false });
      this.map = map;
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'origin', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
      const icon = L.divIcon({ className: 'cm-pin', iconSize: [40, 40], iconAnchor: [20, 20], popupAnchor: [0, -22],
        html: '<span class="cm-ring"></span><span class="cm-disc"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M10 4h4v6h6v4h-6v6h-4v-6H4v-4h6z" fill="currentColor"/></svg></span>' });
      this.marker = L.marker(at, { icon, alt: this.name() }).addTo(map).bindPopup(this.popup(this.name(), this.address()));
      this.timer = setTimeout(() => { if (this.map) map.invalidateSize(); }, 250);
    } catch { /* the address and route links below stay usable */ }
  }

  ngOnDestroy(): void { this.gone = true; clearTimeout(this.timer); this.map?.remove(); this.map = null; }
}
