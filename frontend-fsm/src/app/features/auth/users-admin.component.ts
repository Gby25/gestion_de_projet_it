import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import type { AuthUser, UserRole } from '../../core/services/auth.service';

@Component({
  selector: 'app-users-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <div class="page-header">
        <h2>Gestion des Utilisateurs</h2>
        <p>Créez des comptes techniciens, planificateurs ou administrateurs.</p>
      </div>

      <div class="grid-layout">
        <form [formGroup]="form" (ngSubmit)="onCreateUser()" class="card-panel">
          <h3>Nouveau compte utilisateur</h3>

          <div class="field">
            <label>Nom complet</label>
            <input type="text" formControlName="full_name" placeholder="Ex. Paul Kamga" />
          </div>

          <div class="field">
            <label>Email</label>
            <input type="email" formControlName="email" placeholder="technicien@buildnet.cm" />
          </div>

          <div class="field">
            <label>Mot de passe temporaire</label>
            <input type="password" formControlName="password" placeholder="Minimum 6 caractères" />
          </div>

          <div class="row-2">
            <div class="field">
              <label>Rôle</label>
              <select formControlName="role">
                <option value="TECHNICIAN">TECHNICIAN</option>
                <option value="PLANNER">PLANNER</option>
                <option value="ADMIN">ADMIN</option>
              </select>
            </div>

            <div class="field">
              <label>Coût horaire</label>
              <input type="number" min="0" formControlName="hourly_cost" />
            </div>
          </div>

          @if (successMessage()) {
            <div class="alert-success">{{ successMessage() }}</div>
          }
          @if (errorMessage()) {
            <div class="alert-error">{{ errorMessage() }}</div>
          }

          <button type="submit" class="btn-accent" [disabled]="form.invalid || loading()">
            {{ loading() ? 'Création...' : 'Créer le compte' }}
          </button>
        </form>

        <div class="table-card">
          <div class="table-header">
            <h3>Équipe enregistrée ({{ users().length }})</h3>
          </div>
          <table>
            <thead>
              <tr>
                <th>Nom</th>
                <th>Email</th>
                <th>Rôle</th>
                <th>Coût horaire</th>
              </tr>
            </thead>
            <tbody>
              @for (u of users(); track u.id) {
                <tr>
                  <td><strong>{{ u.full_name }}</strong></td>
                  <td>{{ u.email }}</td>
                  <td><span class="role-badge">{{ u.role }}</span></td>
                  <td>{{ (u.hourly_cost ?? 0) | number:'1.0-0' }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4">Aucun utilisateur enregistré.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .page-header { margin-bottom: 1.25rem; }
    .page-header h2 { margin: 0 0 0.25rem; color: var(--primary); }
    .page-header p { margin: 0; color: var(--text-muted); font-size: 0.92rem; }
    .grid-layout {
      display: grid;
      grid-template-columns: minmax(300px, 380px) 1fr;
      gap: 1.25rem;
      align-items: start;
    }
    @media (max-width: 820px) {
      .grid-layout { grid-template-columns: 1fr; }
    }
    .card-panel, .table-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-sm);
    }
    .card-panel {
      padding: 1.25rem;
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }
    .card-panel h3, .table-header h3 { margin: 0; color: var(--primary); font-size: 1rem; }
    .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
    .field { display: flex; flex-direction: column; gap: 0.3rem; }
    .field label { font-size: 0.82rem; font-weight: 600; color: var(--text-muted); }
    .table-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      background: var(--bg-subtle);
    }
    table { width: 100%; border-collapse: collapse; font-size: 0.9rem; }
    th, td { padding: 0.8rem 1rem; text-align: left; border-bottom: 1px solid var(--border); }
    th { color: var(--primary); font-size: 0.8rem; text-transform: uppercase; }
    .role-badge {
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
      background: var(--primary-soft);
      color: var(--primary);
    }
    .alert-success {
      background: var(--accent-soft);
      color: var(--accent);
      padding: 0.65rem;
      border-radius: var(--radius-sm);
      font-size: 0.86rem;
      font-weight: 600;
    }
    .alert-error {
      background: var(--danger-soft);
      color: var(--danger);
      padding: 0.65rem;
      border-radius: var(--radius-sm);
      font-size: 0.86rem;
    }
  `]
})
export class UsersAdminComponent implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly users = signal<AuthUser[]>([]);
  readonly loading = signal(false);
  readonly successMessage = signal<string | null>(null);
  readonly errorMessage = signal<string | null>(null);

  readonly form = this.fb.nonNullable.group({
    full_name: ['', [Validators.required]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(6)]],
    role: ['TECHNICIAN' as UserRole],
    hourly_cost: [0, [Validators.min(0)]],
  });

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.errorMessage.set(null);
    this.authService.getUsers().subscribe({
      next: (list) => this.users.set(list),
      error: (err) => {
        this.errorMessage.set(
          err?.error?.message || 'Impossible de charger les utilisateurs.'
        );
      },
    });
  }

  onCreateUser() {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.successMessage.set(null);
    this.errorMessage.set(null);

    this.authService.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.successMessage.set('Compte créé avec succès.');
        this.form.reset({ full_name: '', email: '', password: '', role: 'TECHNICIAN', hourly_cost: 0 });
        this.loadUsers();
      },
      error: (err) => {
        this.loading.set(false);
        this.errorMessage.set(err?.error?.message || 'Erreur lors de la création.');
      },
    });
  }
}