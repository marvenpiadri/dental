import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AuthService } from '../../core/auth/auth.service';
import { I18n } from '../../core/i18n/i18n.service';
import { DentalStore } from '../services/dental-store.service';
import { PlacePickerComponent } from '../regional/place-picker.component';
import { ClinicMapComponent } from '../public/clinic-map.component';
import { LinkError, MapsService, Suggestion } from '../services/maps.service';
import { fromPlace, mapsLink } from '../rules/places-rules';
import type { ClinicProfile } from '../models/dental.models';
import { TIMEZONES, countryOf, currencies, formatMoney, timeZones } from '../regional/regional-rules';

const errKey: Record<string, 'prof.link.bad' | 'prof.link.signin' | 'prof.link.rate' | 'prof.link.google'> = { bad: 'prof.link.bad', signin: 'prof.link.signin', rate: 'prof.link.rate', google: 'prof.link.google' };

/** Settings → Location and regional: where the clinic is, and what follows from it (currency, time zone, formats). One source for the rest of the app. */
@Component({
  selector: 'den-location-settings',
  imports: [PlacePickerComponent, ClinicMapComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <fieldset class="fs" [disabled]="!editable()">
      <section class="card" [attr.aria-label]="t('loc.where')">

        <form class="line" (submit)="$event.preventDefault(); importLink(link.value)">
          <label class="lab" for="loc-link">{{ t('prof.link') }}</label>
          <div class="ctl col">
            <div class="inline">
              <input #link id="loc-link" class="input" type="url" inputmode="url" autocomplete="off" [placeholder]="t('prof.link.ph')" />
              <button type="submit" class="btn btn--primary" [disabled]="linkState() === 'busy'">{{ t('prof.link.go') }}</button>
            </div>
            <p class="muted">{{ t('prof.link.hint') }}</p>
          </div>
        </form>
        @switch (linkState()) {
          @case ('ok') { <p class="note" role="status"><i class="fa-solid fa-check" aria-hidden="true"></i> {{ t('prof.link.ok') }}</p> }
          @case ('busy') { <p class="note" role="status">{{ t('prof.link.busy') }}</p> }
          @case ('idle') {}
          @default { <p class="note warn" role="alert">{{ t(errKey[linkState()] ?? 'prof.link.bad') }}</p> }
        }

        @if (clinic(); as c) {
          <div class="line"><span class="lab">{{ t('loc.map') }}</span>
            <div class="ctl col">
              @if (c.profile?.lat !== undefined && c.profile?.lng !== undefined) {
                <den-clinic-map [lat]="c.profile!.lat!" [lng]="c.profile!.lng!" [name]="c.name" [address]="c.address" [label]="t('loc.map')" googleLabel="Google Maps" />
                @if (mapUrl(); as u) { <a [href]="u" target="_blank" rel="noopener">{{ t('prof.checkMap') }}</a> }
              } @else { <p class="muted">{{ t('loc.map.empty') }}</p> }
            </div>
          </div>
        }

        @if (maps.available) {
        <div class="line">
          <label class="lab" for="loc-search">{{ t('prof.search') }}</label>
          <div class="ctl col">
            @if (maps.available) {
              <input id="loc-search" class="input" type="search" autocomplete="off" role="combobox" [placeholder]="t('prof.search.ph')" [attr.aria-label]="t('prof.search')" [attr.aria-expanded]="suggestions().length > 0" (input)="search($any($event.target).value)" />
              @if (suggestions().length) {
                <ul class="sug" role="listbox">
                  @for (s of suggestions(); track s.placeId) { <li role="none"><button type="button" role="option" class="btn" (click)="pick(s)">{{ s.text }}</button></li> }
                </ul>
              }
            }
          </div>
        </div>
        }

        <div class="line"><span class="lab">{{ t('loc.country') }}</span>
          <div class="ctl"><den-place-picker kind="country" [bare]="true" [placeholder]="t('loc.country.ph')" [label]="t('loc.country')" [value]="clinic()?.countryCode" [disabled]="!editable()" (changed)="setCountry($event)" /></div></div>
        <div class="line"><span class="lab">{{ t('loc.city') }}</span>
          <div class="ctl"><den-place-picker kind="city" [bare]="true" [placeholder]="t('loc.city.ph')" [label]="t('loc.city')" [country]="clinic()?.countryCode" [value]="clinic()?.city" [disabled]="!editable()" (changed)="save({ city: $event || undefined })" /></div></div>
        <div class="line"><label class="lab" for="loc-address">{{ t('set.address') }}</label>
          <div class="ctl"><input id="loc-address" class="input" maxlength="160" [placeholder]="t('loc.address.ph')" [value]="clinic()?.address ?? ''" autocomplete="street-address" (change)="save({ address: $any($event.target).value.trim() || undefined })" /></div></div>
        <div class="line"><label class="lab" for="loc-postal">{{ t('loc.postal') }}</label>
          <div class="ctl"><input id="loc-postal" class="input" maxlength="20" [placeholder]="t('loc.postal.ph')" [value]="clinic()?.postalCode ?? ''" autocomplete="postal-code" (change)="save({ postalCode: $any($event.target).value.trim() || undefined })" /></div></div>

      </section>

      <section class="card" [attr.aria-label]="t('loc.regional')">
        <div class="line"><label class="lab" for="loc-tz">{{ t('loc.timezone') }}</label>
          <div class="ctl"><select id="loc-tz" class="input" (change)="save({ timezone: $any($event.target).value })">
            @for (z of zones(); track z) { <option [value]="z" [selected]="clinic()?.timezone === z">{{ z }}</option> }
          </select></div></div>
        <div class="line"><label class="lab" for="loc-cur">{{ t('loc.currency') }}</label>
          <div class="ctl"><select id="loc-cur" class="input" (change)="requestCurrency($any($event.target).value)">
            @for (c of allCurrencies; track c) { <option [value]="c" [selected]="store.currency() === c">{{ c }}</option> }
          </select></div></div>
        @if (suggestion(); as s) { <p class="note">{{ t('loc.currency.suggest', { currency: s }) }}</p> }
        @if (pending(); as next) {
          <div class="confirm" role="alertdialog" aria-labelledby="cur-q">
            <h3 id="cur-q">{{ t('loc.currency.confirm', { from: store.currency(), to: next }) }}</h3>
            <p>{{ t('loc.currency.explain', { from: store.currency(), to: next }) }}</p>
            <div class="acts"><button type="button" class="btn btn--primary" (click)="applyCurrency(next)">{{ t('loc.currency.switch', { to: next }) }}</button><button type="button" class="btn" (click)="pending.set(null)">{{ t('loc.currency.keep', { from: store.currency() }) }}</button></div>
          </div>
        }
        <p class="note">{{ t('loc.preview') }}: <strong>{{ sample() }}</strong> · <strong>{{ sampleDate() }}</strong></p>
      </section>
    </fieldset>
  `,
  styles: `
    :host { display: contents; } .card { display: flex; flex-direction: column; gap: 24px; padding: 32px 0; border-bottom: 1px solid var(--app-line); } .fs { display: contents; border: 0; padding: 0; margin: 0; }
    .line { display: flex; gap: 32px; align-items: flex-start; padding: 0; }
    .lab { flex: 0 0 220px; padding-top: 12px; font-size: 14px; font-weight: 600; display: flex; flex-direction: column; gap: 4px; } .lab small { font-weight: 400; color: var(--app-muted); font-size: 13px; line-height: 1.4; }
    .inline { display: flex; gap: 8px; } .inline .btn { white-space: nowrap; } .ctl den-place-picker { display: block; width: 100%; } .ctl { flex: 1; min-width: 0; display: flex; gap: 8px; align-items: center; } .ctl.col { flex-direction: column; align-items: stretch; }
    .input { width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 12px; border: 1px solid var(--app-field); border-radius: var(--radius-control, 8px); background: var(--app-panel); color: inherit; font: inherit; }
    .warn { color: var(--app-danger, #b42318); } .muted { margin: 0; color: var(--app-muted); font-size: 13px; line-height: 1.5; } a { color: inherit; text-underline-offset: 3px; }
    .sug { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
    .note { margin: 0; padding: 0 0 0 252px; color: var(--app-muted); font-size: 13px; }
    .confirm { margin: 0 0 0 252px; padding: 16px; border: 1px solid var(--app-warn, #b7791f); border-radius: 8px; } .confirm h3 { margin: 0 0 6px; font-size: 1rem; } .confirm p { margin: 0 0 12px; color: var(--app-muted); line-height: 1.5; } .acts { display: flex; gap: 8px; flex-wrap: wrap; }
    @media (max-width: 900px) { .note, .confirm { margin-inline-start: 0; padding-inline-start: 0; } .line { flex-direction: column; gap: 8px; } .lab { flex-basis: auto; } .ctl { width: 100%; } }
  `,
})
export class LocationSettingsComponent {
  protected readonly errKey = errKey;
  protected readonly store = inject(DentalStore);
  private readonly auth = inject(AuthService);
  private readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly editable = computed(() => this.auth.can('profile.edit'));
  protected readonly clinic = computed(() => this.store.locations()[0]);
  protected readonly country = computed(() => countryOf(this.clinic()?.countryCode));
  protected readonly allCurrencies = currencies();
  protected readonly zones = computed(() => { const z = timeZones(); const own = this.clinic()?.timezone; return own && !z.includes(own) ? [own, ...z] : z; });
  protected readonly maps = inject(MapsService);
  protected readonly pending = signal<string | null>(null);
  protected readonly suggestions = signal<Suggestion[]>([]);
  protected readonly linkState = signal<'idle' | 'busy' | 'ok' | LinkError>('idle');
  protected readonly mapUrl = computed(() => { const p = this.clinic()?.profile; return p ? mapsLink(p) : undefined; });
  protected readonly sample = computed(() => formatMoney(1500, this.store.currency(), this.i18n.lang()) + ' / ' + formatMoney(1500.5, this.store.currency(), this.i18n.lang()));
  protected readonly sampleDate = computed(() => this.i18n.date(new Date(2026, 10, 28), { dateStyle: 'long' }));
  /** The country's usual currency, when the clinic is using another one. */
  protected readonly suggestion = computed(() => { const c = this.country()?.currency; return c && c !== this.store.currency() && this.pending() !== c ? c : null; });

  protected async save(patch: Parameters<DentalStore['patchClinic']>[0]): Promise<void> { if (this.editable()) await this.store.patchClinic(patch); }

  /** Picking a country sets its main time zone when there is one, and its currency: at once for a clinic with no money records yet, after confirmation otherwise. */
  protected async setCountry(code: string): Promise<void> {
    if (!code) return void (await this.save({ countryCode: undefined }));
    const tz = TIMEZONES[code];
    await this.save({ countryCode: code, ...(tz ? { timezone: tz } : {}) });
    const currency = countryOf(code)?.currency;
    if (currency) await this.requestCurrency(currency);
  }

  /** Saves what a Google place says. Country, city and address go to the clinic's one place; the map position and place id are kept with it. */
  private async applyPlace(fill: { address?: string; profile: Partial<ClinicProfile> }, name?: string): Promise<void> {
    const have = this.clinic(); if (!have) return;
    const { countryCode, city, country: _c, ...geo } = fill.profile;
    const place = { ...(fill.address && !have.address ? { address: fill.address } : {}), ...(city ? { city } : {}), ...(!have.name && name ? { name } : {}) };
    const profile: ClinicProfile = { ...(have.profile ?? { state: 'draft' }), ...geo };
    await this.store.patchClinic({ ...place, profile });
    if (countryCode && countryCode.toUpperCase() !== have.countryCode) await this.setCountry(countryCode.toUpperCase());
  }
  /** Paste a Google Maps link: the position and place id are filled in, and the address when the server can look it up. Existing details are never overwritten except the city and country. */
  protected async importLink(raw: string): Promise<void> {
    if (!raw.trim() || !this.editable()) return;
    this.linkState.set('busy');
    const found = await this.maps.fromLink(raw, this.i18n.lang());
    if ('error' in found) { this.linkState.set(found.error); return; }
    const fill = found.geo ? fromPlace(found.geo) : { address: undefined, profile: {} as Partial<ClinicProfile> };
    const { lat, lng, placeId, name } = found.link;
    await this.applyPlace({ address: fill.address, profile: { ...fill.profile, ...(lat !== undefined && lng !== undefined ? { lat, lng } : {}), ...(placeId ? { placeId } : {}) } }, name);
    this.linkState.set('ok');
  }
  protected async search(q: string): Promise<void> { try { this.suggestions.set(await this.maps.search(q)); } catch { this.suggestions.set([]); } }
  protected async pick(s: Suggestion): Promise<void> {
    try { const fill = fromPlace(await this.maps.details(s.placeId)); this.suggestions.set([]); await this.applyPlace(fill); this.linkState.set('ok'); } catch { this.linkState.set('google'); }
  }

  protected async requestCurrency(next: string): Promise<void> {
    if (!next || next === this.store.currency()) { this.pending.set(null); return; }
    if (this.store.hasFinancialRecords()) this.pending.set(next);
    else await this.applyCurrency(next);
  }

  protected async applyCurrency(next: string): Promise<void> { this.pending.set(null); await this.store.changeCurrency(next); }
}
