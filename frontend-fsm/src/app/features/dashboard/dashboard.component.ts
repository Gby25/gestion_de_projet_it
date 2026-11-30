import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { PlatformSettingsService } from '../../core/services/platform-settings.service';
import { DashboardService, DashboardWorkOrder, TechnicalDashboardResponse } from './dashboard.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <section class="dashboard">
      <header class="page-header">
        <div>
          <span class="eyebrow">BuildNet FSM</span>
          <h1>Tableau de bord technique</h1>
          <p>
            @if (isTechnician()) {
              Vos interventions ouvertes et en cours.
            } @else {
              Vue opérationnelle des chantiers, des marges et des alertes.
            }
          </p>
        </div>
        <button type="button" class="btn-outline" (click)="load()">Actualiser</button>
      </header>

      @if (loading()) {
        <div class="state-card" role="status">Chargement du tableau de bord…</div>
      } @else if (errorMessage(); as message) {
        <div class="state-card error" role="alert">
          <span>{{ message }}</span>
          <button type="button" class="btn-outline" (click)="load()">Réessayer</button>
        </div>
      } @else if (isTechnician()) {
        <section class="panel">
          <div class="section-heading">
            <div>
              <h2>Mes interventions</h2>
              <p>Interventions qui vous sont assignées ou auxquelles vous avez contribué.</p>
            </div>
            <a class="btn-primary link-button" routerLink="/work-orders">Ouvrir les rapports terrain</a>
          </div>
          <div class="work-order-list">
            @for (workOrder of technicianWorkOrders(); track workOrder.id) {
              <article class="work-order">
                <div class="work-order-title">
                  <strong>{{ workOrder.title || 'Intervention sans titre' }}</strong>
                  <span class="status" [class]="statusClass(workOrder.status)">{{ workOrder.status }}</span>
                </div>
                <div class="meta">
                  <span>{{ workOrder.project_code }} · {{ workOrder.project_title }}</span>
                  <span>{{ workOrder.scheduled_at ? (workOrder.scheduled_at | date:'dd/MM/yyyy HH:mm') : 'Date non planifiée' }}</span>
                </div>
                <div class="meta">
                  <span>Assigné à : {{ workOrder.assigned_technician_name || 'Non assigné' }}</span>
                  @if (workOrder.workers_names) {
                    <span>Intervenants : {{ workOrder.workers_names }}</span>
                  }
                </div>
              </article>
            } @empty {
              <div class="empty-state">Aucune intervention ouverte ou en cours ne vous est assignée.</div>
            }
          </div>
        </section>
      } @else if (dashboard(); as data) {
        <div class="kpi-grid">
          <article class="kpi-card blue">
            <span>Projets & interventions actifs</span>
            <strong>{{ data.kpis.active_projects }} <small>projets</small></strong>
            <p>{{ data.kpis.open_work_orders }} intervention(s) ouverte(s) ou en cours</p>
          </article>
          <article class="kpi-card green">
            <span>Marge réelle globale</span>
            <strong [class.negative]="data.kpis.actual_margin_amount < 0">
              {{ data.kpis.actual_margin_amount | number:'1.0-0' }} {{ currencySymbol() }}
            </strong>
            <p>Taux de marge : {{ data.kpis.actual_margin_rate | number:'1.1-1' }} %</p>
            <p>Facturé : {{ data.kpis.total_billed | number:'1.0-0' }} {{ currencySymbol() }} · Coût réel : {{ data.kpis.total_actual_cost | number:'1.0-0' }} {{ currencySymbol() }}</p>
          </article>
          <article class="kpi-card blue">
            <span>Heures terrain cumulées</span>
            <strong>{{ data.kpis.total_hours | number:'1.0-1' }} <small>h</small></strong>
            <p>Temps enregistré sur les projets</p>
          </article>
          <article class="kpi-card" [class.alert]="data.kpis.low_stock_count > 0">
            <span>Alertes stock bas</span>
            <strong>{{ data.kpis.low_stock_count }}</strong>
            <p>Produit(s) au seuil d’alerte ou en dessous</p>
          </article>
        </div>

        <section class="panel">
          <div class="section-heading">
            <div>
              <h2>Budget estimé, coût réel & marge par projet</h2>
              <p>Montants calculés à partir des consommations, heures et frais enregistrés.</p>
            </div>
          </div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Projet</th><th>Statut</th><th>Budget estimé</th><th>Coût réel</th><th>Marge réelle</th><th>Taux</th>
                </tr>
              </thead>
              <tbody>
                @for (project of data.projects; track project.id) {
                  <tr class="clickable" tabindex="0" (click)="openProject(project.id)" (keydown.enter)="openProject(project.id)">
                    <td><strong>{{ project.code }}</strong><small>{{ project.title }}</small></td>
                    <td><span class="status" [class]="statusClass(project.status)">{{ project.status }}</span></td>
                    <td>{{ project.estimated_total_cost | number:'1.0-0' }} {{ currencySymbol() }}</td>
                    <td>{{ project.actual_total_cost | number:'1.0-0' }} {{ currencySymbol() }}</td>
                    <td [class.positive]="project.actual_margin_amount >= 0" [class.negative]="project.actual_margin_amount < 0">
                      {{ project.actual_margin_amount | number:'1.0-0' }} {{ currencySymbol() }}
                    </td>
                    <td [class.positive]="project.actual_margin_rate >= 0" [class.negative]="project.actual_margin_rate < 0">
                      {{ project.actual_margin_rate | number:'1.1-1' }} %
                    </td>
                  </tr>
                } @empty {
                  <tr><td colspan="6" class="empty-state">Aucun projet à afficher.</td></tr>
                }
              </tbody>
            </table>
          </div>
        </section>

        <div class="content-grid">
          <section class="panel">
            <div class="section-heading">
              <div>
                <h2>Interventions & techniciens</h2>
                <p>Interventions récentes et prioritaires.</p>
              </div>
              <a class="btn-primary link-button" routerLink="/work-orders">Rapports terrain</a>
            </div>
            <div class="work-order-list">
              @for (workOrder of data.work_orders; track workOrder.id) {
                <article class="work-order">
                  <div class="work-order-title">
                    <strong>{{ workOrder.title || 'Intervention sans titre' }}</strong>
                    <span class="status" [class]="statusClass(workOrder.status)">{{ workOrder.status }}</span>
                  </div>
                  <div class="meta">
                    <span>{{ workOrder.project_code }} · {{ workOrder.project_title }}</span>
                    <span>{{ workOrder.scheduled_at ? (workOrder.scheduled_at | date:'dd/MM/yyyy HH:mm') : 'Non planifiée' }}</span>
                  </div>
                  <div class="meta">
                    <span>Référent : {{ workOrder.assigned_technician_name || 'Non assigné' }}</span>
                    @if (workOrder.workers_names) {
                      <span>Intervenants : {{ workOrder.workers_names }}</span>
                    }
                  </div>
                </article>
              } @empty {
                <div class="empty-state">Aucune intervention à afficher.</div>
              }
            </div>
            @if (data.technicians.length > 0) {
              <h3 class="subheading">Charge des techniciens</h3>
              <div class="technician-list">
                @for (technician of data.technicians; track technician.id) {
                  <div class="technician-row">
                    <strong>{{ technician.full_name }}</strong>
                    <span>{{ technician.total_hours | number:'1.0-1' }} h</span>
                    <span>{{ technician.work_orders_touched }} intervention(s)</span>
                  </div>
                }
              </div>
            }
          </section>

          <section class="panel stock-panel">
            <div class="section-heading">
              <div>
                <h2>Radar stock bas</h2>
                <p>Produits au niveau du seuil ou en rupture.</p>
              </div>
              <a class="btn-outline link-button" routerLink="/inventory">Ouvrir le stock</a>
            </div>
            <div class="stock-list">
              @for (product of data.low_stock_products; track product.id) {
                <div class="stock-row">
                  <div><strong>{{ product.name }}</strong><small>{{ product.sku }}</small></div>
                  <span [class.negative]="product.stock_quantity === 0" [class.stock-warning]="product.stock_quantity > 0">
                    {{ product.stock_quantity }} / {{ product.min_stock_alert }}
                  </span>
                </div>
              } @empty {
                <div class="empty-state">Aucune alerte stock. Les niveaux sont suffisants.</div>
              }
            </div>
          </section>
        </div>
      }
    </section>
  `,
  styles: [`
    .dashboard { display:grid; gap:1.25rem; }
    .page-header,.section-heading { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
    .page-header h1 { margin:.15rem 0; color:var(--primary); }
    .page-header p,.section-heading p { margin:.2rem 0 0; color:var(--text-muted); }
    .eyebrow { color:var(--accent); font-weight:700; font-size:.78rem; text-transform:uppercase; letter-spacing:.08em; }
    .kpi-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:1rem; }
    .kpi-card,.panel,.state-card { background:var(--bg-surface); border:1px solid var(--border); border-radius:var(--radius-md); box-shadow:var(--shadow-sm); }
    .kpi-card { padding:1.1rem; border-top:4px solid var(--primary); }
    .kpi-card.green { border-top-color:var(--accent); }
    .kpi-card.alert { border-top-color:#b91c1c; }
    .kpi-card>span { display:block; color:var(--text-muted); font-weight:600; font-size:.88rem; }
    .kpi-card>strong { display:block; margin:.6rem 0 .25rem; color:var(--primary); font-size:1.7rem; }
    .kpi-card.green>strong { color:var(--accent); }
    .kpi-card>strong.negative { color:#b91c1c; }
    .kpi-card small { font-size:.95rem; }
    .kpi-card p { margin:0; color:var(--text-muted); font-size:.82rem; }
    .panel { padding:1.2rem; min-width:0; }
    .panel h2 { margin:0; color:var(--primary); font-size:1.08rem; }
    .table-wrap { overflow:auto; margin-top:1rem; }
    table { width:100%; min-width:720px; border-collapse:collapse; }
    th,td { padding:.75rem .65rem; border-bottom:1px solid var(--border); text-align:left; white-space:nowrap; }
    th { color:var(--text-muted); font-size:.82rem; background:var(--bg-subtle); }
    td small,.stock-row small { display:block; margin-top:.15rem; color:var(--text-muted); white-space:normal; }
    .clickable { cursor:pointer; }
    .clickable:hover { background:var(--bg-subtle); }
    .positive { color:var(--accent); font-weight:700; }
    .negative { color:#b91c1c; font-weight:700; }
    .content-grid { display:grid; grid-template-columns:minmax(0,1.5fr) minmax(280px,1fr); gap:1.25rem; align-items:start; }
    .work-order-list,.stock-list,.technician-list { display:grid; gap:.65rem; margin-top:.9rem; }
    .work-order { padding:.8rem; border:1px solid var(--border); border-radius:var(--radius-md); }
    .work-order-title,.meta,.stock-row,.technician-row { display:flex; justify-content:space-between; align-items:center; gap:.75rem; }
    .work-order-title { align-items:flex-start; }
    .meta { justify-content:flex-start; flex-wrap:wrap; margin-top:.45rem; color:var(--text-muted); font-size:.82rem; }
    .status { padding:.2rem .55rem; background:var(--bg-subtle); color:var(--primary); border-radius:999px; font-size:.72rem; font-weight:700; }
    .status-progress { color:#0f4c81; background:#e6f0f8; }
    .status-done { color:var(--accent); background:#dcfce7; }
    .status-warning { color:#9a6700; background:#fff4ce; }
    .btn-primary,.btn-outline { display:inline-flex; align-items:center; justify-content:center; text-decoration:none; padding:.55rem .8rem; border-radius:var(--radius-md); white-space:nowrap; }
    .btn-primary { background:var(--primary); color:white; }
    .btn-outline { background:var(--bg-surface); color:var(--primary); border:1px solid var(--border); }
    .subheading { margin:1.2rem 0 .2rem; color:var(--primary); font-size:.95rem; }
    .technician-row { padding:.6rem 0; border-bottom:1px solid var(--border); font-size:.86rem; }
    .technician-row span { color:var(--text-muted); }
    .stock-row { padding:.65rem 0; border-bottom:1px solid var(--border); }
    .stock-warning { color:#9a6700; font-weight:700; }
    .empty-state { padding:1rem; color:var(--text-muted); text-align:center; }
    .state-card { display:flex; justify-content:space-between; align-items:center; gap:1rem; padding:1.25rem; color:var(--text-muted); }
    .state-card.error { color:#b91c1c; border-color:#fecaca; }
    @media(max-width:1000px) { .kpi-grid { grid-template-columns:repeat(2,minmax(0,1fr)); } .content-grid { grid-template-columns:1fr; } }
    @media(max-width:600px) { .kpi-grid { grid-template-columns:1fr; } .page-header,.section-heading { align-items:flex-start; flex-direction:column; } .technician-row { align-items:flex-start; flex-direction:column; gap:.2rem; } }
  `],
})
export class DashboardComponent implements OnInit {
  private readonly dashboardService = inject(DashboardService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly platformSettings = inject(PlatformSettingsService);

  readonly loading = signal(true);
  readonly errorMessage = signal<string | null>(null);
  readonly dashboard = signal<TechnicalDashboardResponse | null>(null);
  readonly technicianWorkOrders = signal<DashboardWorkOrder[]>([]);
  readonly isTechnician = signal(this.auth.hasRole('TECHNICIAN'));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.errorMessage.set(null);
    if (this.isTechnician()) {
      this.dashboardService.getTechnicianDashboard().subscribe({
        next: result => {
          this.technicianWorkOrders.set(result.work_orders);
          this.loading.set(false);
        },
        error: (error: HttpErrorResponse) => this.handleError(error),
      });
      return;
    }

    this.dashboardService.getTechnicalDashboard().subscribe({
      next: result => {
        this.dashboard.set(result);
        this.loading.set(false);
      },
      error: (error: HttpErrorResponse) => this.handleError(error),
    });
  }

  openProject(projectId: string): void {
    void this.router.navigate(['/projects'], { queryParams: { projectId } });
  }

  statusClass(status: string): string {
    if (['COMPLETED', 'CLOSED', 'DONE'].includes(status)) return 'status-done';
    if (['PLANNED', 'ASSIGNED', 'OPEN', 'ON_HOLD'].includes(status)) return 'status-warning';
    return 'status-progress';
  }

  currencySymbol(): string {
    return this.platformSettings.country()?.currency_symbol || 'FCFA';
  }

  private handleError(error: HttpErrorResponse): void {
    this.errorMessage.set(error.error?.message || 'Impossible de charger le tableau de bord.');
    this.loading.set(false);
  }
}
