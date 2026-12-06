import { Component, signal } from '@angular/core';
import { bootstrapApplication } from '@angular/platform-browser';
@Component({selector:'app-root', standalone:true, template:`<main><h1>CasaTransit</h1><p>Fondation technique · Aucun service actif</p><button type="button" (click)="check()">Vérifier le backend</button><p role="status">{{status()}}</p></main>`})
class AppComponent {
  status = signal('Non vérifié');
  async check() {
    this.status.set('Vérification…');
    try {
      const r = await fetch('/actuator/health');
      const data = await r.json();
      this.status.set(r.ok && data.status === 'UP' ? 'Backend disponible' : 'Backend indisponible');
    } catch { this.status.set('Backend indisponible'); }
  }
}
bootstrapApplication(AppComponent).catch(console.error);
