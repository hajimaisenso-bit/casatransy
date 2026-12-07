import { Component, ElementRef, effect, input, output, signal, viewChild } from '@angular/core';
import type { Map as TransitMap, GeoJSONSource } from 'maplibre-gl';
import { MapRoute, MapStop, MapVehicle } from './catalogue.models';

@Component({
  selector: 'app-route-map',
  standalone: true,
  template: `<figure #frame>
    <div class="map-surface"><div #canvas class="canvas" aria-label="Carte du réseau"></div>
      <details #layers class="layer-control">
        <summary aria-label="Fond de carte" title="Fond de carte">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 9 5-9 5-9-5 9-5Zm9 9-9 5-9-5m18 4-9 5-9-5"/></svg>
        </summary>
        <div class="layer-options" role="group" aria-label="Fonds de carte">
          <button type="button" [attr.aria-pressed]="layer() === 'streets'" (click)="changeLayer('streets', layers)">Plan</button>
          <button type="button" [attr.aria-pressed]="layer() === 'contrast'" (click)="changeLayer('contrast', layers)">Contraste</button>
          @if (satelliteUrl()) {
            <button type="button" [attr.aria-pressed]="layer() === 'satellite'" (click)="changeLayer('satellite', layers)">Satellite</button>
          }
        </div>
      </details>
      <div class="map-actions" role="group" aria-label="Commandes de la carte">
        <button type="button" title="Zoom arrière" aria-label="Zoom arrière" (click)="zoom(-1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg>
        </button>
        <button type="button" title="Zoom avant" aria-label="Zoom avant" (click)="zoom(1)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M12 5v14"/></svg>
        </button>
        <button type="button" title="Recentrer" aria-label="Recentrer" (click)="fit()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/></svg>
        </button>
        <button type="button" title="Plein écran" aria-label="Plein écran" (click)="toggleFullscreen(frame)">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/></svg>
        </button>
      </div>
      @if (layer() === 'satellite') {
        <a class="imagery-logo" href="https://www.maptiler.com"><img src="https://api.maptiler.com/resources/logo.svg" alt="MapTiler"></a>
      }
    </div>
    <figcaption>@if (routes().length) { <span class="marker-key"><i></i> Arrêt <i class="terminal-key"></i> Terminus</span> }
      @if (routes().some(hasMissingShape)) { <span>Tracé indisponible pour certaines lignes affichées</span> }
      @if (layer() === 'satellite') { <a href="https://www.maptiler.com/copyright/">© MapTiler</a> }
      <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>
    </figcaption>
    @if (notice()) {<p role="status">{{ notice() }}</p>}
  </figure>`,
  styles: [`
    :host { min-width: 0; display: block; }
    figure { margin:0; border:1px solid #d4d9d8; border-radius:8px; overflow:hidden; background:#fff; }
    .layer-control, .map-actions { position:absolute; right:12px; color:#26343b; }
    .layer-control { top:12px; }
    .layer-control summary, .map-actions { background:#fff; border:1px solid #d4d9d8; border-radius:6px; box-shadow:0 1px 5px #20262b20; }
    .layer-control summary { cursor:pointer; list-style:none; display:grid; place-items:center; width:42px; height:42px; }
    .layer-control summary::-webkit-details-marker { display:none; }
    .layer-options { position:absolute; right:0; top:48px; min-width:128px; background:#fff; border:1px solid #d4d9d8; border-radius:6px; padding:4px; box-shadow:0 1px 5px #20262b20; z-index:1; }
    .layer-options button, .map-actions button { background:#fff; color:inherit; border:0; border-radius:4px; }
    .layer-options button { display:block; width:100%; text-align:left; font-size:.78rem; padding:4px 8px; min-height:38px; }
    .layer-options button[aria-pressed=true] { background:#fff2bf; font-weight:750; }
    .map-actions { bottom:16px; display:grid; overflow:hidden; }
    .map-actions button { display:grid; place-items:center; min-width:42px; min-height:40px; padding:4px; }
    .map-actions button + button { border-top:1px solid #e1e5e4; border-radius:0; }
    .map-actions button:hover, .layer-control summary:hover { background:#eef2f1; }
    .map-actions svg, .layer-control svg { width:19px; height:19px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
    .map-surface { position:relative; height:clamp(400px, 65vh, 960px); background:#edf0eb; }
    .canvas { position:absolute; inset:0; }
    figcaption, p { margin:0; padding:7px 10px; font-size:.72rem; color:#455149; }
    figcaption { display:flex; flex-wrap:wrap; gap:5px 14px; }
    figure:fullscreen { display:flex; flex-direction:column; border:0; border-radius:0; }
    figure:fullscreen .map-surface { flex:1; height:auto; }
    .marker-key { display:inline-flex; align-items:center; gap:5px; }
    .marker-key i { width:9px; height:9px; border:2px solid #26343b; border-radius:50%; }
    .marker-key .terminal-key { margin-left:6px; border:0; background:#26343b; border-radius:1px; transform:rotate(45deg); }
    .imagery-logo { position: absolute; left: 10px; bottom: 30px; }
    .imagery-logo img { display: block; width: 84px; }
    a { color: inherit; margin-inline-start: auto; }
    @media (max-width: 720px) { .map-surface { height: clamp(320px, 54vh, 540px); } }
  `],
})
export class RouteMapComponent {
  readonly routes = input<MapRoute[]>([]);
  readonly vehicles = input<MapVehicle[]>([]);
  readonly selectVehicle = output<string>();
  readonly selectedVehicleId = input('');
  readonly followVehicle = input<MapVehicle>();
  readonly activeKey = input<string>();
  readonly selected = input(0);
  readonly selectStop = output<MapStop>();
  readonly focusedStop = input<MapStop>();
  readonly satelliteUrl = input<string>();
  readonly layer = signal<'streets' | 'contrast' | 'satellite'>('streets');
  changeLayer(layer: 'streets' | 'contrast' | 'satellite', menu: HTMLDetailsElement) {
    this.layer.set(layer);
    menu.open = false;
    menu.querySelector('summary')?.focus();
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
          attributionControl: false, scrollZoom: false,
          style: {version: 8, sources: {
            streets: {type: 'raster', tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 19},
            route: {type: 'geojson', data: {type:'FeatureCollection', features:[]}},
            stops: {type: 'geojson', data: {type:'FeatureCollection', features:[]}},
            vehicles: {type: 'geojson', data: {type:'FeatureCollection', features:[]}},
          }, layers: [
            {id:'paper',type:'background',paint:{'background-color':'#eef0ea'}},
            {id:'streets',type:'raster',source:'streets',paint:{'raster-saturation':-.8,'raster-opacity':.68}},
            {id:'casing',type:'line',source:'route',
              layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':'#fff','line-width':7}},
            {id:'route',type:'line',source:'route',
              layout:{'line-join':'round','line-cap':'round'},paint:{'line-color':['get','color'],'line-width':4}},
            {id:'stops',type:'circle',source:'stops',paint:{
              'circle-radius':['interpolate',['linear'],['zoom'],10,2.6,15,5],
              'circle-color':'#fff','circle-stroke-width':1.6,'circle-stroke-color':['get','color']}},
            {id:'terminals',type:'symbol',source:'stops',filter:['get','terminal'],
              layout:{'icon-image':'terminal','icon-allow-overlap':true,'icon-ignore-placement':true}},
            {id:'vehicle-selected',type:'circle',source:'vehicles',filter:['==',['get','id'],''],
              paint:{'circle-radius':12,'circle-color':'#ffcf3c','circle-opacity':.65}},
            {id:'vehicles',type:'symbol',source:'vehicles',
              layout:{'icon-image':'vehicle','icon-allow-overlap':true,'icon-ignore-placement':true}},
            {id:'chosen',type:'circle',source:'stops',filter:['==',['get','index'],-1],
              paint:{'circle-radius':8,'circle-color':'#f5c400','circle-stroke-width':3,'circle-stroke-color':'#20262b'}},
          ]},
        });
        map = view;
        view.addControl(new lib.ScaleControl({maxWidth:75,unit:'metric'}), 'bottom-left');
        const resize = new ResizeObserver(() => view.resize());
        resize.observe(element);
        stopResize = () => resize.disconnect();
        view.on('error', event => {
          const source = 'sourceId' in event ? event.sourceId : undefined;
          if (source === 'satellite') {
            this.layer.set('streets');
            this.notice.set('Imagerie satellite indisponible. Le plan reste affiché.');
          } else {
            this.notice.set(source === 'streets' ? 'Fond de carte indisponible ou incomplet.' : 'Le tracé ne peut pas être affiché.');
          }
        });
        view.on('sourcedata', event => {
          if (event.sourceId === 'streets' && event.tile && event.sourceDataType === 'content' &&
              this.notice() === 'Fond de carte indisponible ou incomplet.') this.notice.set('');
        });
        view.on('style.load', () => {
          this.addMapIcons(view);
          if (!disposed) this.ready.set(view);
        });
        let lastClick = '';
        const hits = (x: number, y: number) => {
          if (!view.getLayer('stops')) return [];
          const queried = view.queryRenderedFeatures([[x - 8, y - 8], [x + 8, y + 8]], {layers: ['stops']});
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
    let fittedLines = '';
    effect(() => {
      const map = this.ready();
      const routes = this.routes();
      if (!map) return;
      const stops = routes.flatMap(({key, pattern, color}) => pattern.stops.flatMap((stop, index) =>
        stop.lon == null || stop.lat == null ? [] : [{
          type: 'Feature' as const, properties: {key, index, color, terminal: index === 0 || index === pattern.stops.length - 1},
          geometry: {type: 'Point' as const, coordinates: [stop.lon, stop.lat]},
        }]));
      const paths = routes.flatMap(route => {
        const coordinates = route.pattern.coordinates;
        if (!coordinates || coordinates.length < 2) return [];
        return [{
          type: 'Feature' as const,
          properties: {color: route.color},
          geometry: {type: 'LineString' as const, coordinates},
        }];
      });
      map.getSource<GeoJSONSource>('stops')?.setData({type: 'FeatureCollection', features: stops});
      map.getSource<GeoJSONSource>('route')?.setData({type: 'FeatureCollection', features: paths});
      const nextLines = [...new Set(routes.map(route => route.line.id))].sort().join('|');
      if (!nextLines || fittedLines === nextLines) return;
      fittedLines = nextLines;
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
    effect(() => {
      const map = this.ready();
      const vehicles = this.vehicles();
      map?.getSource<GeoJSONSource>('vehicles')?.setData({type:'FeatureCollection', features: vehicles.map(vehicle => ({
        type: 'Feature', properties: {id: vehicle.id},
        geometry: {type:'Point', coordinates: [vehicle.lon, vehicle.lat]},
      }))});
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
      const url = this.satelliteUrl();
      const layer = this.layer();
      const enabled = layer === 'satellite' && !!url;
      if (!map) return;
      const contrast = layer === 'contrast';
      map.setPaintProperty('streets', 'raster-saturation', contrast ? -1 : -.25);
      map.setPaintProperty('streets', 'raster-opacity', contrast ? .79 : .91);
      map.setPaintProperty('streets', 'raster-brightness-min', contrast ? .13 : .04);
      if (enabled && url && !map.getSource('satellite')) {
        map.addSource('satellite', {type: 'raster', url, tileSize: 256});
        map.addLayer({id:'satellite',type:'raster',source:'satellite'}, 'casing');
      }
      if (map.getLayer('satellite')) map.setLayoutProperty('satellite', 'visibility', enabled ? 'visible' : 'none');
      map.setLayoutProperty('streets', 'visibility', enabled ? 'none' : 'visible');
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

  private addMapIcons(map: TransitMap) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 28;
    const context = canvas.getContext('2d');
    if (!context) return;
    context.fillStyle = '#20262b';
    context.beginPath();
    context.moveTo(14, 2);
    context.lineTo(26, 14);
    context.lineTo(14, 26);
    context.lineTo(2, 14);
    context.closePath();
    context.fill();
    context.strokeStyle = '#fff';
    context.lineWidth = 3;
    context.stroke();
    context.fillStyle = '#f5c400';
    context.beginPath();
    context.arc(14, 14, 3, 0, Math.PI * 2);
    context.fill();
    map.addImage('terminal', context.getImageData(0, 0, 28, 28), {pixelRatio: 2});
    context.clearRect(0, 0, 28, 28);
    context.fillStyle = '#26343b';
    context.beginPath();
    context.roundRect(2, 2, 24, 24, 6);
    context.fill();
    context.stroke();
    context.fillStyle = '#ffcf3c';
    context.beginPath();
    context.roundRect(8, 7, 12, 13, 2);
    context.fill();
    context.fillRect(8, 20, 3, 2);
    context.fillRect(17, 20, 3, 2);
    context.fillStyle = '#26343b';
    context.fillRect(10, 9, 8, 5);
    map.addImage('vehicle', context.getImageData(0, 0, 28, 28), {pixelRatio: 2});
  }
}
