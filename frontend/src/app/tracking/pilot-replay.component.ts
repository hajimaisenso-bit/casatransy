import { Component, computed, effect, input, resource, signal } from '@angular/core';
import { ChoicePickerComponent } from '../shared/choice-picker.component';
import { MapVehicle } from '../catalogue/catalogue.models';
import { RouteMapComponent } from '../catalogue/route-map.component';

interface ReplayFrame { seconds: number; vehicles: MapVehicle[]; }
interface PilotReplay { run: string; serviceDate?: string; serviceOriginSeconds?: number; stopNames?: Record<string, string>; frames: ReplayFrame[]; }

@Component({
  selector: 'app-pilot-replay',
  imports: [RouteMapComponent, ChoicePickerComponent],
  template: `
    <section class="tracking">
      <header><h1>Historique et replay</h1><p>Service simulé enregistré · Casablanca @if (replay.hasValue() && replay.value().serviceDate) { · {{ replay.value().serviceDate }} }</p></header>
      @if (replay.hasValue()) {
        <div class="workspace">
          <app-route-map [vehicles]="visibleVehicles()" [satelliteStyleUrl]="satelliteStyleUrl()" [terrainUrl]="terrainUrl()" [selectedVehicleId]="vehicleId()" [followVehicle]="following() ? selectedVehicle() : undefined" (selectVehicle)="selectVehicle($event)" />
          <aside>
            <app-choice-picker label="Ligne" [choices]="lines()" [selected]="lineIndex()"
              (change)="lineIndex.set($event); selectVehicle('')" />
            <label>Temps simulé <output>{{ time() }}</output>
              <input #cursor type="range" min="0" [max]="replay.value().frames.length - 1" [value]="index()"
                (input)="playing.set(false); index.set(cursor.valueAsNumber)">
            </label>
            <button type="button" (click)="togglePlayback()">{{ playing() ? 'Pause' : 'Lire' }}</button>
            <section class="vehicles" aria-label="Bus observés">
              <h2>Bus observés <span>{{ visibleVehicles().length }}</span></h2>
              <ul>
                @for (vehicle of visibleVehicles(); track vehicle.id) {
                  <li><button type="button" [attr.aria-pressed]="vehicle.id === vehicleId()"
                    (click)="selectVehicle(vehicle.id)"><strong>{{ vehicle.line }}</strong><span>{{ vehicle.displayId ?? vehicle.id }}</span></button></li>
                } @empty { <li>Aucun bus à cet instant.</li> }
              </ul>
            </section>
            @if (selectedVehicle(); as vehicle) {
              <section class="vehicle-details" aria-label="Détails du bus">
                <div><h2>{{ vehicle.displayId ?? vehicle.id }}</h2>
                  <button type="button" [attr.aria-pressed]="following()" (click)="following.update(value => !value)">Suivre</button>
                </div>
                <dl>
                  <div><dt>Vitesse observée</dt><dd>{{ vehicle.speedKmh == null ? '—' : vehicle.speedKmh + ' km/h' }}</dd></div>
                  <div><dt>À bord</dt><dd>{{ vehicle.passengers ?? '—' }}</dd></div>
                  <div><dt>Prochain arrêt</dt><dd>{{ vehicle.nextStop ? replay.value().stopNames?.[vehicle.nextStop] ?? vehicle.nextStop : '—' }}</dd></div>
                  <div><dt>Distance à l’arrêt</dt><dd>{{ vehicle.nextStopMeters == null ? '—' : vehicle.nextStopMeters + ' m' }}</dd></div>
                </dl>
              </section>
            } @else if (vehicleId()) { <p>Ce bus est absent à cet instant.</p> }

          </aside>
        </div>
      } @else if (replay.isLoading()) { <p role="status">Chargement de la relecture…</p> }
      @else { <p role="status">Archive SUMO indisponible.</p> }
    </section>
  `,
  styles: [`
    .tracking { margin-left:64px; padding:16px 22px; }
    header { margin:0 0 14px; padding-bottom:10px; border-color:#dddfdc; }
    .workspace { display:grid; grid-template-columns:minmax(0,1fr) minmax(220px,300px); gap:16px; align-items:start; }
    aside { display:grid; gap:12px; padding:14px; background:#fff; border:1px solid #dddfdc; border-radius:7px; }
    aside p { margin:0; font-size:.85rem; }
    label { display:block; font-size:.8rem; }
    input[type=range] { padding:0; border:0; margin:0; accent-color:#9a7600; }
    output { float:right; font-variant-numeric:tabular-nums; }
    .vehicles h2, .vehicle-details h2 { margin:0; font-size:.82rem; }
    .vehicles h2 { display:flex; justify-content:space-between; }
    .vehicles ul { list-style:none; padding:0; margin:6px 0 0; max-height:145px; overflow:auto; }
    .vehicles button { width:100%; min-height:38px; display:flex; align-items:center; gap:8px; font-size:.73rem; text-align:left; border:0; border-top:1px solid #e5e9e7; border-radius:0; padding:4px; }
    .vehicles button strong { background:#eef2f1; padding:3px 5px; border-radius:3px; }
    .vehicles button[aria-pressed=true] { background:#fff3c5; }
    .vehicle-details { border-top:2px solid #efc100; padding-top:8px; }
    .vehicle-details > div, .vehicle-details dl > div { display:flex; align-items:center; justify-content:space-between; gap:6px; }
    .vehicle-details button { min-height:32px; font-size:.76rem; padding:3px 7px; }
    .vehicle-details button[aria-pressed=true] { background:#fff3c5; }
    .vehicle-details dl { margin:6px 0 0; font-size:.74rem; }
    .vehicle-details dd { margin:0; text-align:right; font-weight:700; }
    .source { overflow-wrap:anywhere; color:#59635f; }
    @media(max-width:720px) { .tracking { margin:0; padding:12px; } .workspace { grid-template-columns:minmax(0,1fr); } }
  `],
})
export class PilotReplayComponent {
  readonly satelliteStyleUrl = input<string>();
  readonly terrainUrl = input<string>();
  readonly replay = resource({loader: async ({abortSignal}) => {
    const response = await fetch('/api/v1/staff/replay/pilot', {signal: abortSignal});
    if (!response.ok) throw new Error('Archive unavailable');
    return await response.json() as PilotReplay;
  }});
  readonly index = signal(0);
  readonly lineIndex = signal(0);
  readonly playing = signal(false);
  readonly vehicleId = signal('');
  readonly following = signal(false);

  selectVehicle(id: string) {
    if (this.vehicleId() !== id) this.following.set(false);
    this.vehicleId.set(id);
  }
  readonly lines = computed(() => ['Toutes les lignes', ...new Set(
    this.replay.hasValue() ? this.replay.value().frames.flatMap(frame => frame.vehicles.map(vehicle => vehicle.line)).sort() : [])]);
  private readonly frame = computed(() => this.replay.hasValue() ? this.replay.value().frames[this.index()] : undefined);
  readonly visibleVehicles = computed(() => {
    const vehicles = this.frame()?.vehicles ?? [];
    return this.lineIndex() ? vehicles.filter(vehicle => vehicle.line === this.lines()[this.lineIndex()]) : vehicles;
  });
  readonly selectedVehicle = computed(() => this.visibleVehicles().find(vehicle => vehicle.id === this.vehicleId()));
  readonly time = computed(() => {
    const elapsed = Math.floor(this.frame()?.seconds ?? 0);
    const origin = this.replay.hasValue() ? this.replay.value().serviceOriginSeconds : undefined;
    const seconds = elapsed + (origin ?? 0);
    const pair = (value: number) => String(value).padStart(2, '0');
    if (origin == null) return Math.floor(seconds / 60) + ':' + pair(seconds % 60);
    return pair(Math.floor(seconds / 3600)) + ':' + pair(Math.floor(seconds / 60) % 60) + ':' + pair(seconds % 60);
  });

  constructor() {
    effect(onCleanup => {
      if (!this.playing() || !this.replay.hasValue()) return;
      const frames = this.replay.value().frames;
      const index = this.index();
      if (index >= frames.length - 1) { this.playing.set(false); return; }
      const delay = (frames[index + 1].seconds - frames[index].seconds) * 125;
      const timer = setTimeout(() => this.index.set(index + 1), delay);
      onCleanup(() => clearTimeout(timer));
    });
  }

  togglePlayback() {
    if (this.replay.hasValue() && this.index() === this.replay.value().frames.length - 1) this.index.set(0);
    this.playing.update(value => !value);
  }
}
