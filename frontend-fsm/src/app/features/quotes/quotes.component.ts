import { CommonModule } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { HttpErrorResponse } from '@angular/common/http';
import { ProjectsService, Client, Project } from '../projects/projects.service';
import { InventoryService, Product } from '../inventory/inventory.service';
import { Quote, QuoteStatus, QuotesService } from './quotes.service';
import { PlatformSettingsService } from '../../core/services/platform-settings.service';

@Component({
  selector: 'app-quotes',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <div class="page-header">
        <div>
          <h2>Devis</h2>
          <p>Créez, suivez et gérez vos propositions commerciales.</p>
          @if (platformSettings.country(); as country) {
            <p class="global-country">Paramètre global : {{ country.name }} · {{ country.currency_code }} ({{ country.currency_symbol }})</p>
          }
        </div>
        <button type="button" class="btn-accent" (click)="showCreate.update(v => !v)">
          {{ showCreate() ? 'Fermer' : '+ Nouveau devis' }}
        </button>
      </div>

      @if (feedback(); as msg) {
        <div class="feedback-banner" [class.is-success]="feedbackType() === 'success'" [class.is-error]="feedbackType() === 'error'">
          {{ msg }}
        </div>
      }

      @if (showCreate()) {
        <form [formGroup]="quoteForm" (ngSubmit)="createQuote()" class="card-panel">
          <h3>Nouveau devis</h3>
          <div class="row-3">
            <div class="field">
              <label>Client *</label>
              <select formControlName="client_id" (change)="onClientChange($event)">
                <option value="">-- Client --</option>
                @for (client of clients(); track client.id) {
                  <option [value]="client.id">{{ client.name }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Projet</label>
              <select formControlName="project_id">
                <option value="">-- Aucun projet --</option>
                @for (project of projects(); track project.id) {
                  <option [value]="project.id">{{ project.code }} - {{ project.title }}</option>
                }
              </select>
            </div>
            <div class="field">
              <label>Validité</label>
              <input type="date" formControlName="valid_until">
            </div>
          </div>

          <div class="row-2">
            <div class="field">
              <label>Titre *</label>
              <input type="text" formControlName="title" placeholder="Installation CCTV">
            </div>
            <div class="field">
              <label>TVA du pays ({{ platformSettings.country()?.name || '…' }})</label>
              <div class="readonly-value">{{ platformSettings.country()?.tax_rate ?? '…' }} %</div>
            </div>
          </div>

          <div class="items-head">
            <h4>Lignes du devis</h4>
            <button type="button" class="btn-outline" (click)="addItem()">+ Ajouter une ligne</button>
          </div>

          <div formArrayName="items" class="items-list">
            @for (item of items.controls; track $index) {
              <div [formGroupName]="$index" class="item-row">
                <div class="field">
                  <label>Produit du catalogue</label>
                  <select formControlName="product_id" (change)="onProductChange($index)">
                    <option value="">Ligne personnalisée</option>
                    @for (product of products(); track product.id) {
                      <option [value]="product.id">{{ product.sku }} - {{ product.name }}</option>
                    }
                  </select>
                </div>
                <div class="field description">
                  <label>Description *</label>
                  <input type="text" formControlName="description">
                </div>
                <div class="field">
                  <label>Quantité *</label>
                  <input type="number" min="0.001" step="0.001" formControlName="quantity">
                </div>
                <div class="field">
                  <label>Prix unitaire *</label>
                  <input type="number" min="0" step="0.01" formControlName="unit_price">
                </div>
                <button type="button" class="remove" (click)="removeItem($index)" [disabled]="items.length === 1">Supprimer</button>
              </div>
            }
          </div>

          <div class="field">
            <label>Notes</label>
            <textarea rows="3" formControlName="notes"></textarea>
          </div>

          <div class="totals">
            <span>Sous-total : <strong>{{ subtotal() | number:'1.2-2' }} {{ currentCurrencySymbol() }}</strong></span>
            <span>TVA : <strong>{{ taxAmount() | number:'1.2-2' }} {{ currentCurrencySymbol() }}</strong></span>
            <span class="grand">Total TTC : <strong>{{ total() | number:'1.2-2' }} {{ currentCurrencySymbol() }}</strong></span>
          </div>

          <button type="submit" class="btn-accent" [disabled]="quoteForm.invalid || saving() || !platformSettings.country()">
            {{ saving() ? 'Création...' : 'Créer le devis' }}
          </button>
        </form>
      }

      <div class="table-card">
        <div class="table-header">
          <h3>Liste des devis ({{ quotes().length }})</h3>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Numéro</th>
                <th>Titre</th>
                <th>Client</th>
                <th>Statut</th>
                <th>Total TTC</th>
                <th>Validité</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (quote of quotes(); track quote.id) {
                <tr>
                  <td><strong>{{ quote.quote_number }}</strong></td>
                  <td>{{ quote.title }}</td>
                  <td>{{ quote.client_name || '—' }}</td>
                  <td>
                    <select [value]="quote.status" (change)="changeStatus(quote, $event)">
                      <option value="DRAFT">Brouillon</option>
                      <option value="SENT">Envoyé</option>
                      <option value="ACCEPTED">Accepté</option>
                      <option value="REFUSED">Refusé</option>
                      <option value="EXPIRED">Expiré</option>
                    </select>
                  </td>
                  <td><strong>{{ quote.total | number:'1.2-2' }} {{ quote.currency_symbol || '€' }}</strong></td>
                  <td>{{ quote.valid_until ? (quote.valid_until | date:'dd/MM/yyyy') : '—' }}</td>
                  <td>
                    <button type="button" class="btn-outline" (click)="openQuote(quote)">Voir</button>
                    <button type="button" class="btn-danger-outline" (click)="deleteQuote(quote)">Supprimer</button>
                  </td>
                </tr>
              } @empty {
                <tr><td colspan="7" class="empty">Aucun devis enregistré.</td></tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      @if (selectedQuote(); as quote) {
        <aside class="quote-detail card-panel">
          <div class="detail-head">
            <h3>{{ quote.quote_number }} - {{ quote.title }}</h3>
            <button type="button" class="btn-outline" (click)="selectedQuote.set(null)">Fermer</button>
          </div>
          @for (item of quote.items || []; track item.id || $index) {
            <div class="detail-line">
              <span>{{ item.description }}</span>
              <span>{{ item.quantity }} x {{ item.unit_price | number:'1.2-2' }} {{ quote.currency_symbol || '€' }}</span>
              <strong>{{ item.total | number:'1.2-2' }} {{ quote.currency_symbol || '€' }}</strong>
            </div>
          }
        </aside>
      }
    </section>
  `,
  styles: [`
    .page-header { display:flex; justify-content:space-between; align-items:center; gap:1rem; margin-bottom:1rem; }
    .card-panel, .table-card { background:#fff; border:1px solid var(--border); border-radius:12px; padding:1.25rem; margin-bottom:1rem; }
    .row-2, .row-3 { display:grid; gap:1rem; }
    .row-2 { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .row-3 { grid-template-columns:repeat(3,minmax(0,1fr)); }
    .field { display:flex; flex-direction:column; gap:.35rem; margin-bottom:.8rem; }
    .global-country { color:var(--primary); font-weight:600; }
    .readonly-value { min-height:40px; padding:.6rem .75rem; background:var(--bg-subtle); border:1px solid var(--border); border-radius:8px; }
    .items-head, .detail-head { display:flex; align-items:center; justify-content:space-between; gap:1rem; }
    .item-row { display:grid; grid-template-columns:1.2fr 2fr .7fr .8fr auto; gap:.75rem; align-items:end; border-bottom:1px solid var(--border); }
    .table-responsive { overflow-x:auto; -webkit-overflow-scrolling:touch; }
    .remove { color:var(--danger); background:var(--danger-soft); height:42px; }
    .totals { display:flex; justify-content:flex-end; gap:1.5rem; padding:1rem; background:var(--bg-subtle); border-radius:8px; margin-bottom:1rem; }
    .totals .grand { color:var(--primary); }
    table { width:100%; border-collapse:collapse; }
    th, td { text-align:left; padding:.75rem; border-bottom:1px solid var(--border); }
    td select { min-width:120px; }
    .empty { text-align:center; color:var(--text-muted); }
    .quote-detail { position:sticky; bottom:1rem; }
    .detail-line { display:grid; grid-template-columns:2fr 1fr auto; gap:1rem; padding:.55rem 0; border-bottom:1px solid var(--border); }
    @media (max-width:900px) { .row-2,.row-3,.item-row { grid-template-columns:1fr; } .totals { flex-direction:column; } }
  `],
})
export class QuotesComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly quotesService = inject(QuotesService);
  private readonly projectsService = inject(ProjectsService);
  private readonly inventoryService = inject(InventoryService);
  readonly platformSettings = inject(PlatformSettingsService);

  readonly quotes = signal<Quote[]>([]);
  readonly clients = signal<Client[]>([]);
  readonly projects = signal<Project[]>([]);
  readonly products = signal<Product[]>([]);
  readonly showCreate = signal(false);
  readonly saving = signal(false);
  readonly selectedQuote = signal<Quote | null>(null);
  readonly feedback = signal<string | null>(null);
  readonly feedbackType = signal<'success' | 'error'>('success');

  readonly quoteForm = this.fb.nonNullable.group({
    client_id: [''],
    project_id: [''],
    title: ['', Validators.required],
    valid_until: [''],
    notes: [''],
    items: this.fb.array([
      this.createItem(),
    ]),
  });

  ngOnInit(): void {
    this.loadQuotes();
    this.platformSettings.loadCountry().subscribe({
      error: (err: HttpErrorResponse) => this.notify(err.error?.message || 'Impossible de charger le pays global.', 'error'),
    });
    this.projectsService.getClients().subscribe({ next: list => this.clients.set(list) });
    this.projectsService.getProjects().subscribe({ next: list => this.projects.set(list) });
    this.inventoryService.getProducts().subscribe({ next: list => this.products.set(list) });
  }

  get items(): FormArray {
    return this.quoteForm.controls.items;
  }

  private createItem() {
    return this.fb.group({
      product_id: [''],
      description: ['', Validators.required],
      quantity: [1, [Validators.required, Validators.min(0.001)]],
      unit_price: [0, [Validators.required, Validators.min(0)]],
    });
  }

  addItem(): void {
    this.items.push(this.createItem());
  }

  removeItem(index: number): void {
    if (this.items.length > 1) this.items.removeAt(index);
  }

  currentCurrencySymbol(): string {
    return this.platformSettings.country()?.currency_symbol || '';
  }

  onClientChange(event: Event): void {
    const clientId = (event.target as HTMLSelectElement).value;
    const matchingProject = this.projects().find(project => project.client_id === clientId);
    this.quoteForm.patchValue({ project_id: matchingProject?.id || '' });
  }

  onProductChange(index: number): void {
    const item = this.items.at(index);
    const productId = item.get('product_id')?.value as string;
    const product = this.products().find(value => value.id === productId);
    if (product) {
      item.patchValue({
        description: product.name,
        unit_price: Number(product.unit_purchase_cost) || 0,
      });
    }
  }

  subtotal(): number {
    return this.items.controls.reduce((sum, item) => {
      const value = item.getRawValue();
      return sum + (Number(value.quantity) || 0) * (Number(value.unit_price) || 0);
    }, 0);
  }

  taxAmount(): number {
    return this.subtotal() * (this.platformSettings.country()?.tax_rate || 0) / 100;
  }

  total(): number {
    return this.subtotal() + this.taxAmount();
  }

  loadQuotes(): void {
    this.quotesService.getQuotes().subscribe({
      next: list => this.quotes.set(list),
      error: (err: HttpErrorResponse) => this.notify(err.error?.message || 'Erreur lors du chargement.', 'error'),
    });
  }

  createQuote(): void {
    const country = this.platformSettings.country();
    if (this.quoteForm.invalid || !country) return;
    this.saving.set(true);
    const raw = this.quoteForm.getRawValue();
    this.quotesService.createQuote({
      ...(raw.client_id ? { client_id: raw.client_id } : {}),
      ...(raw.project_id ? { project_id: raw.project_id } : {}),
      title: raw.title.trim(),
      status: 'DRAFT',
      ...(raw.valid_until ? { valid_until: raw.valid_until } : {}),
      ...(raw.notes.trim() ? { notes: raw.notes.trim() } : {}),
      items: raw.items.map(item => ({
        ...(item.product_id ? { product_id: item.product_id } : {}),
        description: (item.description ?? '').trim(),
        quantity: Number(item.quantity),
        unit_price: Number(item.unit_price),
      })),
    }).subscribe({
      next: created => {
        this.saving.set(false);
        this.showCreate.set(false);
        this.quoteForm.reset({ client_id: '', project_id: '', title: '', valid_until: '', notes: '', items: undefined });
        while (this.items.length) this.items.removeAt(0);
        this.items.push(this.createItem());
        this.notify(`Devis « ${created.quote_number} » créé.`, 'success');
        this.loadQuotes();
      },
      error: (err: HttpErrorResponse) => {
        this.saving.set(false);
        this.notify(err.error?.message || 'Erreur lors de la création du devis.', 'error');
      },
    });
  }

  openQuote(quote: Quote): void {
    this.quotesService.getQuote(quote.id).subscribe({
      next: detail => this.selectedQuote.set(detail),
      error: (err: HttpErrorResponse) => this.notify(err.error?.message || 'Erreur lors du chargement du devis.', 'error'),
    });
  }

  changeStatus(quote: Quote, event: Event): void {
    const status = (event.target as HTMLSelectElement).value as QuoteStatus;
    this.quotesService.updateQuote(quote.id, { status }).subscribe({
      next: () => this.loadQuotes(),
      error: (err: HttpErrorResponse) => this.notify(err.error?.message || 'Erreur lors du changement de statut.', 'error'),
    });
  }

  deleteQuote(quote: Quote): void {
    if (!window.confirm(`Supprimer le devis « ${quote.quote_number} » ?`)) return;
    this.quotesService.deleteQuote(quote.id).subscribe({
      next: () => {
        if (this.selectedQuote()?.id === quote.id) this.selectedQuote.set(null);
        this.notify(`Devis « ${quote.quote_number} » supprimé.`, 'success');
        this.loadQuotes();
      },
      error: (err: HttpErrorResponse) => this.notify(err.error?.message || 'Erreur lors de la suppression.', 'error'),
    });
  }

  private notify(message: string, type: 'success' | 'error'): void {
    this.feedback.set(message);
    this.feedbackType.set(type);
  }
}
