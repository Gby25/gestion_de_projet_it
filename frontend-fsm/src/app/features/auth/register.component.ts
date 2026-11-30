import { Component, computed, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import type { UserRole } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink],
  template: `
    <div class="auth-wrapper">
      <div class="auth-card">
        <div class="auth-header">
          <span class="badge-top">Nouveau compte</span>
          <h1>Créer un compte</h1>
          <p>
            @if (!authService.isAuthenticated()) {
              Premier compte : deviendra administrateur automatiquement.
            } @else {
              Ajoutez un membre de l'équipe terrain ou de gestion.
            }
          </p>
        </div>

        <form [formGroup]="form" (ngSubmit)="onSubmit()" class="auth-form">
          <div class="field">
            <label for="full_name">Nom complet</label>
            <input
              id="full_name"
              type="text"
              formControlName="full_name"
              placeholder="Ex. Jeatsa Gabin"
            />
          </div>

          <div class="field">
            <label for="email">Adresse email</label>
            <input
              id="email"
              type="email"
              formControlName="email"
              placeholder="gjeatsa@gmail.com"
            />
          </div>

          <div class="field">
            <label for="password">Mot de passe</label>
            <input
              id="password"
              type="password"
              formControlName="password"
              placeholder="Minimum 6 caractères"
            />
          </div>

          @if (canChooseRole()) {
            <div class="row-2">
              <div class="field">
                <label for="role">Rôle</label>
                <select id="role" formControlName="role">
                  <option value="TECHNICIAN">TECHNICIAN</option>
                  <option value="PLANNER">PLANNER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>

              <div class="field">
                <label for="hourly_cost">Coût horaire</label>
                <input
                  id="hourly_cost"
                  type="number"
                  min="0"
                  formControlName="hourly_cost"
                />
              </div>
            </div>
          } @else {
            <div class="field">
              <label for="hourly_cost">Coût horaire (optionnel)</label>
              <input
                id="hourly_cost"
                type="number"
                min="0"
                formControlName="hourly_cost"
              />
            </div>
          }

          @if (successMessage()) {
            <div class="alert-success">{{ successMessage() }}</div>
          }

          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <button
            type="submit"
            class="btn-accent submit-btn"
            [disabled]="form.invalid || loading()"
          >
            {{ loading() ? 'Création en cours...' : 'Créer le compte' }}
          </button>
        </form>

        <div class="auth-footer">
          <a routerLink="/login">Déjà un compte ? Se connecter</a>
          @if (authService.isAuthenticated()) {
            <a routerLink="/projects">Retour aux projets</a>
          }
        </div>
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
      max-width: 460px;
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
      font-size: 1.55rem;
    }

    .auth-header p {
      margin: 0 0 1.35rem;
      color: var(--text-muted);
      font-size: 0.9rem;
    }

    .auth-form {
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
    }

    .row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    label {
      font-size: 0.86rem;
      font-weight: 600;
      color: var(--text-main);
    }

    .submit-btn {
      width: 100%;
      padding: 0.72rem 1rem;
      margin-top: 0.25rem;
    }

    .alert-success {
      background: var(--accent-soft);
      color: var(--accent);
      border: 1px solid #bbf7d0;
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.8rem;
      font-size: 0.88rem;
      font-weight: 600;
    }

    .alert-error {
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid #fecaca;
      border-radius: var(--radius-sm);
      padding: 0.65rem 0.8rem;
      font-size: 0.88rem;
      font-weight: 500;
    }

    .auth-footer {
      margin-top: 1.25rem;
      padding-top: 1rem;
      border-top: 1px solid var(--border);
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      flex-wrap: wrap;
    }

    .auth-footer a {
      color: var(--primary);
      text-decoration: none;
      font-size: 0.88rem;
      font-weight: 600;
    }

    .auth-footer a:hover {
      text-decoration: underline;
    }
  `]
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  readonly authService = inject(AuthService);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly errorMessage = signal<string | null>(null);
  readonly successMessage = signal<string | null>(null);
  readonly canChooseRole = computed(() => this.authService.hasRole('ADMIN'));

  readonly form = this.fb.nonNullable.group({
    full_name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['TECHNICIAN' as UserRole],
    hourly_cost: [0, [Validators.min(0)]],
  });

  onSubmit() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.errorMessage.set(null);
    this.successMessage.set(null);

    const { full_name, email, password, role, hourly_cost } = this.form.getRawValue();

    this.authService
      .register({
        full_name: full_name.trim(),
        email: email.trim(),
        password,
        ...(this.canChooseRole() ? { role } : {}),
        hourly_cost: Number(hourly_cost) || 0,
      })
      .subscribe({
        next: () => {
          this.loading.set(false);
          if (!this.authService.isAuthenticated()) {
            this.successMessage.set('Compte créé avec succès. Redirection vers la connexion...');
            setTimeout(() => this.router.navigate(['/login']), 900);
          } else {
            this.successMessage.set('Compte utilisateur créé avec succès.');
            this.form.reset({
              full_name: '',
              email: '',
              password: '',
              role: 'TECHNICIAN',
              hourly_cost: 0,
            });
          }
        },
        error: (err) => {
          this.loading.set(false);
          this.errorMessage.set(err?.error?.message || 'Impossible de créer le compte.');
        },
      });
  }
}