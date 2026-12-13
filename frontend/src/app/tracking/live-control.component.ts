import { Component, computed, DestroyRef, effect, ElementRef, HostListener, inject, input, linkedSignal, resource, signal, viewChild } from '@angular/core';
import { CatalogueLine, CataloguePattern, MapRoute, MapStop } from '../catalogue/catalogue.models';
import { RouteMapComponent } from '../catalogue/route-map.component';
import { ChoicePickerComponent } from '../shared/choice-picker.component';
import { LiveFleetService, LiveVehicle, staffRead, VehicleDetail } from './live-fleet.service';

const routesPalette = ['#244ca0', '#a62e59', '#11735d', '#7a4aa4', '#995200'];

@Component({
  selector: 'app-live-control',
  imports: [RouteMapComponent, ChoicePickerComponent],
  providers: [LiveFleetService],
  templateUrl: './live-control.component.html',
  styleUrl: './live-control.component.css',
})
export class LiveControlComponent {
  readonly satelliteStyleUrl = input<string>();
  readonly terrainUrl = input<string>();
  readonly networkAllowed = input(true);
  readonly fleet = inject(LiveFleetService);

  readonly query = signal('');
  readonly vehicleQuery = signal('');
  readonly listMode = signal<'lines' | 'vehicles'>('lines');
  readonly listOpen = signal(true);
  readonly inspectorOpen = signal(true);
  readonly following = signal(false);
  readonly chosenLine = signal('');
  readonly chosenVehicle = signal(this.vehicleFromUrl());
  readonly fullVehicle = signal(Boolean(this.chosenVehicle()));
  readonly stopSelection = signal<MapStop | undefined>(undefined);

  private readonly inspectorHeading = viewChild<ElementRef<HTMLElement>>('inspectorHeading');

  private readonly versions = resource({
    params: () => this.networkAllowed() && this.fleet.context() !== null ? true : undefined,
    loader: ({abortSignal}) => staffRead<{ id: string }[]>('network-versions?limit=100&offset=0', abortSignal),
  });
  readonly networkId = computed(() => this.fleet.context()?.networkVersionId
    ?? (this.versions.hasValue() ? this.versions.value()[0]?.id : undefined));

  private readonly directory = resource({
    params: () => this.networkAllowed() ? this.networkId() : undefined,
    loader: async ({params, abortSignal}) => {
      const lines: CatalogueLine[] = [];
      for (let offset = 0;; offset += 100) {
        const page = await staffRead<{ sourceRouteId: string; publicCode: string; name: string }[]>(
          'network-versions/' + params + '/lines?limit=100&offset=' + offset, abortSignal);
        lines.push(...page.map(line => ({ id: line.sourceRouteId, name: line.name, publicCode: line.publicCode, patterns: [] })));
        if (page.length < 100) {
          return lines.sort((a, b) => this.label(a).localeCompare(this.label(b), 'fr', {numeric: true}));
        }
      }
    },
  });

  readonly directoryState = computed(() => this.directory.error() || this.versions.error() ? 'error'
    : this.directory.isLoading() || this.versions.isLoading() ? 'loading' : 'ready');
  readonly coverage = computed(() => this.fleet.context()?.coverage ?? []);
  readonly coveredLines = computed(() => new Set(this.coverage().map(item => item.line)));
  readonly coveredLineEntries = computed(() => {
    if (!this.directory.hasValue()) return [];
    return this.directory.value().filter(line => this.coveredLines().has(line.id));
  });
  readonly selectedLine = computed(() => this.coveredLineEntries().find(line => line.id === this.chosenLine()));
  readonly visibleLines = computed(() => {
    const query = this.query().trim().toLocaleLowerCase('fr');
    return this.coveredLineEntries().filter(line =>
      (this.label(line) + ' ' + line.name).toLocaleLowerCase('fr').includes(query));
  });

  readonly vehicles = computed(() => this.fleet.snapshot()?.vehicles ?? []);
  readonly selectedVehicle = computed(() => this.vehicles().find(vehicle => vehicle.vehicleInstanceId === this.chosenVehicle()));
  readonly visibleVehicles = computed(() => {
    const query = this.vehicleQuery().trim().toLocaleLowerCase('fr');
    const selected = this.chosenLine();
    const pattern = this.selectedPattern();
    return this.vehicles().filter(vehicle =>
      (!selected || vehicle.line === selected) && (!pattern?.id || vehicle.patternId === pattern.id)
      && (vehicle.line + ' ' + vehicle.physicalBus).toLocaleLowerCase('fr').includes(query))
      .sort((a, b) => a.physicalBus.localeCompare(b.physicalBus));
  });

  private readonly variants = resource({
    params: () => this.networkId() && this.chosenLine() && this.networkAllowed()
      ? { network: this.networkId(), route: this.chosenLine() } : undefined,
    loader: ({params, abortSignal}) => staffRead<CataloguePattern[]>(
      'network-versions/' + params.network + '/patterns?' + new URLSearchParams({route: params.route}), abortSignal),
  });
  readonly patterns = computed(() => this.variants.hasValue() ? this.variants.value() : []);
  readonly variantsFailed = computed(() => Boolean(this.variants.error()));
  readonly patternLabels = computed(() => ['Tous les sens', ...this.patterns().map(pattern => {
    const destination = pattern.destination || pattern.stops.at(-1)?.name || 'Terminus';
    const supported = this.coverage().some(item => item.patternId === pattern.id);
    return destination + (supported ? ' · Simulation' : '');
  })]);
  readonly variantIndex = linkedSignal(() => {
    this.chosenLine();
    return 0;
  });
  readonly selectedPattern = computed(() => this.variantIndex() === 0 ? undefined : this.patterns()[this.variantIndex() - 1]);

  readonly displayRoutes = computed<MapRoute[]>(() => {
    const line = this.selectedLine();
    if (!line) return [];
    const chosen = this.selectedPattern();
    const patterns = this.patterns();
    const shown = chosen ? [chosen] : [patterns.find(pattern => pattern.coordinates?.length
      && this.coverage().some(coverage => coverage.patternId === pattern.id))
      ?? patterns.find(pattern => pattern.coordinates?.length) ?? patterns[0]];
    return shown.flatMap((pattern, index) => pattern ? [{
      key: pattern.id || line.id, line, pattern, color: routesPalette[index % routesPalette.length],
    }] : []);
  });

  readonly markers = computed(() => {
    const stale = !this.isLive();
    return this.visibleVehicles().map(vehicle => ({
      id: vehicle.vehicleInstanceId, line: vehicle.line, lon: vehicle.position.longitude, lat: vehicle.position.latitude,
      stale: stale || vehicle.stale, observedMs: vehicle.observedSimTimeMs, tripId: vehicle.tripExecutionId,
    }));
  });
  readonly followingMarker = computed(() => this.following() && this.isLive()
    ? this.markers().find(vehicle => vehicle.id === this.chosenVehicle() && !vehicle.stale) : undefined);

  private readonly inspectedVehicle = computed(() => this.selectedVehicle()?.vehicleInstanceId);
  readonly detail = resource({
    params: () => {
      const run = this.fleet.context()?.runId;
      const vehicle = this.inspectedVehicle();
      return run && vehicle ? {run, id: vehicle} : undefined;
    },
    loader: ({params, abortSignal}) => staffRead<VehicleDetail>(
      'runs/' + params.run + '/vehicles/' + params.id, abortSignal),
  });
  readonly detailData = computed(() => this.detail.hasValue() ? this.detail.value() : undefined);
  readonly nextStop = computed(() => this.detailData()?.stops.find(stop =>
    stop.patternStopId === this.selectedVehicle()?.nextPatternStopId));
  readonly lastStop = computed(() => this.detailData()?.stops.find(stop =>
    stop.patternStopId === this.detailData()?.lastDepartedPatternStopId));

  readonly activeJourneyCount = computed(() => new Set(this.visibleVehicles().map(vehicle => vehicle.tripExecutionId)).size);
  readonly staleVehicleCount = computed(() => this.visibleVehicles().filter(vehicle => vehicle.stale || !this.isLive()).length);
  readonly routeStopCount = computed(() => this.displayRoutes()[0]?.pattern.stops.length ?? 0);

  readonly simulatorMessage = computed(() => {
    if (this.fleet.connection() === 'unavailable') return 'Télémétrie indisponible';
    if (this.fleet.connection() === 'reconnecting') return 'Reconnexion au flux';
    if (!this.fleet.context()) return 'Vérification du service';
    if (!this.fleet.context()?.runId) return 'Aucune simulation en cours';
    if (this.fleet.connection() === 'checking') return 'Synchronisation du flux';
    switch (this.fleet.snapshot()?.availability) {
      case 'READY': return 'Simulation en cours';
      case 'STALE': return 'Observations en retard';
      case 'UNAVAILABLE': return 'Télémétrie indisponible';
      case 'ENDED': return 'Simulation terminée';
      default: return 'Démarrage de la simulation';
    }
  });
  readonly isLive = computed(() => this.fleet.connection() === 'connected'
    && this.fleet.snapshot()?.availability === 'READY');

  constructor() {
    const refresh = window.setInterval(() => {
      if (this.selectedVehicle() && !this.detail.isLoading() && this.isLive()) this.detail.reload();
    }, 3000);
    inject(DestroyRef).onDestroy(() => clearInterval(refresh));

    effect(() => {
      const first = this.coveredLineEntries()[0];
      if (!this.chosenLine() && first) this.chosenLine.set(first.id);
    });
    effect(() => {
      const vehicle = this.selectedVehicle();
      if (this.fullVehicle() && vehicle && this.chosenLine() !== vehicle.line) this.chosenLine.set(vehicle.line);
    });
    effect(() => {
      if (!this.isLive() || this.selectedVehicle()?.stale) this.following.set(false);
    });
  }

  label(line: CatalogueLine) { return line.publicCode || line.id; }

  vehicleCountForLine(id: string) {
    return this.vehicles().filter(vehicle => vehicle.line === id).length;
  }

  vehicleState(vehicle: LiveVehicle) {
    if (!this.isLive() || vehicle.stale) return 'Télémétrie ancienne';
    return vehicle.speedMps > 0.5 ? 'En mouvement' : 'À l’arrêt';
  }

  selectLine(id: string) {
    this.chosenLine.set(id);
    this.variantIndex.set(0);
    this.stopSelection.set(undefined);
    this.following.set(false);
    if (this.selectedVehicle()?.line !== id) this.setVehicle('');
  }

  selectPattern(index: number) {
    this.variantIndex.set(index);
    this.stopSelection.set(undefined);
    if (this.selectedPattern()?.id && this.selectedVehicle()?.patternId !== this.selectedPattern()?.id) this.setVehicle('');
  }

  selectVehicle(id: string) {
    const vehicle = this.vehicles().find(item => item.vehicleInstanceId === id);
    if (!vehicle) return;
    if (this.chosenLine() && this.chosenLine() !== vehicle.line) this.selectLine(vehicle.line);
    this.setVehicle(id);
    this.stopSelection.set(undefined);
  }

  private setVehicle(id: string) {
    if (this.fullVehicle() && this.chosenVehicle() !== id) location.hash = '#controle';
    this.chosenVehicle.set(id);
    this.following.set(false);
  }

  setStop(stop: MapStop) {
    this.stopSelection.set(stop);
    this.inspectorOpen.set(true);
    this.following.set(false);
  }

  toggleList() { this.listOpen.update(open => !open); }
  toggleInspector() { this.inspectorOpen.update(open => !open); }

  lineLink() {
    const url = new URL(location.href);
    const line = this.selectedLine();
    if (line) url.searchParams.set('ligne', line.id);
    if (this.networkId()) url.searchParams.set('reseau', this.networkId()!);
    url.hash = '#catalogue';
    return url.pathname + url.search + url.hash;
  }

  @HostListener('window:hashchange')
  readVehicleLink() {
    const vehicle = this.vehicleFromUrl();
    this.fullVehicle.set(Boolean(vehicle));
    if (vehicle) {
      this.chosenVehicle.set(vehicle);
      this.inspectorOpen.set(true);
      if (matchMedia('(max-width: 720px)').matches) this.listOpen.set(false);
      requestAnimationFrame(() => this.inspectorHeading()?.nativeElement.focus());
    }
  }

  private vehicleFromUrl() {
    return /^#controle\/vehicule\/([0-9a-f-]{36})$/i.exec(location.hash)?.[1] ?? '';
  }

  clock(milliseconds: number | null | undefined) {
    if (milliseconds == null || !this.fleet.context()?.runId) return '—';
    const seconds = Math.floor(milliseconds / 1000) + (this.fleet.context()?.serviceOriginSeconds ?? 0);
    const two = (value: number) => value.toString().padStart(2, '0');
    return two(Math.floor(seconds / 3600)) + ':' + two(Math.floor(seconds / 60) % 60) + ':' + two(seconds % 60);
  }

  speed(vehicle: LiveVehicle) { return Math.round(vehicle.speedMps * 3.6); }

  deviationLabel(seconds: number | null) {
    if (seconds == null) return 'écart indisponible';
    if (Math.abs(seconds) <= 60) return 'à l'heure';
    if (seconds < 0) return Math.abs(seconds) + ' s en avance';
    return seconds + ' s en retard';
  }
}
