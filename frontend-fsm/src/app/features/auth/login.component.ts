import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card">
        <div class="auth-header">
          <span class="badge-top">Espace Terrain & Gestion</span>
          <h1>BuildNet FSM</h1>
          <p>Connectez-vous pour gérer vos projets, interventions et marges.</p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="field">
            <label for="email">Adresse email</label>
            <input
              id="email"
              type="email"
              formControlName="email"
              placeholder="admin@buildnet.cm"
            />
          </div>

          <div class="field">
            <label for="password">Mot de passe</label>
            <input
              id="password"
              type="password"
              formControlName="password"
              placeholder="••••••••"
            />
          </div>

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <button
            type="submit"
            class="btn-accent submit-btn"
            [disabled]="form.invalid || loading()"
          >
            {{ loading() ? 'Connexion en cours...' : 'Se connecter' }}
          </button>
          <div class="login-footer">
                <a routerLink="/register">Créer un compte</a>
          </div>
        </form>
      </div>
    </div>
  `,
  styles: [`
    .auth-wrapper {
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: linear-gradient(160deg, #eef5fa 0%, #f4f8fb 55%, #e8f5ee 100%);
    }

    .auth-card {
      width: 100%;
      max-width: 420px;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-top: 4px solid var(--primary);
      border-radius: var(--radius-md);
      padding: 2rem;
      box-shadow: var(--shadow-md);
    }

    .badge-top {
      display: inline-block;
      font-size: 0.75rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--accent);
      background: var(--accent-soft);
      padding: 0.25rem 0.6rem;
      border-radius: 999px;
      margin-bottom: 0.6rem;
    }

    .auth-header h1 {
      margin: 0 0 0.35rem;
      color: var(--primary);
      font-size: 1.6rem;
    }

    .auth-header p {
      margin: 0 0 1.5rem;
      color: var(--text-muted);
      font-size: 0.92rem;
    }

    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    label {
      font-size: 0.88rem;
      font-weight: 600;
      color: var(--text-main);
    }

    .submit-btn {
      width: 100%;
      padding: 0.72rem 1rem;
      margin-top: 0.35rem;
    }

    .alert-error {
      background: var(--danger-soft);
      color: var(--danger);
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.8rem;
      font-size: 0.88rem;
      font-weight: 500;
    }
  `]
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  onSubmit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMessage.set(null);

    const { email, password } = this.form.getRawValue();
    this.authService.login(email, password).subscribe({
      next: () => {
        this.loading.set(false);
        this.router.navigate(['/projects']);
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message || 'Identifiants invalides');
      },
    });
  }
}