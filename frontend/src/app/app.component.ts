import { Component, HostListener, inject, resource, signal } from '@angular/core';
import { NetworkCatalogueComponent } from './catalogue/network-catalogue.component';
import { PilotReplayComponent } from './tracking/pilot-replay.component';
import { LiveControlComponent } from './tracking/live-control.component';
import { LoginComponent } from './auth/login.component';
import { SessionService } from './auth/session.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LoginComponent, NetworkCatalogueComponent, PilotReplayComponent, LiveControlComponent],
  styles: [`main.workspace-root { max-width: none; margin: 0; padding: 0; }
  .navigation-rail { position:fixed; z-index:5; inset:0 auto 0 0; width:64px; display:flex; flex-direction:column; align-items:center; gap:9px; padding:14px 5px; background:#20262b; }
  .navigation-rail a { color:white; text-decoration:none; padding:6px 3px; border-radius:5px; font-size:.67rem; width:100%; text-align:center; line-height:1.15; }
  .navigation-rail a:not(.rail-brand) { display:grid; justify-items:center; gap:4px; }
  .navigation-rail svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
  .navigation-rail .rail-brand { font-size:1.5rem; font-weight:800; padding:0; margin-bottom:10px; }
  .navigation-rail .rail-profile { margin-top:auto; width:100%; position:relative; }
  .rail-profile summary { display:grid; place-items:center; width:40px; height:40px; margin:auto; border:1px solid #6b7478; border-radius:50%; color:#fff; cursor:pointer; font-weight:800; list-style:none; }
  .rail-profile summary::-webkit-details-marker { display:none; }
  .rail-profile[open] summary, .rail-profile summary:hover { background:#374148; }
  .rail-profile-menu { position:absolute; left:52px; bottom:0; width:220px; padding:12px; background:#fff; color:#20262b; border:1px solid #d4d9d8; border-radius:8px; box-shadow:0 8px 24px #20262b24; }
  .rail-profile-menu strong { display:block; margin:0 0 10px; font-size:.83rem; }
  .rail-profile-menu button { width:100%; min-height:40px; border:1px solid #d4d9d8; border-radius:5px; background:#fff; color:inherit; text-align:left; padding:8px; }
  .rail-brand span { color:#f5c400; }
  .navigation-rail [aria-current=page] { background:#f5c400; color:#20262b; font-weight:800; }
  @media(max-width:720px) { .navigation-rail { position:static; flex-direction:row; width:auto; padding:5px 12px; } .navigation-rail a { width:auto; padding-inline:7px; } .navigation-rail .rail-brand { margin:0 10px 0 0; } .navigation-rail .rail-profile { margin:0 0 0 auto; width:auto; } .rail-profile-menu { left:auto; right:0; bottom:auto; top:48px; } }`],
  template: `
    <main [class.workspace-root]="session.staff()">
      @if (!session.staff()) {<header><h1>CasaTransit</h1><p>Personnel d’exploitation</p></header>}
      @if (loading()) {
        <p role="status">Vérification de la session…</p>
      } @else if (session.staff(); as person) {
        <nav class="navigation-rail" aria-label="Navigation de CasaTransit">
          <a class="rail-brand" href="#catalogue" aria-label="CasaTransit">ct<span>.</span></a>
          <a href="#catalogue" [attr.aria-current]="archiveOpen() || controlOpen() ? null : 'page'">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="2.5"/><path d="M8 6h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8"/><circle cx="19" cy="18" r="2.5"/></svg>
            Réseau
          </a>
          @if (person.permissions.includes('RUN_READ')) {
            <a href="#controle" [attr.aria-current]="controlOpen() ? 'page' : null">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v12H4zm5 15h6m-7-8 2-2 2 2 4-4"/></svg>
              Poste de contrôle
            </a>
            <a href="#historique" [attr.aria-current]="archiveOpen() ? 'page' : null">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2"/></svg>
              Historique et replay
            </a>
          }
          <details class="rail-profile">
            <summary [attr.aria-label]="'Profil de ' + person.displayName" [title]="person.displayName">{{ person.displayName.slice(0, 1).toUpperCase() }}</summary>
            <div class="rail-profile-menu"><strong>{{ person.displayName }}</strong>
              <button type="button" [disabled]="busy()" (click)="logout()">Se déconnecter</button>
            </div>
          </details>
        </nav>
        <app-network-catalogue [hidden]="(archiveOpen() || controlOpen()) && person.permissions.includes('RUN_READ')"
          [satelliteStyleUrl]="mapConfig.hasValue() ? mapConfig.value().satelliteStyleUrl : undefined"
          [terrainUrl]="mapConfig.hasValue() ? mapConfig.value().terrainUrl : undefined" />
        @if (controlOpen() && person.permissions.includes('RUN_READ')) {
          <app-live-control [networkAllowed]="person.permissions.includes('NETWORK_READ')"
            [satelliteStyleUrl]="mapConfig.hasValue() ? mapConfig.value().satelliteStyleUrl : undefined"
            [terrainUrl]="mapConfig.hasValue() ? mapConfig.value().terrainUrl : undefined" />
        } @else if (archiveOpen() && person.permissions.includes('RUN_READ')) {
          <app-pilot-replay [satelliteStyleUrl]="mapConfig.hasValue() ? mapConfig.value().satelliteStyleUrl : undefined"
            [terrainUrl]="mapConfig.hasValue() ? mapConfig.value().terrainUrl : undefined" />
        }
      } @else {
        <app-login [notice]="message()" (loginStarted)="message.set('')" />
      }
      @if (loading() || session.staff()) {
        <p id="feedback" role="status" aria-live="polite">{{ message() }}</p>
      }
    </main>
  `,
})
export class AppComponent {
  readonly session = inject(SessionService);
  readonly archiveOpen = signal(this.isArchiveLocation());
  readonly controlOpen = signal(this.isControlLocation());
  readonly mapConfig = resource({
    params: () => this.session.staff() ? true : undefined,
    loader: async ({abortSignal}) => {
      const response = await fetch('/api/v1/staff/map-config', {signal: abortSignal});
      if (!response.ok) return {};
      return await response.json() as {satelliteStyleUrl?: string; terrainUrl?: string};
    },
  });

  @HostListener('window:hashchange')
  readPage() {
    this.archiveOpen.set(this.isArchiveLocation());
    this.controlOpen.set(this.isControlLocation());
  }

  private isControlLocation() { return location.hash === '#controle' || location.hash.startsWith('#controle/vehicule/'); }

  private isArchiveLocation() { return ['#historique', '#suivi'].includes(location.hash); }

  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly message = signal('');

  constructor() { void this.restore(); }

  private async restore() {
    try {
      if (!await this.session.restore()) this.message.set('Connexion indisponible. Réessayez.');
    } catch {
      this.message.set('Connexion indisponible. Vérifiez que le backend est démarré.');
    } finally { this.loading.set(false); }
  }

  async logout() {
    if (this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    try {
      await this.session.logout();
      this.message.set('Session fermée.');
    } catch { this.message.set('Déconnexion non confirmée. Réessayez.'); }
    finally { this.busy.set(false); }
  }

}
