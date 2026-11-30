import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ProjectsService, Project } from '../projects/projects.service';
import {
  CreateWorkOrderPayload,
  ProductItem,
  TechnicianOption,
  WorkOrder,
  WorkOrderStatus,
  WorkOrdersService,
} from './work-orders.service';
import { AuthService } from '../../core/services/auth.service';
import { HttpErrorResponse } from '@angular/common/http';

@Component({
  selector: 'app-work-orders',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <!-- En-tête type fiche d'intervention -->
      <div class="organilog-header no-print">
        <div class="header-left">
          <span class="tag-pill">Fiche d'intervention</span>
          <h2>Interventions & Rapports Terrain</h2>
          <p>
            Remplissez les rubriques d'intervention, visualisez la fiche en direct
            et suivez les techniciens, heures, consommations et frais.
          </p>
        </div>

        @if (canManageWo()) {
          <button type="button" class="btn-accent" (click)="toggleCreateForm()">
            {{ showCreateForm() ? 'Fermer la création' : '+ Nouvelle intervention' }}
          </button>
        }
      </div>

      @if (feedbackMessage(); as msg) {
        <div
          class="feedback-banner no-print"
          [class.is-success]="feedbackType() === 'success'"
          [class.is-error]="feedbackType() === 'error'"
        >
          {{ msg }}
        </div>
      }

      <!-- Formulaire de création d'intervention structuré en sections soulignées -->
      @if (canManageWo() && showCreateForm()) {
        <form [formGroup]="createForm" (ngSubmit)="onCreateWorkOrder()" class="sheet-card no-print">
          <div class="organilog-section">
            <h3>1. IDENTIFICATION DE L'INTERVENTION</h3>
          </div>

          <div class="row-2">
            <div class="field">
              <label for="wo_project">Projet concerné *</label>
              <select id="wo_project" formControlName="project_id">
                <option value="">-- Sélectionner un projet --</option>
                @for (p of projects(); track p.id) {
                  <option [value]="p.id">{{ p.code }} — {{ p.title }}</option>
                }
              </select>
            </div>

            <div class="field">
              <label for="wo_status">Statut initial</label>
              <select id="wo_status" formControlName="status">
                <option value="PLANNED">PLANNED (Planifiée)</option>
                <option value="ASSIGNED">ASSIGNED (Assignée)</option>
                <option value="IN_PROGRESS">IN_PROGRESS (En cours)</option>
                <option value="COMPLETED">COMPLETED (Terminée)</option>
                <option value="CLOSED">CLOSED (Clôturée)</option>
              </select>
            </div>
          </div>

          <div class="row-2">
            <div class="field">
              <label for="wo_title">Intitulé de l'intervention *</label>
              <input
                id="wo_title"
                type="text"
                formControlName="title"
                placeholder="Ex. Pose caméras IP & paramétrage NVR"
              />
            </div>

            <div class="field">
              <label for="wo_scheduled">Date et heure d'intervention</label>
              <input id="wo_scheduled" type="datetime-local" formControlName="scheduled_at" />
            </div>
          </div>

          <div class="organilog-section blue-line spaced">
            <h3>2. TECHNICIEN & CONSIGNES</h3>
          </div>

          <div class="row-2">
            @if (technicians().length > 0) {
              <div class="field">
                <label for="wo_tech">Technicien référent</label>
                <select id="wo_tech" formControlName="assigned_user_id">
                  <option value="">-- Non assigné --</option>
                  @for (t of technicians(); track t.id) {
                    <option [value]="t.id">{{ t.full_name }} ({{ t.role }})</option>
                  }
                </select>
              </div>
            }

            <div class="field">
              <label for="wo_desc">Consignes / Observations préalables</label>
              <input
                id="wo_desc"
                type="text"
                formControlName="description"
                placeholder="Ex. Accès site à 8h30, prévoir câble FTP et chevilles"
              />
            </div>
          </div>

          <div class="form-actions">
            <button type="submit" class="btn-accent" [disabled]="createForm.invalid || creatingWo()">
              {{ creatingWo() ? 'Création...' : 'Créer la fiche d’intervention' }}
            </button>
          </div>
        </form>
      }

      <!-- Filtre par projet -->
      <div class="filter-card no-print">
        <label for="woProjectFilter">Filtrer par projet</label>
        <select id="woProjectFilter" [value]="selectedProjectId()" (change)="onProjectChange($event)">
          <option value="">Tous les projets</option>
          @for (p of projects(); track p.id) {
            <option [value]="p.id">{{ p.code }} — {{ p.title }}</option>
          }
        </select>
      </div>

      <!-- Liste des interventions -->
      <div class="wo-grid no-print">
        @for (wo of workOrders(); track wo.id) {
          <article class="wo-card" [class.is-selected]="activeWorkOrder()?.id === wo.id">
            <div class="wo-card-top">
              <strong>{{ wo.title }}</strong>
              <span
                class="status-badge"
                [class.status-done]="wo.status === 'COMPLETED' || wo.status === 'CLOSED'"
                [class.status-progress]="wo.status === 'IN_PROGRESS'"
              >
                {{ wo.status }}
              </span>
            </div>

            @if (wo.scheduled_at) {
              <div class="meta-line">
                <span>Date :</span> {{ wo.scheduled_at | date:'dd/MM/yyyy HH:mm' }}
              </div>
            }

            <div class="meta-line">
              <span>Techniciens :</span>
              @if (wo.workers_names) {
                <strong class="tech-ok">{{ wo.workers_names }}</strong>
              } @else if (wo.assigned_technician_name) {
                <span>{{ wo.assigned_technician_name }} (assigné)</span>
              } @else {
                <em>Non renseigné</em>
              }
            </div>

            @if (wo.description) {
              <p class="wo-desc">{{ wo.description }}</p>
            }

            @if (wo.report_summary) {
              <div class="wo-notes">
                <span>Rapport :</span> {{ wo.report_summary }}
              </div>
            }

            <div class="card-actions">
              <button type="button" class="btn-primary flex-1" (click)="selectWorkOrder(wo)">
                {{ activeWorkOrder()?.id === wo.id ? 'Fiche sélectionnée' : 'Ouvrir la fiche' }}
              </button>

              @if (canManageWo()) {
                <button type="button" class="btn-danger-outline" (click)="onDeleteWorkOrder(wo)">
                  Supprimer
                </button>
              }
            </div>
          </article>
        } @empty {
          <div class="empty-card">
            Aucune intervention trouvée pour ce filtre.
          </div>
        }
      </div>

      <!-- Espace Saisie + Aperçu en direct de la fiche d'intervention -->
      @if (activeWorkOrder(); as wo) {
        <div class="workspace-split">
          <!-- Colonne gauche : Saisie structurée -->
          <div class="sheet-card no-print">
            <div class="sheet-topbar">
              <div>
                <span class="tag-pill">Saisie terrain</span>
                <h3>{{ wo.title }}</h3>
              </div>
              <button type="button" class="btn-outline" (click)="clearSelection()">Fermer</button>
            </div>

            <div class="organilog-section">
              <h4>1. COMPTE-RENDU D'INTERVENTION</h4>
            </div>

            <form [formGroup]="reportForm" (ngSubmit)="saveReport(wo)" class="sub-form">
              <div class="field">
                <label>Statut</label>
                <select formControlName="status">
                  <option value="PLANNED">PLANNED</option>
                  <option value="ASSIGNED">ASSIGNED</option>
                  <option value="IN_PROGRESS">IN_PROGRESS</option>
                  <option value="COMPLETED">COMPLETED</option>
                  <option value="CLOSED">CLOSED</option>
                </select>
              </div>

              <div class="field">
                <label>Travaux effectués / Observations</label>
                <textarea
                  rows="3"
                  formControlName="report_summary"
                  placeholder="Détaillez les travaux effectués sur site..."
                ></textarea>
              </div>

              <button type="submit" class="btn-accent" [disabled]="reportForm.invalid">
                Enregistrer le rapport
              </button>
            </form>

            <div class="organilog-section blue-line spaced">
              <h4>2. IMPUTATIONS (HEURES, STOCK, FRAIS)</h4>
            </div>

            <div class="imputations-list">
              <form [formGroup]="timeForm" (ngSubmit)="saveTimeLog(wo)" class="sub-box">
                <h5>Heures travaillées</h5>
                <div class="field">
                  <label>Heures</label>
                  <input type="number" step="0.25" formControlName="hours" />
                </div>
                <button type="submit" class="btn-primary" [disabled]="timeForm.invalid">
                  Ajouter heures
                </button>
              </form>

              <form [formGroup]="stockForm" (ngSubmit)="saveStockConsumption(wo)" class="sub-box">
                <h5>Consommation matériel (stock)</h5>
                <div class="field">
                  <label>Produit</label>
                  <select formControlName="product_id">
                    <option value="">-- Choisir un produit --</option>
                    @for (prod of products(); track prod.id) {
                      <option [value]="prod.id">
                        {{ prod.sku }} — {{ prod.name }} (Stock: {{ prod.stock_quantity }})
                      </option>
                    }
                  </select>
                </div>
                <div class="field">
                  <label>Quantité</label>
                  <input type="number" min="1" formControlName="quantity" />
                </div>
                <button type="submit" class="btn-accent" [disabled]="stockForm.invalid">
                  Consommer le stock
                </button>
              </form>

              <form [formGroup]="costForm" (ngSubmit)="saveExtraCost(wo)" class="sub-box">
                <h5>Frais annexe</h5>
                <div class="field">
                  <label>Libellé</label>
                  <input type="text" formControlName="label" placeholder="Ex. Transport / connectique" />
                </div>
                <div class="field">
                  <label>Montant</label>
                  <input type="number" min="0" formControlName="amount" />
                </div>
                <label class="checkbox-row">
                  <input type="checkbox" formControlName="is_billable_to_client" />
                  <span>Refacturable client</span>
                </label>
                <button type="submit" class="btn-primary" [disabled]="costForm.invalid">
                  Ajouter frais
                </button>
              </form>
            </div>
          </div>

          <!-- Colonne droite : Aperçu en direct style fiche d'intervention -->
          <aside class="live-sheet">
            <div class="live-sheet-head">
              <div>
                <span class="tag-pill no-print">Aperçu en direct</span>
                <h3>FICHE D'INTERVENTION</h3>
              </div>
              <button type="button" class="btn-outline no-print" (click)="printSheet()">
                Imprimer / PDF
              </button>
            </div>

            <div class="organilog-section">
              <h4>IDENTIFICATION</h4>
            </div>
            <div class="sheet-rows">
              <p><strong>Intervention :</strong> {{ wo.title }}</p>
              <p><strong>Statut :</strong> <span class="status-text">{{ reportForm.controls.status.value }}</span></p>
              @if (wo.scheduled_at) {
                <p><strong>Date prévue :</strong> {{ wo.scheduled_at | date:'dd/MM/yyyy HH:mm' }}</p>
              }
              @if (wo.description) {
                <p><strong>Consignes :</strong> {{ wo.description }}</p>
              }
            </div>

            <div class="organilog-section blue-line spaced">
              <h4>TECHNICIENS</h4>
            </div>
            <div class="sheet-rows">
              @if (wo.workers_names) {
                <p><strong>Intervenants :</strong> {{ wo.workers_names }}</p>
              }
              @if (wo.assigned_technician_name) {
                <p><strong>Référent assigné :</strong> {{ wo.assigned_technician_name }}</p>
              }
              @if (!wo.workers_names && !wo.assigned_technician_name) {
                <p class="muted">Aucun technicien enregistré pour l'instant.</p>
              }
            </div>

            <div class="organilog-section spaced">
              <h4>COMPTE-RENDU</h4>
            </div>
            <div class="sheet-rows">
              @if (reportForm.controls.report_summary.value) {
                <p class="notes-pre">{{ reportForm.controls.report_summary.value }}</p>
              } @else {
                <p class="muted">Le compte-rendu saisi apparaîtra ici en direct.</p>
              }
            </div>
          </aside>
        </div>
      }
    </section>
  `,
  styles: [`
    .organilog-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-top: 4px solid var(--accent);
      border-radius: var(--radius-md);
      padding: 1.25rem 1.4rem;
      box-shadow: var(--shadow-sm);
      margin-bottom: 1.25rem;
    }

    .tag-pill {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--accent);
      background: var(--accent-soft);
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      margin-bottom: 0.3rem;
    }

    .organilog-header h2 {
      margin: 0 0 0.25rem;
      color: var(--primary);
    }

    .organilog-header p {
      margin: 0;
      color: var(--text-muted);
      font-size: 0.9rem;
      max-width: 680px;
    }

    .organilog-section {
      border-bottom: 2px solid var(--accent);
      padding-bottom: 0.35rem;
      margin-bottom: 0.95rem;
    }

    .organilog-section.blue-line {
      border-bottom-color: var(--primary);
    }

    .organilog-section.spaced {
      margin-top: 1.3rem;
    }

    .organilog-section h3,
    .organilog-section h4 {
      margin: 0;
      color: var(--primary);
      font-size: 0.9rem;
      font-weight: 700;
      letter-spacing: 0.03em;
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

    .sheet-card,
    .live-sheet {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.35rem;
      box-shadow: var(--shadow-sm);
      margin-bottom: 1.35rem;
    }

    .row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.85rem;
      margin-bottom: 0.85rem;
    }

    @media (max-width: 720px) {
      .row-2 {
        grid-template-columns: 1fr;
      }
      .wo-grid {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 290px), 1fr));
      }
      .sheet-card,
      .live-sheet {
        padding: 1rem;
      }
      .sheet-topbar,
      .live-sheet-head {
        align-items: flex-start;
        flex-wrap: wrap;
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

    .form-actions {
      display: flex;
      justify-content: flex-end;
      margin-top: 0.5rem;
    }

    .filter-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1rem 1.25rem;
      box-shadow: var(--shadow-sm);
      max-width: 560px;
      margin-bottom: 1.25rem;
    }

    .filter-card label {
      display: block;
      font-weight: 600;
      color: var(--primary);
      font-size: 0.88rem;
      margin-bottom: 0.4rem;
    }

    .wo-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    .wo-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.15rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.6rem;
    }

    .wo-card.is-selected {
      border-color: var(--accent);
      box-shadow: 0 0 0 3px rgba(21, 128, 61, 0.14);
    }

    .wo-card-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 0.5rem;
    }

    .wo-card-top strong {
      color: var(--primary);
      font-size: 1rem;
    }

    .status-badge {
      font-size: 0.74rem;
      font-weight: 700;
      padding: 0.2rem 0.55rem;
      border-radius: 999px;
      background: var(--primary-soft);
      color: var(--primary);
    }

    .status-badge.status-progress {
      background: #e0f2fe;
      color: #0369a1;
    }

    .status-badge.status-done {
      background: var(--accent-soft);
      color: var(--accent);
    }

    .meta-line {
      font-size: 0.84rem;
      color: var(--text-muted);
    }

    .meta-line span {
      font-weight: 600;
      color: var(--text-main);
    }

    .tech-ok {
      color: var(--accent);
    }

    .wo-desc {
      margin: 0;
      color: var(--text-muted);
      font-size: 0.86rem;
    }

    .wo-notes {
      background: var(--bg-subtle);
      border-left: 3px solid var(--accent);
      padding: 0.5rem 0.7rem;
      border-radius: 6px;
      font-size: 0.84rem;
    }

    .card-actions {
      display: flex;
      gap: 0.5rem;
      margin-top: auto;
      padding-top: 0.4rem;
    }

    .flex-1 {
      flex: 1;
    }

    .empty-card {
      background: var(--bg-surface);
      border: 1px dashed var(--border);
      border-radius: var(--radius-md);
      padding: 1.5rem;
      text-align: center;
      color: var(--text-muted);
      grid-column: 1 / -1;
    }

    .workspace-split {
      display: grid;
      grid-template-columns: 1.2fr 1fr;
      gap: 1.25rem;
      align-items: start;
    }

    @media (max-width: 920px) {
      .workspace-split {
        grid-template-columns: 1fr;
      }
    }

    .sheet-topbar,
    .live-sheet-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
      padding-bottom: 0.75rem;
      border-bottom: 1px solid var(--border);
    }

    .sheet-topbar h3,
    .live-sheet-head h3 {
      margin: 0;
      color: var(--primary);
      font-size: 1.08rem;
    }

    .sub-form {
      display: flex;
      flex-direction: column;
      gap: 0.8rem;
    }

    .imputations-list {
      display: flex;
      flex-direction: column;
      gap: 0.9rem;
    }

    .sub-box {
      background: var(--bg-subtle);
      border: 1px solid var(--border);
      border-radius: var(--radius-sm);
      padding: 0.9rem;
      display: flex;
      flex-direction: column;
      gap: 0.65rem;
    }

    .sub-box h5 {
      margin: 0;
      color: var(--primary);
      font-size: 0.9rem;
    }

    .checkbox-row {
      display: flex;
      align-items: center;
      gap: 0.5rem;
      font-size: 0.85rem;
      cursor: pointer;
    }

    .checkbox-row input[type="checkbox"] {
      width: auto;
      accent-color: var(--accent);
    }

    .live-sheet {
      border-top: 4px solid var(--primary);
    }

    .sheet-rows p {
      margin: 0.3rem 0;
      font-size: 0.88rem;
    }

    .status-text {
      font-weight: 700;
      color: var(--accent);
    }

    .notes-pre {
      white-space: pre-line;
    }

    .muted {
      color: var(--text-muted);
      font-style: italic;
    }

    @media print {
      .no-print {
        display: none !important;
      }
      .live-sheet {
        box-shadow: none;
        border: 1px solid #cbd5e1;
      }
    }
  `]
})
export class WorkOrdersComponent implements OnInit {
  private readonly projectsService = inject(ProjectsService);
  private readonly workOrdersService = inject(WorkOrdersService);
  private readonly authService = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  readonly projects = signal<Project[]>([]);
  readonly workOrders = signal<WorkOrder[]>([]);
  readonly products = signal<ProductItem[]>([]);
  readonly technicians = signal<TechnicianOption[]>([]);
  readonly selectedProjectId = signal<string>('');
  readonly activeWorkOrder = signal<WorkOrder | null>(null);

  readonly canManageWo = computed(() => this.authService.hasRole('ADMIN', 'PLANNER'));
  readonly showCreateForm = signal(false);
  readonly creatingWo = signal(false);
  readonly feedbackMessage = signal<string | null>(null);
  readonly feedbackType = signal<'success' | 'error'>('success');

  readonly createForm = this.fb.nonNullable.group({
    project_id: ['', [Validators.required]],
    assigned_user_id: [''],
    title: ['', [Validators.required]],
    description: [''],
    status: ['PLANNED' as WorkOrderStatus, [Validators.required]],
    scheduled_at: [''],
  });

  readonly reportForm = this.fb.nonNullable.group({
    status: ['IN_PROGRESS' as WorkOrder['status'], [Validators.required]],
    report_summary: [''],
  });

  readonly timeForm = this.fb.nonNullable.group({
    hours: [1, [Validators.required, Validators.min(0.25)]],
  });

  readonly stockForm = this.fb.nonNullable.group({
    product_id: ['', [Validators.required]],
    quantity: [1, [Validators.required, Validators.min(1)]],
  });

  readonly costForm = this.fb.nonNullable.group({
    label: ['', [Validators.required]],
    amount: [0, [Validators.required, Validators.min(0)]],
    is_billable_to_client: [false],
  });

  ngOnInit() {
    this.projectsService.getProjects().subscribe({
      next: (list) => {
        this.projects.set(list);
        if (list.length > 0 && !this.createForm.controls.project_id.value) {
          this.createForm.patchValue({ project_id: list[0].id });
        }
      },
    });

    this.workOrdersService.getProducts().subscribe({
      next: (list) => this.products.set(list),
    });

    if (this.canManageWo()) {
      this.workOrdersService.getTechnicians().subscribe({
        next: (list) => this.technicians.set(list),
        error: () => this.technicians.set([]),
      });
    }

    this.reloadWorkOrders();
  }

  toggleCreateForm() {
    const next = !this.showCreateForm();
    this.showCreateForm.set(next);
    this.feedbackMessage.set(null);
    if (next) {
      const targetProject = this.selectedProjectId() || this.projects()[0]?.id || '';
      if (targetProject) {
        this.createForm.patchValue({ project_id: targetProject });
      }
    }
  }

  onProjectChange(event: Event) {
    const projectId = (event.target as HTMLSelectElement).value;
    this.selectedProjectId.set(projectId);
    this.activeWorkOrder.set(null);
    if (projectId) {
      this.createForm.patchValue({ project_id: projectId });
    }
    this.reloadWorkOrders(projectId || undefined);
  }

  reloadWorkOrders(projectId?: string) {
    this.workOrdersService.getWorkOrders(projectId).subscribe({
      next: (list) => this.workOrders.set(list),
    });
  }

  private notify(message: string, type: 'success' | 'error') {
    this.feedbackMessage.set(message);
    this.feedbackType.set(type);
  }

  onCreateWorkOrder() {
    if (this.createForm.invalid) return;
    this.creatingWo.set(true);

    const raw = this.createForm.getRawValue();
    const project = this.projects().find((item) => item.id === raw.project_id);

    const payload: CreateWorkOrderPayload = {
      project_id: raw.project_id,
      ...(project?.site_id ? { site_id: project.site_id } : {}),
      title: raw.title.trim(),
      type: 'CORRECTIVE',
      status: raw.status,
      assigned_to: raw.assigned_user_id || undefined,
      ...(raw.description.trim() ? { description: raw.description.trim() } : {}),
      ...(raw.scheduled_at ? { scheduled_at: new Date(raw.scheduled_at).toISOString() } : {}),
    };

    this.workOrdersService.createWorkOrder(payload).subscribe({
      next: (created) => {
        this.creatingWo.set(false);
        this.showCreateForm.set(false);
        this.createForm.patchValue({
          title: '',
          description: '',
          assigned_user_id: '',
          scheduled_at: '',
          status: 'PLANNED',
        });
        this.notify(`Intervention « ${created.title} » créée.`, 'success');
        this.reloadWorkOrders(this.selectedProjectId() || undefined);
      },
      error: (err) => {
        this.creatingWo.set(false);
        this.notify(err?.error?.message || 'Erreur lors de la création.', 'error');
      },
    });
  }

  selectWorkOrder(wo: WorkOrder) {
    this.activeWorkOrder.set(wo);
    this.feedbackMessage.set(null);
    this.reportForm.patchValue({
      status: wo.status,
      report_summary: wo.report_summary ?? '',
    });
  }

  clearSelection() {
    this.activeWorkOrder.set(null);
  }

  printSheet() {
    window.print();
  }

  onDeleteWorkOrder(wo: WorkOrder) {
    if (!window.confirm(`Supprimer l'intervention « ${wo.title} » ?`)) return;

    this.workOrdersService.deleteWorkOrder(wo.id).subscribe({
      next: () => {
        if (this.activeWorkOrder()?.id === wo.id) {
          this.activeWorkOrder.set(null);
        }
        this.notify(`Intervention « ${wo.title} » supprimée.`, 'success');
        this.reloadWorkOrders(this.selectedProjectId() || undefined);
      },
      error: (err: HttpErrorResponse) => {
        this.notify(err?.error?.message || 'Erreur lors de la suppression.', 'error');
      },
    });
  }

  saveReport(wo: WorkOrder) {
    if (this.reportForm.invalid) return;
    this.workOrdersService.updateWorkOrder(wo.id, this.reportForm.getRawValue()).subscribe({
      next: () => {
        this.notify('Rapport d’intervention enregistré.', 'success');
        this.reloadWorkOrders(this.selectedProjectId() || undefined);
      },
      error: (err) => {
        this.notify(err?.error?.message || 'Erreur lors de la mise à jour.', 'error');
      },
    });
  }

  saveTimeLog(wo: WorkOrder) {
    const currentUser = this.authService.user();
    if (this.timeForm.invalid || !currentUser) return;

    this.workOrdersService
      .addTimeLog({
        project_id: wo.project_id,
        work_order_id: wo.id,
        user_id: currentUser.id,
        hours: this.timeForm.getRawValue().hours,
      })
      .subscribe({
        next: () => {
          this.notify('Heures enregistrées sur l’intervention.', 'success');
          this.timeForm.reset({ hours: 1 });
          this.reloadWorkOrders(this.selectedProjectId() || undefined);
        },
        error: (err) => {
          this.notify(err?.error?.message || 'Erreur lors de l’ajout des heures.', 'error');
        },
      });
  }

  saveStockConsumption(wo: WorkOrder) {
    if (this.stockForm.invalid) return;
    const { product_id, quantity } = this.stockForm.getRawValue();

    this.workOrdersService
      .consumeStock({
        product_id,
        project_id: wo.project_id,
        work_order_id: wo.id,
        quantity,
      })
      .subscribe({
        next: () => {
          this.notify('Stock consommé et imputé au projet.', 'success');
          this.stockForm.reset({ product_id: '', quantity: 1 });
          this.workOrdersService.getProducts().subscribe({
            next: (list) => this.products.set(list),
          });
        },
        error: (err) => {
          this.notify(err?.error?.message || 'Erreur de consommation stock.', 'error');
        },
      });
  }

  saveExtraCost(wo: WorkOrder) {
    if (this.costForm.invalid) return;
    const { label, amount, is_billable_to_client } = this.costForm.getRawValue();

    this.workOrdersService
      .addExtraCost({
        project_id: wo.project_id,
        work_order_id: wo.id,
        label,
        amount,
        is_billable_to_client,
      })
      .subscribe({
        next: () => {
          this.notify('Frais annexe ajouté.', 'success');
          this.costForm.reset({ label: '', amount: 0, is_billable_to_client: false });
        },
        error: (err) => {
          this.notify(err?.error?.message || 'Erreur lors de l’ajout du frais.', 'error');
        },
      });
  }
}