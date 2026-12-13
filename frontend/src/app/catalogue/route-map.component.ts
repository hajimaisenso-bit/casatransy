import { Component, ElementRef, effect, input, output, signal, viewChild } from '@angular/core';
import { LucideArrowRight, LucideBusFront, LucideLayers, LucideLocateFixed, LucideMapPin, LucideMapPinCheck, LucideMaximize, LucideCompass, LucideZoomIn, LucideZoomOut } from '@lucide/angular';
import type { LucideIconData } from '@lucide/angular';
import type { Map as TransitMap, GeoJSONSource } from 'maplibre-gl';
import { MapRoute, MapStop, MapVehicle } from './catalogue.models';

@Component({
  selector: 'app-route-map',
  standalone: true,
  imports: [LucideArrowRight, LucideLayers, LucideLocateFixed, LucideMapPin, LucideMapPinCheck, LucideMaximize, LucideCompass, LucideZoomIn, LucideZoomOut],
  template: `<figure #frame [class.full-height]="fullHeight()">
    <div class="map-surface"><div #canvas class="canvas" [class.inactive]="representation() === 'schematic'" aria-label="Carte du réseau"></div>
      <div class="map-mode-controls">
        <div class="view-switch" role="group" aria-label="Représentation du réseau">
          <button type="button" [attr.aria-pressed]="representation() === 'map'" (click)="setRepresentation('map')">Carte</button>
          <button type="button" [attr.aria-pressed]="representation() === 'schematic'" (click)="setRepresentation('schematic')">Schéma</button>
        </div>
        <details #layers class="layer-control">
          <summary aria-label="Fonds et couches" title="Fonds et couches"><svg lucideLayers aria-hidden="true"></svg><span>Couches</span></summary>
          <div class="layer-options" aria-label="Fonds et couches du réseau">
            <strong>Fond de carte</strong>
            <div class="basemap-options" role="group" aria-label="Fonds de carte">
              <button type="button" [attr.aria-pressed]="layer() === 'streets'" (click)="changeLayer('streets', layers)">Plan</button>
              <button type="button" [attr.aria-pressed]="layer() === 'contrast'" (click)="changeLayer('contrast', layers)">Contraste</button>
              <button type="button" [disabled]="!satelliteStyleUrl()" [attr.aria-pressed]="layer() === 'satellite'"
                [title]="satelliteStyleUrl() ? 'Imagerie satellite avec noms de rues' : 'Configurez une clé MapTiler pour activer l’imagerie satellite'"
                (click)="changeLayer('satellite', layers)">Satellite</button>
            </div>
            <strong>Couches</strong>
            <label><input type="checkbox" [checked]="showRoutes()" (change)="toggleLayer('routes', $any($event.target).checked)"> Tracé sélectionné</label>
            <label><input type="checkbox" [checked]="showComparisons()" (change)="toggleLayer('comparisons', $any($event.target).checked)"> Lignes comparées</label>
            <label><input type="checkbox" [checked]="showStops()" (change)="toggleLayer('stops', $any($event.target).checked)"> Arrêts</label>
            <label><input type="checkbox" [checked]="showTerminals()" (change)="toggleLayer('terminals', $any($event.target).checked)"> Terminus</label>
            <label><input type="checkbox" [checked]="showDirection()" (change)="toggleLayer('direction', $any($event.target).checked)"> Sens du parcours</label>
            <label><input type="checkbox" [checked]="showBuildings()" [disabled]="!buildingsAvailable()"
              (change)="toggleLayer('buildings', $any($event.target).checked)"> Bâtiments 3D
              @if (!buildingsAvailable()) { <small>Indisponibles dans ce fond</small> }
            </label>
          </div>
        </details>
        @if (representation() === 'map') {
          <button class="terrain-toggle" type="button" [disabled]="!terrainUrl()" [attr.aria-pressed]="terrainEnabled()"
            [title]="terrainUrl() ? 'Relief 3D' : 'Configurez une clé MapTiler pour activer le relief 3D'" (click)="toggleTerrain()">Relief</button>
        }
      </div>
      <div class="schematic" [class.visible]="representation() === 'schematic'" role="region" aria-label="Schéma ordonné des arrêts">
        @for (route of routes(); track route.key) {
          @if ((route.key === (activeKey() || routes()[0]?.key) && showRoutes()) || (route.key !== (activeKey() || routes()[0]?.key) && showComparisons())) {
          <section class="schematic-route" [class.comparison]="route.key !== (activeKey() || routes()[0]?.key)" [style.--route-color]="route.color">
            <header><strong>{{ route.line.publicCode || route.line.id }}</strong><span>{{ route.pattern.direction || route.pattern.destination || 'Parcours' }}</span></header>
            @if (!route.pattern.stops.length) { <p class="schematic-empty">Aucun arrêt dans ce parcours.</p> }
            <ol class="schematic-stops">
              @for (stop of route.pattern.stops; track stop.sequence; let index = $index) {
                @if (showStops() || (index === 0 || index === route.pattern.stops.length - 1) && showTerminals()) {
                  <li><button type="button"
                    [class.selected]="focusedStop()?.route?.key === route.key ? focusedStop()?.index === index : activeKey() === route.key && selected() === index"
                    [attr.aria-label]="(index === 0 ? 'Départ : ' : index === route.pattern.stops.length - 1 ? 'Terminus : ' : 'Arrêt ' + (index + 1) + ' : ') + stop.name"
                    [attr.aria-pressed]="focusedStop()?.route?.key === route.key ? focusedStop()?.index === index : activeKey() === route.key && selected() === index"
                    (click)="selectStop.emit({route, index})">
                    <span class="schematic-node" [class.terminal]="showTerminals() && (index === 0 || index === route.pattern.stops.length - 1)">
                      @if (showTerminals() && index === 0) { <svg lucideMapPin aria-hidden="true"></svg> }
                      @else if (showTerminals() && index === route.pattern.stops.length - 1) { <svg lucideMapPinCheck aria-hidden="true"></svg> }
                      @else { <i></i> }
                    </span>
                    <span class="schematic-stop-name">{{ stop.name }}</span>
                    @if (showTerminals() && (index === 0 || index === route.pattern.stops.length - 1)) { <small>{{ index === 0 ? 'Départ' : 'Terminus' }}</small> }
                  </button>
                  @if (showDirection() && index < route.pattern.stops.length - 1) { <svg class="schematic-arrow" lucideArrowRight aria-hidden="true"></svg> }
                </li>
                }
              }
            </ol>
          </section>
          }
        }
      </div>
      @if (representation() === 'map') { <div class="map-actions" role="group" aria-label="Commandes de la carte">
        <button type="button" title="Zoom arrière" aria-label="Zoom arrière" (click)="zoom(-1)">
          <svg lucideZoomOut aria-hidden="true"></svg>
        </button>
        <button type="button" title="Zoom avant" aria-label="Zoom avant" (click)="zoom(1)">
          <svg lucideZoomIn aria-hidden="true"></svg>
        </button>
        <button type="button" title="Recentrer" aria-label="Recentrer" (click)="fit()">
          <svg lucideLocateFixed aria-hidden="true"></svg>
        </button>
        <button type="button" title="Orienter vers le nord" aria-label="Orienter vers le nord" (click)="north()">
          <svg lucideCompass aria-hidden="true"></svg>
        </button>
        <button type="button" title="Plein écran" aria-label="Plein écran" (click)="toggleFullscreen(frame)">
          <svg lucideMaximize aria-hidden="true"></svg>
        </button>
      </div> }
      @if (representation() === 'map' && layer() === 'satellite') {
        <a class="imagery-logo" href="https://www.maptiler.com"><img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler"></a>
      }
    </div>
    <figcaption>@if (routes().length) { <span class="marker-key"><i class="stop-key"></i> Arrêt <svg lucideMapPin aria-hidden="true"></svg> Départ <svg lucideMapPinCheck aria-hidden="true"></svg> Terminus <svg lucideArrowRight aria-hidden="true"></svg> Sens</span> }
      @if (routes().some(hasMissingShape)) { <span>Tracé indisponible pour certaines lignes affichées</span> }
      @if (representation() === 'map' && layer() === 'satellite') { <a href="https://www.maptiler.com/copyright/">© MapTiler</a> }
      @if (representation() === 'map') { <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> }
    </figcaption>
    @if (notice()) {<p role="status">{{ notice() }}</p>}
  </figure>`,
  styles: [`
    :host { min-width: 0; display: block; }
    figure { margin:0; border:1px solid #d4d9d8; border-radius:8px; overflow:hidden; background:#fff; }
    .map-mode-controls { position:absolute; z-index:2; top:12px; right:12px; display:flex; gap:6px; color:#26343b; }
    .view-switch { display:flex; gap:2px; padding:3px; background:#fff; border:1px solid #d4d9d8; border-radius:6px; box-shadow:0 1px 5px #20262b20; }
    .view-switch button { min-height:34px; border:0; border-radius:4px; padding:0 10px; background:transparent; color:inherit; font:inherit; font-size:.75rem; font-weight:650; }
    .view-switch button[aria-pressed=true] { background:#20262b; color:#fff; }
    .layer-control { position:relative; }
    .layer-control summary, .map-actions { background:#fff; border:1px solid #d4d9d8; border-radius:6px; box-shadow:0 1px 5px #20262b20; }
    .layer-control summary { cursor:pointer; list-style:none; display:flex; align-items:center; gap:7px; padding:0 11px; min-width:42px; height:42px; font-size:.78rem; font-weight:650; }
    .layer-control summary::-webkit-details-marker { display:none; }
    .layer-options { position:absolute; right:0; top:48px; width:228px; background:#fff; border:1px solid #d4d9d8; border-radius:6px; padding:8px; box-shadow:0 1px 5px #20262b20; z-index:1; display:grid; gap:4px; }
    .layer-options strong { margin:4px 4px 1px; color:#565d60; font-size:.65rem; letter-spacing:.04em; text-transform:uppercase; }
    .basemap-options { display:grid; grid-template-columns:repeat(3,1fr); gap:3px; }
    .basemap-options button, .map-actions button { background:#fff; color:inherit; border:0; border-radius:4px; }
    .basemap-options button { min-height:34px; font-size:.72rem; }
    .basemap-options button[aria-pressed=true] { background:#fff2bf; font-weight:750; }
    .layer-options label { display:flex; align-items:center; gap:8px; min-height:34px; padding:0 4px; font-size:.75rem; }
    .layer-options input { accent-color:#d3a900; }
    .layer-options small { margin-left:auto; color:#697176; font-size:.61rem; }
    .layer-options label:has(input:disabled) { color:#697176; }
    .terrain-toggle { min-width:42px; height:42px; border:1px solid #d4d9d8; border-radius:6px; background:#fff; color:inherit; font-size:.78rem; font-weight:750; box-shadow:0 1px 5px #20262b20; }
    .terrain-toggle[aria-pressed=true] { background:#20262b; color:#fff; }
    .terrain-toggle:disabled { opacity:.52; }
    .map-actions { position:absolute; z-index:2; right:12px; bottom:16px; display:grid; overflow:hidden; color:#26343b; }
    .map-actions button { display:grid; place-items:center; min-width:42px; min-height:40px; padding:4px; }
    .map-actions button + button { border-top:1px solid #e1e5e4; border-radius:0; }
    .map-actions button:hover, .layer-control summary:hover { background:#eef2f1; }
    .map-actions svg, .layer-control svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
    .full-height { height:100%; display:flex; flex-direction:column; border:0; border-radius:0; }
    .full-height .map-surface { flex:1; min-height:0; height:auto; }
    .map-surface { position:relative; height:clamp(400px, 65vh, 960px); background:#edf0eb; }
    .canvas { position:absolute; inset:0; }
    .canvas.inactive { visibility:hidden; }
    .schematic { display:none; position:absolute; inset:0; overflow:auto; padding:70px 24px 24px; background:#f6f7f5; }
    .schematic.visible { display:block; }
    .schematic-route { --route-color:#245797; min-height:140px; margin-bottom:20px; border:1px solid #dddfdc; border-radius:6px; background:#fff; }
    .schematic-route header { display:flex; align-items:center; gap:10px; min-height:40px; padding:0 14px; border-bottom:1px solid #eceeeb; }
    .schematic-route header strong { font-size:.8rem; }
    .schematic-route header span { color:#565d60; font-size:.73rem; }
    .schematic-route.comparison { opacity:.88; }
    .schematic-stops { display:flex; align-items:flex-start; gap:0; overflow:auto; margin:0; padding:18px 14px 12px; list-style:none; scrollbar-width:thin; }
    .schematic-stops li { position:relative; flex:0 0 116px; min-width:0; }
    .schematic-stops li:not(:last-child)::after { content:''; position:absolute; z-index:0; top:10px; left:20px; right:-2px; height:4px; border-radius:3px; background:var(--route-color); }
    .schematic-arrow { position:absolute; z-index:1; top:3px; right:-3px; width:17px; height:17px; padding:1px; color:var(--route-color); background:#fff; stroke-width:2.4; }
    .schematic-stops button { position:relative; z-index:1; display:grid; justify-items:start; gap:6px; width:100%; min-height:84px; padding:0; border:0; background:transparent; color:#20262b; text-align:left; font:inherit; cursor:pointer; }
    .schematic-node { display:grid; place-items:center; width:22px; height:22px; border:2px solid var(--route-color); border-radius:50%; background:#fff; }
    .schematic-node.terminal { border:0; border-radius:0; color:var(--route-color); background:transparent; }
    .schematic-node svg { width:21px; height:21px; fill:#fff; stroke-width:2.4; }
    .schematic-node i { width:7px; height:7px; border-radius:50%; background:var(--route-color); }
    .schematic-stop-name { width:102px; font-size:.69rem; line-height:1.35; }
    .schematic-stops small { color:#565d60; font-size:.6rem; }
    .schematic-stops button.selected .schematic-node { background:#f5c400; box-shadow:0 0 0 3px #fff0ad; }
    .schematic-empty { padding:14px; color:#565d60; font-size:.77rem; }
    figcaption, p { margin:0; padding:7px 10px; font-size:.72rem; color:#455149; }
    figcaption { display:flex; flex-wrap:wrap; gap:5px 14px; }
    figure:fullscreen { display:flex; flex-direction:column; border:0; border-radius:0; }
    figure:fullscreen .map-surface { flex:1; height:auto; }
    .marker-key { display:inline-flex; align-items:center; gap:5px; }
    .marker-key i { width:9px; height:9px; border:2px solid #26343b; border-radius:50%; }
    .marker-key .stop-key { background:#fff; }
    .marker-key svg { width:13px; height:13px; margin-left:7px; color:#26343b; stroke-width:2; }
    :focus-visible { outline:2px solid #286395; outline-offset:2px; }
    .imagery-logo { position: absolute; left: 10px; bottom: 30px; }
    .imagery-logo img { display: block; width: 84px; }
    a { color: inherit; margin-inline-start: auto; }
    @media (max-width: 720px) { .map-surface { height: clamp(320px, 54vh, 540px); } }
  `],
})
export class RouteMapComponent {
  readonly routes = input<MapRoute[]>([]);
  readonly fullHeight = input(false);
  readonly animateVehicles = input(false);
  readonly manualPan = output<void>();
  readonly vehicles = input<MapVehicle[]>([]);
  readonly selectVehicle = output<string>();
  readonly selectedVehicleId = input('');
  readonly followVehicle = input<MapVehicle>();
  readonly activeKey = input<string>();
  readonly selected = input(0);
  readonly selectStop = output<MapStop>();
  readonly focusedStop = input<MapStop>();
  readonly satelliteStyleUrl = input<string>();
  readonly terrainUrl = input<string>();
  readonly layer = signal<'streets' | 'contrast' | 'satellite'>('streets');
  readonly representation = signal<'map' | 'schematic'>('map');
  readonly showRoutes = signal(true);
  readonly showStops = signal(true);
  readonly showTerminals = signal(true);
  readonly showDirection = signal(true);
  readonly showComparisons = signal(true);
  readonly showBuildings = signal(false);
  readonly buildingsAvailable = signal(false);
  readonly terrainEnabled = signal(false);
  private appliedLayer: 'streets' | 'contrast' | 'satellite' = 'streets';
  changeLayer(layer: 'streets' | 'contrast' | 'satellite', menu: HTMLDetailsElement) {
    this.layer.set(layer);
    menu.open = false;
    menu.querySelector('summary')?.focus();
  }
  toggleTerrain() { this.terrainEnabled.update(enabled => !enabled); }

  setRepresentation(value: 'map' | 'schematic') {
    this.representation.set(value);
    requestAnimationFrame(() => this.ready()?.resize());
  }

  toggleLayer(layer: 'routes' | 'stops' | 'terminals' | 'direction' | 'comparisons' | 'buildings', enabled: boolean) {
    const state = {
      routes: this.showRoutes, stops: this.showStops, terminals: this.showTerminals,
      direction: this.showDirection, comparisons: this.showComparisons, buildings: this.showBuildings,
    }[layer];
    state.set(enabled);
    this.applyLayerVisibility(this.ready());
  }

  async toggleFullscreen(frame: HTMLElement) {
    try {
      if (document.fullscreenElement === frame) await document.exitFullscreen();
      else await frame.requestFullscreen();
    } catch { this.notice.set('Plein écran indisponible.'); }
  }
  private bounds?: [number, number, number, number];

  private duration() { return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 450; }

  zoom(delta: number) {
    const map = this.ready();
    if (map) map.easeTo({zoom: map.getZoom() + delta, duration: this.duration()});
  }

  north() { this.ready()?.easeTo({bearing: 0, pitch: 0, duration: this.duration()}); }

  fit() {
    if (this.bounds) this.ready()?.fitBounds(this.bounds, {padding: 44, maxZoom: 16, duration: this.duration()});
    else this.ready()?.easeTo({center: [-7.59, 33.57], zoom: 11, duration: this.duration()});
  }
  readonly hasMissingShape = (route: MapRoute) => !route.pattern.coordinates?.length;
  readonly notice = signal('');
  private readonly canvas = viewChild<ElementRef<HTMLDivElement>>('canvas');
  private readonly ready = signal<TransitMap | null>(null);

  constructor() {
    effect(onCleanup => {
      const element = this.canvas()?.nativeElement;
      if (!element) return;
      let disposed = false;
      let map: TransitMap | undefined;
      let stopResize: (() => void) | undefined;
      this.ready.set(null);
      this.notice.set('');
      onCleanup(() => { disposed = true; stopResize?.(); map?.remove(); });
      void import('maplibre-gl').then(lib => {
        if (disposed) return;
        lib.setWorkerUrl(new URL('map-assets/maplibre-gl-worker.mjs', document.baseURI).href);
        const view = new lib.Map({
          container: element, center: [-7.59, 33.57], zoom: 11,
          attributionControl: false, scrollZoom: true,
          style: this.streetStyle(),
        });
        map = view;
        view.addControl(new lib.ScaleControl({maxWidth:75,unit:'metric'}), 'bottom-left');
        const resize = new ResizeObserver(() => view.resize());
        resize.observe(element);
        stopResize = () => resize.disconnect();
        view.on('error', event => {
          const source = 'sourceId' in event ? event.sourceId : undefined;
          if (this.layer() === 'satellite') {
            this.layer.set('streets');
            this.terrainEnabled.set(false);
            this.notice.set('Imagerie satellite indisponible. Le plan reste affiché.');
          } else if (source === 'terrain') {
            this.terrainEnabled.set(false);
            this.notice.set('Relief 3D indisponible. La carte reste affichée en 2D.');
          } else {
            this.notice.set(source === 'streets' ? 'Fond de carte indisponible ou incomplet.' : 'Le tracé ne peut pas être affiché.');
          }
        });
        view.on('sourcedata', event => {
          if (event.sourceId === 'streets' && event.tile && event.sourceDataType === 'content' &&
              this.notice() === 'Fond de carte indisponible ou incomplet.') this.notice.set('');
        });
        view.on('style.load', () => {
          this.addTransportLayers(view);
          this.detectBuildingData(view);
          this.applyTerrain(view);
          void this.addMapIcons(view).then(() => { if (!disposed) { this.applyLayerVisibility(view); this.ready.set(view); } });
        });
        let lastClick = '';
        const hits = (x: number, y: number) => {
          if (!view.getLayer('stops')) return [];
          const queried = view.queryRenderedFeatures([[x - 10, y - 10], [x + 10, y + 10]], {layers: ['stop-hit-area', 'stops', 'terminals']});
          const stops = new Map<string, MapStop>();
          for (const feature of queried) {
            const {key, index} = feature.properties;
            const route = this.routes().find(route => route.key === key);
            if (route) stops.set(key + ':' + index, {route, index});
          }
          return [...stops.entries()];
        };
        const vehicleAt = (x: number, y: number) => view.getLayer('vehicles')
          ? view.queryRenderedFeatures([[x - 6, y - 6], [x + 6, y + 6]], {layers: ['vehicles']})[0]?.properties['id'] : undefined;
        view.on('mousemove', event => {
          const candidates = hits(event.point.x, event.point.y);
          view.getCanvas().style.cursor = candidates.length || vehicleAt(event.point.x, event.point.y) ? 'pointer' : '';
        });
        view.on('dragstart', () => this.manualPan.emit());
        view.on('movestart', event => {
          if ('originalEvent' in event && event.originalEvent) this.manualPan.emit();
        });
        view.on('click', event => {
          const vehicle = vehicleAt(event.point.x, event.point.y);
          if (vehicle) { this.selectVehicle.emit(vehicle); return; }
          const matches = hits(event.point.x, event.point.y);
          if (!matches.length) return;
          const index = matches.findIndex(([key]) => key === lastClick);
          const [key, stop] = matches[(index + 1) % matches.length];
          lastClick = key;
          this.selectStop.emit(stop);
        });
      }).catch(() => { if (!disposed) this.notice.set('Carte indisponible sur cet appareil.'); });
    });
    let fittedPatterns = '';
    effect(() => {
      const map = this.ready();
      const routes = this.routes();
      if (!map) return;
      const stops = routes.flatMap(route => route.pattern.stops.flatMap((stop, index) =>
        stop.lon == null || stop.lat == null ? [] : [{
          type: 'Feature' as const, properties: {key:route.key, index, color:route.color, primary:route.key === (this.activeKey() || routes[0]?.key), terminal: index === 0 ? 'start' : index === route.pattern.stops.length - 1 ? 'end' : false},
          geometry: {type: 'Point' as const, coordinates: [stop.lon, stop.lat]},
        }]));
      const endpoints = routes.flatMap(({key, pattern, color}) => {
        const first = pattern.stops[0];
        const last = pattern.stops.at(-1);
        const start = pattern.coordinates?.[0] ?? (first?.lon != null && first.lat != null ? [first.lon, first.lat] : undefined);
        const end = pattern.coordinates?.at(-1) ?? (last?.lon != null && last.lat != null ? [last.lon, last.lat] : undefined);
        return [
          ...(start ? [{type:'Feature' as const, properties:{key,color,index:0,primary:key === (this.activeKey() || routes[0]?.key),terminal:'start'}, geometry:{type:'Point' as const,coordinates:start}}] : []),
          ...(end ? [{type:'Feature' as const, properties:{key,color,index:pattern.stops.length - 1,primary:key === (this.activeKey() || routes[0]?.key),terminal:'end'}, geometry:{type:'Point' as const,coordinates:end}}] : []),
        ];
      });
      const paths = routes.flatMap(route => {
        const coordinates = route.pattern.coordinates;
        if (!coordinates || coordinates.length < 2) return [];
        return [{
          type: 'Feature' as const,
          properties: {color: route.color, primary: route.key === (this.activeKey() || routes[0]?.key)},
          geometry: {type: 'LineString' as const, coordinates},
        }];
      });
      map.getSource<GeoJSONSource>('stops')?.setData({type: 'FeatureCollection', features: stops});
      map.getSource<GeoJSONSource>('endpoints')?.setData({type:'FeatureCollection',features:endpoints});
      map.getSource<GeoJSONSource>('route')?.setData({type: 'FeatureCollection', features: paths});
      this.applyLayerVisibility(map);
      const nextPatterns = [...new Set(routes.map(route => route.key))].sort().join('|');
      if (!nextPatterns || fittedPatterns === nextPatterns) return;
      fittedPatterns = nextPatterns;
      const points = [...paths.flatMap(path => path.geometry.coordinates), ...stops.map(stop => stop.geometry.coordinates)];
      if (!points.length) return;
      const [lon, lat] = points[0];
      const bounds: [number, number, number, number] = [lon, lat, lon, lat];
      for (const [x, y] of points) {
        bounds[0] = Math.min(bounds[0], x);
        bounds[1] = Math.min(bounds[1], y);
        bounds[2] = Math.max(bounds[2], x);
        bounds[3] = Math.max(bounds[3], y);
      }
      this.bounds = bounds;
      this.fit();
    });
    let previous = new Map<string, MapVehicle>();
    effect(onCleanup => {
      const source = this.ready()?.getSource<GeoJSONSource>('vehicles');
      const vehicles = this.vehicles();
      const animate = this.animateVehicles() && !matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (!source) return;
      const starts = previous;
      previous = new Map(vehicles.map(vehicle => [vehicle.id, vehicle]));
      const frames = vehicles.map(vehicle => {
        const old = starts.get(vehicle.id);
        const gap = (vehicle.observedMs ?? 0) - (old?.observedMs ?? 0);
        // Animate only a short transition between two actual observations for the same trip.
        const nearby = old && Math.hypot((vehicle.lon - old.lon) * .83, vehicle.lat - old.lat) < .002;
        const start = animate && nearby && old.tripId === vehicle.tripId && gap > 0 && gap <= 15000
          && !old.stale && !vehicle.stale ? old : vehicle;
        return { vehicle, start };
      });
      let frame = 0;
      const started = performance.now();
      const draw = (time: number) => {
        const progress = Math.min(1, Math.max(0, (time - started) / 220));
        const easing = 1 - (1 - progress) ** 2;
        source.setData({type:'FeatureCollection', features: frames.map(({vehicle, start}) => ({
          type: 'Feature', properties: {id: vehicle.id, stale: Boolean(vehicle.stale)},
          geometry: {type:'Point', coordinates: [
            start.lon + (vehicle.lon - start.lon) * easing, start.lat + (vehicle.lat - start.lat) * easing,
          ]},
        }))});
        if (progress < 1) frame = requestAnimationFrame(draw);
      };
      draw(frames.some(({vehicle, start}) => vehicle !== start) ? started : started + 220);
      onCleanup(() => cancelAnimationFrame(frame));
    });
    effect(() => {
      const id = this.selectedVehicleId();
      const map = this.ready();
      if (map?.getLayer('vehicle-selected')) map.setFilter('vehicle-selected', ['==',['get','id'],id]);
    });
    effect(() => {
      const vehicle = this.followVehicle();
      const map = this.ready();
      if (vehicle && map) map.easeTo({center:[vehicle.lon, vehicle.lat], zoom: Math.max(14, map.getZoom()), duration:this.duration()});
    });
    effect(() => {
      const map = this.ready();
      const layer = this.layer();
      if (!map) return;
      const satellite = layer === 'satellite';
      if (satellite !== (this.appliedLayer === 'satellite')) {
        this.appliedLayer = layer;
        this.ready.set(null);
        if (satellite) {
          const url = this.satelliteStyleUrl();
          if (!url) { this.layer.set('streets'); return; }
          map.setStyle(url, {diff: false});
        } else {
          map.setStyle(this.streetStyle(), {diff: false});
        }
        return;
      }
      this.appliedLayer = layer;
      if (!satellite && map.getLayer('streets')) {
        const contrast = layer === 'contrast';
        map.setPaintProperty('streets', 'raster-saturation', contrast ? -1 : -.25);
        map.setPaintProperty('streets', 'raster-opacity', contrast ? .79 : .91);
        map.setPaintProperty('streets', 'raster-brightness-min', contrast ? .13 : .04);
      }
    });
    effect(() => {
      const map = this.ready();
      const enabled = this.terrainEnabled();
      if (map) this.applyTerrain(map, enabled);
    });
    effect(() => {
      const map = this.ready();
      const mode = this.representation();
      if (map) requestAnimationFrame(() => map.resize());
    });
    effect(() => {
      const map = this.ready();
      const stop = this.focusedStop();
      const position = stop?.route.pattern.stops[stop.index];
      if (map && position?.lon != null && position.lat != null) {
        map.easeTo({center: [position.lon, position.lat], zoom: Math.max(16, map.getZoom()), duration: this.duration()});
      }
    });
    effect(() => {
      const map = this.ready();
      const stop = this.focusedStop();
      const index = stop?.index ?? this.selected();
      const key = stop?.route.key ?? this.activeKey() ?? '';
      if (map?.getLayer('chosen')) map.setFilter('chosen', ['all', ['==',['get','key'],key], ['==',['get','index'],index]]);
    });
  }

  private streetStyle() {
    return {version: 8 as const, sources: {
      streets: {type: 'raster' as const, tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19},
    }, layers: [
      {id:'paper',type:'background' as const,paint:{'background-color':'#eef0ea'}},
      {id:'streets',type:'raster' as const,source:'streets',paint:{'raster-saturation':-.8,'raster-opacity':.68}},
    ]};
  }

  private addTransportLayers(map: TransitMap) {
    if (!map.getSource('route')) map.addSource('route', {type:'geojson',data:{type:'FeatureCollection',features:[]}});
    if (!map.getSource('stops')) map.addSource('stops', {type:'geojson',data:{type:'FeatureCollection',features:[]}});
    if (!map.getSource('endpoints')) map.addSource('endpoints', {type:'geojson',data:{type:'FeatureCollection',features:[]}});
    if (!map.getSource('vehicles')) map.addSource('vehicles', {type:'geojson',data:{type:'FeatureCollection',features:[]}});
    const firstLabel = map.getStyle().layers?.find(layer => layer.type === 'symbol')?.id;
    const add = (id: string, layer: Parameters<TransitMap['addLayer']>[0]) => {
      if (!map.getLayer(id)) map.addLayer(layer, firstLabel);
    };
    add('casing',{id:'casing',type:'line',source:'route',filter:['==',['get','primary'],true],layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#fff','line-width':7}});
    add('route',{id:'route',type:'line',source:'route',filter:['==',['get','primary'],true],layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-width':4}});
    add('stops',{id:'stops',type:'circle',source:'stops',filter:['all',['==',['get','terminal'],false],['==',['get','primary'],true]],paint:{
      'circle-radius':['interpolate',['linear'],['zoom'],10,2.6,15,5],
      'circle-color':'#fff','circle-stroke-width':1.6,'circle-stroke-color':['get','color']}});
    add('terminals',{id:'terminals',type:'symbol',source:'endpoints',filter:['==',['get','primary'],true],layout:{
      'icon-image':['case',['==',['get','terminal'],'start'],'terminal-start','terminal-end'],
      'icon-size':['interpolate',['linear'],['zoom'],9,.98,12,1.12,15,1.3,18,1.48],
      'icon-anchor':'bottom','icon-allow-overlap':true,'icon-ignore-placement':true,
    },paint:{'icon-color':['get','color'],'icon-halo-color':'#fff','icon-halo-width':1.5}});
    add('stop-hit-area',{id:'stop-hit-area',type:'circle',source:'stops',filter:['all',['==',['get','terminal'],false],['==',['get','primary'],true]],paint:{
      'circle-radius':['interpolate',['linear'],['zoom'],10,2.6,15,5],
      'circle-color':'#fff','circle-opacity':0,'circle-stroke-width':0}});
    add('direction-arrows',{id:'direction-arrows',type:'symbol',source:'route',filter:['==',['get','primary'],true],layout:{
      'symbol-placement':'line','symbol-spacing':175,'icon-image':'direction-arrow',
      'icon-size':['interpolate',['linear'],['zoom'],9,.45,12,.68,15,.9,18,1.05],
      'icon-rotation-alignment':'map','icon-allow-overlap':true,'icon-ignore-placement':true,
    },paint:{'icon-color':['get','color'],'icon-halo-color':'#fff','icon-halo-width':1.6}});
    add('vehicle-selected',{id:'vehicle-selected',type:'circle',source:'vehicles',filter:['==',['get','id'],''],
      paint:{'circle-radius':12,'circle-color':'#ffcf3c','circle-opacity':.65}});
    add('vehicles',{id:'vehicles',type:'symbol',source:'vehicles',
      layout:{'icon-image':'vehicle','icon-allow-overlap':true,'icon-ignore-placement':true},
      paint:{'icon-opacity':['case',['==',['get','stale'],true],.45,1]}});
    add('chosen',{id:'chosen',type:'circle',source:'stops',filter:['==',['get','index'],-1],paint:{
      'circle-radius':['interpolate',['linear'],['zoom'],10,5,16,7],
      'circle-color':'#f5c400','circle-stroke-width':2,'circle-stroke-color':'#20262b'}});
  }

  private applyLayerVisibility(map: TransitMap | null) {
    if (!map?.isStyleLoaded()) return;
    const primary = ['==',['get','primary'],true] as never;
    const comparison = ['==',['get','primary'],false] as never;
    const routeFilter = this.showRoutes() && this.showComparisons() ? ['has','primary'] as never
      : this.showRoutes() ? primary : this.showComparisons() ? comparison : ['==',['get','primary'],'none'] as never;
    const set = (id: string, visible: boolean) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible ? 'visible' : 'none');
    };
    for (const id of ['casing','route']) if (map.getLayer(id)) map.setFilter(id, routeFilter);
    for (const id of ['stops','stop-hit-area']) {
      if (!map.getLayer(id)) continue;
      map.setFilter(id, ['all',['==',['get','terminal'],false],routeFilter] as never);
      set(id, this.showStops());
    }
    if (map.getLayer('terminals')) map.setFilter('terminals', routeFilter);
    set('casing', this.showRoutes() || this.showComparisons());
    set('route', this.showRoutes() || this.showComparisons());
    set('terminals', this.showTerminals());
    set('direction-arrows', this.showDirection());
    if (map.getLayer('direction-arrows')) map.setFilter('direction-arrows', routeFilter);
    set('building-3d', this.showBuildings() && this.buildingsAvailable());
  }

  private detectBuildingData(map: TransitMap) {
    this.buildingsAvailable.set(false);
    const style = map.getStyle();
    const source = style.sources?.['maptiler_planet'];
    const hasBuildings = !!source && source.type === 'vector' && style.layers?.some(layer =>
      (layer as {source?: string; 'source-layer'?: string}).source === 'maptiler_planet' &&
      (layer as {'source-layer'?: string})['source-layer'] === 'building');
    if (!hasBuildings) return;
    const before = style.layers?.find(layer => layer.type === 'symbol')?.id;
    if (!map.getLayer('building-3d')) map.addLayer({
      id:'building-3d', type:'fill-extrusion', source:'maptiler_planet', 'source-layer':'building', minzoom:15,
      filter:['has','height'], paint:{
        'fill-extrusion-color':'#b7aa8f', 'fill-extrusion-height':['get','height'],
        'fill-extrusion-base':['coalesce',['get','render_min_height'],0], 'fill-extrusion-opacity':.62,
      },
    }, before);
    this.buildingsAvailable.set(true);
    this.applyLayerVisibility(map);
  }

  private applyTerrain(map: TransitMap, enabled = this.terrainEnabled()) {
    if (!enabled) {
      map.setTerrain(null);
      if (map.getPitch() > 0) map.easeTo({pitch:0,duration:this.duration()});
      return;
    }
    const url = this.terrainUrl();
    if (!url) return;
    if (!map.getSource('terrain')) map.addSource('terrain',{type:'raster-dem',url,tileSize:512,maxzoom:14});
    map.setTerrain({source:'terrain',exaggeration:1});
    map.easeTo({pitch:55,duration:this.duration()});
  }

  private async addMapIcons(map: TransitMap) {
    const icons: [string, LucideIconData][] = [
      ['terminal-start', LucideMapPin.icon], ['terminal-end', LucideMapPinCheck.icon],
      ['direction-arrow', LucideArrowRight.icon], ['vehicle', LucideBusFront.icon],
    ];
    await Promise.all(icons.map(async ([name, icon]) => {
      const content = icon.node.map(([tag, attributes]) => `<${tag} ${Object.entries(attributes).filter(([key]) => key !== 'key').map(([key, value]) => `${key}="${value}"`).join(' ')}/>`).join('');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#20262b" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`;
      const image = new Image();
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await image.decode();
      if (!map.hasImage(name)) map.addImage(name, image, {pixelRatio: 2, sdf: name !== 'vehicle'});
    }));
  }
}
