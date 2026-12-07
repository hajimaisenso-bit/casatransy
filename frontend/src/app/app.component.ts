import { Component, HostListener, inject, resource, signal } from '@angular/core';
import { NetworkCatalogueComponent } from './catalogue/network-catalogue.component';
import { PilotReplayComponent } from './tracking/pilot-replay.component';
import { LoginComponent } from './auth/login.component';
import { SessionService } from './auth/session.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [LoginComponent, NetworkCatalogueComponent, PilotReplayComponent],
  styles: [`main.workspace-root { max-width: none; margin: 0; padding: 0; } .session-actions { display: flex; align-items: center; justify-content: flex-end; gap: 16px; padding: 10px 24px; }
  .navigation-rail { position:fixed; z-index:5; inset:0 auto 0 0; width:64px; display:flex; flex-direction:column; align-items:center; gap:9px; padding:14px 5px; background:#20262b; }
  .navigation-rail a { color:white; text-decoration:none; padding:6px 3px; border-radius:5px; font-size:.67rem; width:100%; text-align:center; line-height:1.15; }
  .navigation-rail a:not(.rail-brand) { display:grid; justify-items:center; gap:4px; }
  .navigation-rail svg { width:18px; height:18px; fill:none; stroke:currentColor; stroke-width:1.7; stroke-linecap:round; stroke-linejoin:round; }
  .navigation-rail .rail-brand { font-size:1.5rem; font-weight:800; padding:0; margin-bottom:10px; }
  .rail-brand span { color:#f5c400; }
  .navigation-rail [aria-current=page] { background:#f5c400; color:#20262b; font-weight:800; }
  @media(max-width:720px) { .navigation-rail { position:static; flex-direction:row; width:auto; padding:5px 12px; } .navigation-rail a { width:auto; padding-inline:7px; } .navigation-rail .rail-brand { margin:0 10px 0 0; } }`],
  template: `
    <main [class.workspace-root]="session.staff()">
      @if (!session.staff()) {<header><h1>CasaTransit</h1><p>Personnel d’exploitation</p></header>}
      @if (loading()) {
        <p role="status">Vérification de la session…</p>
      } @else if (session.staff(); as person) {
        <div class="session-actions"><span>{{ person.displayName }}</span><button type="button" [disabled]="busy()" (click)="logout()">Se déconnecter</button></div>
        <nav class="navigation-rail" aria-label="Navigation de CasaTransit">
          <a class="rail-brand" href="#catalogue" aria-label="CasaTransit">ct<span>.</span></a>
          <a href="#catalogue" [attr.aria-current]="archiveOpen() ? null : 'page'">
            <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="6" r="2.5"/><path d="M8 6h8a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h8"/><circle cx="19" cy="18" r="2.5"/></svg>
            Réseau
          </a>
          @if (person.permissions.includes('RUN_READ')) {
            <a href="#historique" [attr.aria-current]="archiveOpen() ? 'page' : null">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 1 2.6 6.4M3 5v7h7m2-5v5l3 2"/></svg>
              Historique et replay
            </a>
          }
        </nav>
        <app-network-catalogue [hidden]="archiveOpen() && person.permissions.includes('RUN_READ')" [satelliteUrl]="mapConfig.hasValue() ? mapConfig.value().satelliteUrl : undefined" />
        @if (archiveOpen() && person.permissions.includes('RUN_READ')) {
          <app-pilot-replay [satelliteUrl]="mapConfig.hasValue() ? mapConfig.value().satelliteUrl : undefined" />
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
  readonly mapConfig = resource({
    params: () => this.session.staff() ? true : undefined,
    loader: async ({abortSignal}) => {
      const response = await fetch('/api/v1/staff/map-config', {signal: abortSignal});
      if (!response.ok) return {};
      return await response.json() as {satelliteUrl?: string};
    },
  });

  @HostListener('window:hashchange')
  readPage() { this.archiveOpen.set(this.isArchiveLocation()); }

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
