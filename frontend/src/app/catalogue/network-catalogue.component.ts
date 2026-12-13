import { Component, HostListener, input, signal } from '@angular/core';
import { CatalogueComponent } from './catalogue.component';
import { ChoicePickerComponent } from '../shared/choice-picker.component';
import { CataloguePreview } from './catalogue.models';


interface NetworkVersion {
  id: string;
  name: string;
  version: number;
  sourceSha256: string;
  serviceStart?: string;
  serviceEnd?: string;
}

interface NetworkLine {
  id: string;
  sourceRouteId: string;
  publicCode: string;
  name: string;
}

@Component({
  selector: 'app-network-catalogue',
  standalone: true,
  imports: [CatalogueComponent, ChoicePickerComponent],
  template: `
    <div class="network-toolbar">
      @if (versions().length > 1) {
        <app-choice-picker label="Version du réseau" [choices]="versionLabels()"
          [selected]="selectedVersion()" (change)="changeVersion($event)" />
      }
      @if (loading()) { <p role="status">Chargement du réseau…</p> }
      @if (error()) { <p role="alert">{{ error() }}</p><button type="button" (click)="load()">Réessayer</button> }
      @if (!loading() && !error() && !versions().length) {
        <h2>Aucun réseau importé</h2><p>Le catalogue sera disponible après un import validé.</p>
      }
    </div>
    @if (displayed(); as catalogue) {
      <app-catalogue [revision]="catalogue.revision" [data]="catalogue.data"
        [satelliteStyleUrl]="satelliteStyleUrl()" [terrainUrl]="terrainUrl()" [preview]="false" />
    }
  `,
  styles: [`
    .network-toolbar { margin: 0 24px 0 100px; }
    app-choice-picker { max-width: 30rem; margin-block: 16px; }
    @media(max-width:540px) { .network-toolbar { margin-inline: 16px; } }
  `],
})
export class NetworkCatalogueComponent {
  readonly satelliteStyleUrl = input<string>();
  readonly terrainUrl = input<string>();
  readonly versions = signal<NetworkVersion[]>([]);
  readonly versionLabels = signal<string[]>([]);
  readonly selectedVersion = signal(0);
  readonly displayed = signal<{revision: string; data: CataloguePreview} | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  private request = 0;

  constructor() { void this.load(); }

  async load() {
    this.loading.set(true);
    this.error.set('');
    const request = ++this.request;
    try {
      const versions = await this.pages<NetworkVersion>('/api/v1/staff/network-versions');
      if (request !== this.request) return;
      this.versions.set(versions);
      this.versionLabels.set(versions.map(v => v.name + ' · version ' + v.version));
      await this.restoreVersion(true);
    } catch {
      if (request === this.request) {
        this.error.set('Le réseau est indisponible. Vérifiez votre session puis réessayez.');
        this.loading.set(false);
      }
    }
  }

  @HostListener('window:popstate')
  async restoreVersion(refresh = false) {
    const id = new URL(location.href).searchParams.get('reseau');
    const index = id ? this.versions().findIndex(version => version.id === id) : 0;
    if (index < 0) {
      ++this.request;
      this.loading.set(false);
      this.error.set('Cette version du réseau est indisponible.');
      return;
    }
    this.selectedVersion.set(index);
    if (refresh || !this.displayed() || this.displayed()?.revision !== this.versions()[index]?.id) await this.selectVersion(index);
  }

  changeVersion(index: number) {
    const url = new URL(location.href);
    url.searchParams.set('reseau', this.versions()[index].id);
    url.searchParams.delete('ligne');
    url.searchParams.delete('parcours');
    url.searchParams.delete('course');
    url.searchParams.delete('arret');
    url.searchParams.delete('date');
    history.pushState(null, '', url);
    this.selectedVersion.set(index);
    void this.selectVersion(index);
  }

  async selectVersion(index: number) {
    this.selectedVersion.set(index);
    this.error.set('');
    this.loading.set(true);
    const request = ++this.request;
    try {
      const version = this.versions()[index];
      if (!version) return;
      const lines = await this.pages<NetworkLine>('/api/v1/staff/network-versions/' + version.id + '/lines');
      if (request !== this.request) return;
      this.displayed.set({revision:version.id,data:{
        sourceSha256: version.sourceSha256,
        serviceStart: version.serviceStart,
        serviceEnd: version.serviceEnd,
        lines: lines.map(line => ({ id: line.sourceRouteId, publicCode: line.publicCode, name: line.name, patterns: [] })),
      }});
    } catch {
      if (request === this.request) this.error.set('Les lignes sont indisponibles. Vérifiez votre session puis réessayez.');
    } finally {
      if (request === this.request) this.loading.set(false);
    }
  }

  private async pages<T>(path: string): Promise<T[]> {
    const result: T[] = [];
    for (let offset = 0; ; offset += 100) {
      const response = await fetch(path + '?limit=100&offset=' + offset, { cache: 'no-store' });
      if (!response.ok) throw new Error('Catalogue request failed');
      const page: T[] = await response.json();
      result.push(...page);
      if (page.length < 100) return result;
    }
  }
}
