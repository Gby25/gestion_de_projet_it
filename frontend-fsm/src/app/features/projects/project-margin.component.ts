import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  Client,
  CreateProjectPayload,
  Project,
  ProjectMarginReport,
  ProjectsService,
} from './projects.service';
import { AuthService } from '../../core/services/auth.service';
import { ActivatedRoute } from '@angular/router';

@Component({
  selector: 'app-project-margin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <div class="page-header">
        <div>
          <h2>Projets & Suivi de Marge</h2>
          <p>Créez vos chantiers, définissez les budgets prévisionnels et suivez la marge réelle.</p>
        </div>

        @if (canManageProjects()) {
          <button type="button" class="btn-accent" (click)="toggleCreateForm()">
            {{ showCreateForm() ? 'Fermer le formulaire' : '+ Nouveau projet' }}
          </button>
        }
      </div>

      @if (feedbackMessage(); as msg) {
        <div
          class="feedback-banner"
          [class.is-success]="feedbackType() === 'success'"
          [class.is-error]="feedbackType() === 'error'"
        >
          {{ msg }}
        </div>
      }

      <!-- Panneau de création de projet -->
      @if (canManageProjects() && showCreateForm()) {
        <div class="create-panel">
          <div class="panel-top">
            <div>
              <span class="panel-tag">Nouveau chantier</span>
              <h3>Créer un projet</h3>
            </div>
            <button type="button" class="btn-outline" (click)="toggleNewClient()">
              {{ showNewClient() ? 'Annuler client' : '+ Nouveau client' }}
            </button>
          </div>

          <!-- Mini-formulaire ajout rapide d'un client -->
          @if (showNewClient()) {
            <form [formGroup]="clientForm" (ngSubmit)="onCreateClient()" class="client-box">
              <strong>Ajout rapide d'un client</strong>
              <div class="row-3">
                <div class="field">
                  <label>Nom / Entreprise *</label>
                  <input type="text" formControlName="name" placeholder="Ex. Hôtel Mont Fébé" />
                </div>
                <div class="field">
                  <label>Téléphone</label>
                  <input type="text" formControlName="phone" placeholder="+237 6..." />
                </div>
                <div class="field">
                  <label>Email</label>
                  <input type="email" formControlName="email" placeholder="contact@client.cm" />
                </div>
              </div>
              <div>
                <button type="submit" class="btn-primary" [disabled]="clientForm.invalid || savingClient()">
                  {{ savingClient() ? 'Enregistrement...' : 'Enregistrer le client' }}
                </button>
              </div>
            </form>
          }

          <form [formGroup]="projectForm" (ngSubmit)="onCreateProject()" class="project-form">
            <div class="row-2">
              <div class="field">
                <label for="client_id">Client *</label>
                <select id="client_id" formControlName="client_id">
                  <option value="">-- Sélectionner un client --</option>
                  @for (c of clients(); track c.id) {
                    <option [value]="c.id">{{ c.name }}</option>
                  }
                </select>
              </div>

              <div class="field">
                <label for="status">Statut</label>
                <select id="status" formControlName="status">
                  <option value="DRAFT">DRAFT (Brouillon)</option>
                  <option value="IN_PROGRESS">IN_PROGRESS (En cours)</option>
                  <option value="ON_HOLD">ON_HOLD (En pause)</option>
                  <option value="COMPLETED">COMPLETED (Terminé)</option>
                </select>
              </div>
            </div>

            <div class="row-2">
              <div class="field">
                <label for="code">Code projet *</label>
                <input id="code" type="text" formControlName="code" placeholder="Ex. PRJ-CCTV-2026-02" />
              </div>

              <div class="field">
                <label for="title">Intitulé du projet *</label>
                <input
                  id="title"
                  type="text"
                  formControlName="title"
                  placeholder="Ex. Installation 8 caméras IP & Contrôle d'accès"
                />
              </div>
            </div>

            <div class="row-4">
              <div class="field">
                <label for="billed_amount">Montant facturé *</label>
                <input id="billed_amount" type="number" min="0" formControlName="billed_amount" />
              </div>

              <div class="field">
                <label for="estimated_material_cost">Matériel estimé</label>
                <input
                  id="estimated_material_cost"
                  type="number"
                  min="0"
                  formControlName="estimated_material_cost"
                />
              </div>

              <div class="field">
                <label for="estimated_labor_cost">Main-d'œuvre estimée</label>
                <input
                  id="estimated_labor_cost"
                  type="number"
                  min="0"
                  formControlName="estimated_labor_cost"
                />
              </div>

              <div class="field">
                <label for="estimated_extra_cost">Frais annexes estimés</label>
                <input
                  id="estimated_extra_cost"
                  type="number"
                  min="0"
                  formControlName="estimated_extra_cost"
                />
              </div>
            </div>

            <div class="preview-strip">
              <span>
                Coût prévisionnel total :
                <strong>{{ estimatedTotal() | number:'1.0-0' }}</strong>
              </span>
              <span [class.text-green]="estimatedMargin() >= 0" [class.text-red]="estimatedMargin() < 0">
                Marge prévisionnelle :
                <strong>{{ estimatedMargin() | number:'1.0-0' }}</strong>
              </span>
            </div>

            <div class="form-actions">
              <button type="submit" class="btn-accent" [disabled]="projectForm.invalid || savingProject()">
                {{ savingProject() ? 'Création du projet...' : 'Créer le projet' }}
              </button>
            </div>
          </form>
        </div>
      }

      <!-- Sélecteur de projet actif -->
      <div class="selector-card">
        <label for="projectSelect">Projet actif</label>
        <select id="projectSelect" [value]="selectedProjectId()" (change)="onSelectProject($event)">
          <option value="">-- Sélectionner un projet --</option>
          @for (p of projects(); track p.id) {
            <option [value]="p.id">{{ p.code }} — {{ p.title }} ({{ p.status }})</option>
          }
        </select>
      </div>

      <!-- KPIs Marge réelle -->
      @if (canManageProjects() && margin(); as m) {
        <div class="kpi-grid">
          <div class="kpi-card">
            <span class="kpi-label">Montant facturé</span>
            <strong class="kpi-value blue">{{ m.billed_amount | number:'1.0-0' }}</strong>
          </div>

          <div class="kpi-card">
            <span class="kpi-label">Coût réel total</span>
            <strong class="kpi-value">{{ m.actual_total_cost | number:'1.0-0' }}</strong>
            <small class="kpi-sub">
              Matériel: {{ m.actual_material_cost | number:'1.0-0' }} ·
              MO: {{ m.actual_labor_cost | number:'1.0-0' }} ·
              Frais: {{ m.actual_extra_cost | number:'1.0-0' }}
            </small>
          </div>

          <div class="kpi-card" [class.highlight-green]="m.actual_margin_amount >= 0">
            <span class="kpi-label">Marge réelle</span>
            <strong class="kpi-value" [class.green]="m.actual_margin_amount >= 0">
              {{ m.actual_margin_amount | number:'1.0-0' }}
            </strong>
          </div>

          <div class="kpi-card" [class.highlight-green]="m.actual_margin_rate >= 0">
            <span class="kpi-label">Taux de marge</span>
            <strong class="kpi-value" [class.green]="m.actual_margin_rate >= 0">
              {{ m.actual_margin_rate | number:'1.1-1' }}%
            </strong>
          </div>
        </div>
      }
    </section>
  `,
  styles: [`
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 1rem;
      flex-wrap: wrap;
      margin-bottom: 1.25rem;
    }

    .page-header h2 {
      margin: 0 0 0.25rem;
      color: var(--primary);
    }

    .page-header p {
      margin: 0;
      color: var(--text-muted);
      font-size: 0.92rem;
    }

    .feedback-banner {
      padding: 0.75rem 1rem;
      border-radius: var(--radius-sm);
      margin-bottom: 1.25rem;
      font-weight: 600;
      font-size: 0.9rem;
    }

    .feedback-banner.is-success {
      background: var(--accent-soft);
      color: var(--accent);
      border: 1px solid #bbf7d0;
    }

    .feedback-banner.is-error {
      background: var(--danger-soft);
      color: var(--danger);
      border: 1px solid #fecaca;
    }

    .create-panel {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-top: 4px solid var(--primary);
      border-radius: var(--radius-md);
      padding: 1.4rem;
      box-shadow: var(--shadow-md);
      margin-bottom: 1.5rem;
    }

    .panel-top {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      margin-bottom: 1rem;
      padding-bottom: 0.85rem;
      border-bottom: 1px solid var(--border);
    }

    .panel-tag {
      display: inline-block;
      font-size: 0.74rem;
      font-weight: 700;
      text-transform: uppercase;
      color: var(--accent);
      background: var(--accent-soft);
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      margin-bottom: 0.25rem;
    }

    .panel-top h3 {
      margin: 0;
      color: var(--primary);
    }

    .client-box {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 1rem;
      margin-bottom: 1.15rem;
      display: flex;
      flex-direction: column;
      gap: 0.75rem;
    }

    .client-box strong {
      color: var(--primary);
      font-size: 0.92rem;
    }

    .project-form {
      display: flex;
      flex-direction: column;
      gap: 0.95rem;
    }

    .row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.85rem;
    }

    .row-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.75rem;
    }

    .row-4 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 0.85rem;
    }

    @media (max-width: 720px) {
      .row-2, .row-3 {
        grid-template-columns: 1fr;
      }
    }

    .field {
      display: flex;
      flex-direction: column;
      gap: 0.3rem;
    }

    .field label {
      font-size: 0.82rem;
      font-weight: 600;
      color: var(--text-muted);
    }

    .preview-strip {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 0.75rem;
      background: var(--primary-soft);
      border-radius: var(--radius-sm);
      padding: 0.75rem 1rem;
      font-size: 0.92rem;
      color: var(--primary);
    }

    .text-green {
      color: var(--accent);
    }

    .text-red {
      color: var(--danger);
    }

    .form-actions {
      display: flex;
      justify-content: flex-end;
    }

    .selector-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.15rem 1.25rem;
      box-shadow: var(--shadow-sm);
      margin-bottom: 1.5rem;
      max-width: 560px;
    }

    .selector-card label {
      display: block;
      font-weight: 600;
      color: var(--primary);
      margin-bottom: 0.45rem;
      font-size: 0.9rem;
    }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 1rem;
    }

    .kpi-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.25rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.35rem;
    }

    .kpi-card.highlight-green {
      border-color: #bbf7d0;
      background: linear-gradient(180deg, #ffffff 0%, #f0fdf4 100%);
    }

    .kpi-label {
      font-size: 0.84rem;
      color: var(--text-muted);
      font-weight: 600;
    }

    .kpi-value {
      font-size: 1.5rem;
      font-weight: 700;
    }

    .kpi-value.blue {
      color: var(--primary);
    }

    .kpi-value.green {
      color: var(--accent);
    }

    .kpi-sub {
      color: var(--text-muted);
      font-size: 0.78rem;
    }
  `]
})
export class ProjectMarginComponent implements OnInit {
  private readonly projectsService = inject(ProjectsService);
  private readonly authService = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);

  readonly projects = signal<Project[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly selectedProjectId = signal<string>('');
  readonly margin = signal<ProjectMarginReport | null>(null);

  readonly canManageProjects = computed(() => this.authService.hasRole('ADMIN', 'PLANNER'));
  readonly showCreateForm = signal(false);
  readonly showNewClient = signal(false);
  readonly savingProject = signal(false);
  readonly savingClient = signal(false);
  readonly feedbackMessage = signal<string | null>(null);
  readonly feedbackType = signal<'success' | 'error'>('success');

  readonly clientForm = this.fb.nonNullable.group({
    name: ['', [Validators.required]],
    phone: [''],
    email: [''],
  });

  readonly projectForm = this.fb.nonNullable.group({
    client_id: ['', [Validators.required]],
    code: ['', [Validators.required]],
    title: ['', [Validators.required]],
    status: ['IN_PROGRESS' as CreateProjectPayload['status'], [Validators.required]],
    billed_amount: [0, [Validators.required, Validators.min(0)]],
    estimated_material_cost: [0, [Validators.min(0)]],
    estimated_labor_cost: [0, [Validators.min(0)]],
    estimated_extra_cost: [0, [Validators.min(0)]],
  });

  ngOnInit() {
    this.loadProjects(this.route.snapshot.queryParamMap.get('projectId') || undefined);
    if (this.canManageProjects()) {
      this.loadClients();
    }
  }

  estimatedTotal(): number {
    const v = this.projectForm.getRawValue();
    return (
      (Number(v.estimated_material_cost) || 0) +
      (Number(v.estimated_labor_cost) || 0) +
      (Number(v.estimated_extra_cost) || 0)
    );
  }

  estimatedMargin(): number {
    const billed = Number(this.projectForm.getRawValue().billed_amount) || 0;
    return billed - this.estimatedTotal();
  }

  toggleCreateForm() {
    this.showCreateForm.update((v) => !v);
    this.feedbackMessage.set(null);
  }

  toggleNewClient() {
    this.showNewClient.update((v) => !v);
  }

  private notify(message: string, type: 'success' | 'error') {
    this.feedbackMessage.set(message);
    this.feedbackType.set(type);
  }

  loadClients() {
    this.projectsService.getClients().subscribe({
      next: (list) => this.clients.set(list),
    });
  }

  loadProjects(selectIdAfterLoad?: string) {
    this.projectsService.getProjects().subscribe({
      next: (list) => {
        this.projects.set(list);
        const requestedProjectExists = list.some((project) => project.id === selectIdAfterLoad);
        const targetId =
          (requestedProjectExists ? selectIdAfterLoad : undefined) ||
          this.selectedProjectId() ||
          list[0]?.id ||
          '';
        if (targetId) {
          this.loadMargin(targetId);
        }
      },
    });
  }

  onSelectProject(event: Event) {
    const id = (event.target as HTMLSelectElement).value;
    this.loadMargin(id);
  }

  loadMargin(projectId: string) {
    this.selectedProjectId.set(projectId);
    if (!projectId || !this.canManageProjects()) {
      this.margin.set(null);
      return;
    }
    this.projectsService.getProjectMargin(projectId).subscribe({
      next: (report) => this.margin.set(report),
      error: () => this.margin.set(null),
    });
  }

  onCreateClient() {
    if (this.clientForm.invalid) return;
    this.savingClient.set(true);

    const { name, phone, email } = this.clientForm.getRawValue();
    this.projectsService
      .createClient({
        name: name.trim(),
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      })
      .subscribe({
        next: (created) => {
          this.savingClient.set(false);
          this.clients.update((prev) => [...prev, created]);
          this.projectForm.patchValue({ client_id: created.id });
          this.clientForm.reset({ name: '', phone: '', email: '' });
          this.showNewClient.set(false);
          this.notify(`Client « ${created.name} » créé et sélectionné.`, 'success');
        },
        error: (err) => {
          this.savingClient.set(false);
          this.notify(err?.error?.message || 'Erreur lors de la création du client.', 'error');
        },
      });
  }

  onCreateProject() {
    if (this.projectForm.invalid) return;
    this.savingProject.set(true);

    const raw = this.projectForm.getRawValue();
    this.projectsService
      .createProject({
        client_id: raw.client_id,
        code: raw.code.trim(),
        title: raw.title.trim(),
        status: raw.status,
        billed_amount: Number(raw.billed_amount) || 0,
        estimated_material_cost: Number(raw.estimated_material_cost) || 0,
        estimated_labor_cost: Number(raw.estimated_labor_cost) || 0,
        estimated_extra_cost: Number(raw.estimated_extra_cost) || 0,
      })
      .subscribe({
        next: (created) => {
          this.savingProject.set(false);
          this.showCreateForm.set(false);
          this.projectForm.reset({
            client_id: '',
            code: '',
            title: '',
            status: 'IN_PROGRESS',
            billed_amount: 0,
            estimated_material_cost: 0,
            estimated_labor_cost: 0,
            estimated_extra_cost: 0,
          });
          this.notify(`Projet « ${created.code} — ${created.title} » créé.`, 'success');
          this.loadProjects(created.id);
        },
        error: (err) => {
          this.savingProject.set(false);
          this.notify(err?.error?.message || 'Erreur lors de la création du projet.', 'error');
        },
      });
  }
}