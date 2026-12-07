import { Component, inject, input, output, signal } from '@angular/core';
import { SessionService } from './session.service';

@Component({
  selector: 'app-login',
  standalone: true,
  template: `
    <section aria-labelledby="login-title">
      <h2 id="login-title">Connexion</h2>
      <form (submit)="login($event, password)" aria-describedby="feedback">
        <fieldset [disabled]="busy()">
          <label for="username">Identifiant</label>
          <input id="username" name="username" autocomplete="username" required maxlength="160">
          <label for="password">Mot de passe</label>
          <input #password id="password" name="password" type="password" autocomplete="current-password" required maxlength="512">
          <button class="primary" type="submit">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
        </fieldset>
      </form>
    </section>
    <p id="feedback" role="status" aria-live="polite">{{ message() ?? notice() }}</p>
  `,
})
export class LoginComponent {
  private readonly session = inject(SessionService);
  readonly notice = input('');
  readonly loginStarted = output<void>();
  readonly busy = signal(false);
  readonly message = signal<string | null>(null);

  async login(event: Event, password: HTMLInputElement) {
    event.preventDefault();
    const form = event.currentTarget as HTMLFormElement;
    if (this.busy() || !form.reportValidity()) return;
    const data = new FormData(form);
    this.busy.set(true);
    this.message.set('');
    this.loginStarted.emit();
    try {
      const accepted = await this.session.login(String(data.get('username')), String(data.get('password')));
      if (!accepted) this.message.set('Identifiant ou mot de passe incorrect.');
    } catch {
      this.message.set('Connexion indisponible. Réessayez.');
    } finally {
      data.delete('password');
      password.value = '';
      this.busy.set(false);
    }
  }
}
