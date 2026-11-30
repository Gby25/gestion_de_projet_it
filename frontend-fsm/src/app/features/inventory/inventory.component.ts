import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { InventoryService, Product } from './inventory.service';

@Component({
  selector: 'app-inventory',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  template: `
    <section class="page">
      <div class="page-header">
        <div>
          <h2>Stock & Catalogue Matériel</h2>
          <p>Gérez vos équipements, les coûts d'achat unitaires et les entrées en stock.</p>
        </div>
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

      <div class="top-forms-grid">
        <!-- Création d'un produit -->
        <form [formGroup]="productForm" (ngSubmit)="onCreateProduct()" class="card-panel">
          <h3>Nouveau produit</h3>

          <div class="row-2">
            <div class="field">
              <label for="sku">Référence (SKU)</label>
              <input id="sku" type="text" formControlName="sku" placeholder="Ex. SW-POE-8P" />
            </div>

            <div class="field">
              <label for="category">Catégorie</label>
              <input id="category" type="text" formControlName="category" placeholder="Ex. Réseau / CCTV" />
            </div>
          </div>

          <div class="field">
            <label for="name">Désignation</label>
            <input id="name" type="text" formControlName="name" placeholder="Ex. Switch PoE 8 ports" />
          </div>

          <div class="row-3">
            <div class="field">
              <label for="stock_quantity">Stock initial</label>
              <input id="stock_quantity" type="number" min="0" formControlName="stock_quantity" />
            </div>

            <div class="field">
              <label for="min_stock_alert">Seuil alerte</label>
              <input id="min_stock_alert" type="number" min="0" formControlName="min_stock_alert" />
            </div>

            <div class="field">
              <label for="unit_purchase_cost">Coût achat unit.</label>
              <input id="unit_purchase_cost" type="number" min="0" formControlName="unit_purchase_cost" />
            </div>
          </div>

          <button type="submit" class="btn-accent" [disabled]="productForm.invalid || savingProduct()">
            {{ savingProduct() ? 'Création...' : 'Ajouter au catalogue' }}
          </button>
        </form>

        <!-- Entrée de stock -->
        <form [formGroup]="entryForm" (ngSubmit)="onAddStockEntry()" class="card-panel">
          <h3>Entrée de stock (Réapprovisionnement)</h3>

          <div class="field">
            <label for="entryProduct">Produit concerné</label>
            <select id="entryProduct" formControlName="product_id">
              <option value="">-- Choisir un produit --</option>
              @for (p of products(); track p.id) {
                <option [value]="p.id">{{ p.sku }} — {{ p.name }} ({{ p.stock_quantity }})</option>
              }
            </select>
          </div>

          <div class="row-2">
            <div class="field">
              <label for="entryQty">Quantité reçue</label>
              <input id="entryQty" type="number" min="1" formControlName="quantity" />
            </div>

            <div class="field">
              <label for="entryCost">Coût unitaire (optionnel)</label>
              <input id="entryCost" type="number" min="0" formControlName="unit_cost" placeholder="Optionnel" />
            </div>
          </div>

          <button type="submit" class="btn-primary" [disabled]="entryForm.invalid || savingEntry()">
            {{ savingEntry() ? 'Enregistrement...' : 'Valider l’entrée en stock' }}
          </button>
        </form>
      </div>

      <!-- Liste des produits -->
      <div class="table-card">
        <div class="table-header">
          <h3>État du stock ({{ products().length }})</h3>
        </div>

        <div
          class="table-responsive"
          role="region"
          aria-label="État du stock, faire défiler horizontalement pour voir toutes les colonnes"
          tabindex="0"
        >
          <table>
            <thead>
              <tr>
                <th>SKU</th>
                <th>Produit</th>
                <th>Catégorie</th>
                <th>Stock dispo</th>
                <th>Seuil alerte</th>
                <th>Coût unit.</th>
                <th>État</th>
              </tr>
            </thead>
            <tbody>
              @for (p of products(); track p.id) {
                <tr>
                  <td><strong>{{ p.sku }}</strong></td>
                  <td>{{ p.name }}</td>
                  <td>{{ p.category || '—' }}</td>
                  <td><strong>{{ p.stock_quantity }}</strong></td>
                  <td>{{ p.min_stock_alert }}</td>
                  <td>{{ p.unit_purchase_cost | number:'1.0-0' }}</td>
                  <td>
                    @if (p.stock_quantity <= p.min_stock_alert) {
                      <span class="pill danger">Stock bas</span>
                    } @else {
                      <span class="pill ok">Disponible</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="empty-cell">Aucun produit enregistré pour le moment.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </section>
  `,
  styles: [`
    .page-header {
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

    .top-forms-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 320px), 1fr));
      gap: 1.15rem;
      margin-bottom: 1.5rem;
      min-width: 0;
    }

    .card-panel {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      padding: 1.25rem;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 0.85rem;
    }

    .card-panel h3 {
      margin: 0;
      color: var(--primary);
      font-size: 1.05rem;
    }

    .row-2 {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.75rem;
    }

    .row-3 {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 0.75rem;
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

    .table-card {
      background: var(--bg-surface);
      border: 1px solid var(--border);
      border-radius: var(--radius-md);
      box-shadow: var(--shadow-sm);
      overflow: hidden;
    }

    .table-header {
      padding: 1rem 1.25rem;
      border-bottom: 1px solid var(--border);
      background: var(--bg-subtle);
    }

    .table-header h3 {
      margin: 0;
      color: var(--primary);
      font-size: 1rem;
    }

    .table-responsive {
      overflow-x: auto;
      max-width: 100%;
      -webkit-overflow-scrolling: touch;
    }

    table {
      width: 100%;
      min-width: 680px;
      border-collapse: collapse;
      font-size: 0.9rem;
    }

    .table-responsive:focus-visible {
      outline: 3px solid var(--primary);
      outline-offset: -3px;
    }

    @media (max-width: 600px) {
      .card-panel {
        padding: 1rem;
      }

      .table-header {
        padding: .85rem 1rem;
      }

      th,
      td {
        padding: .7rem .75rem;
      }
    }

    th, td {
      padding: 0.8rem 1rem;
      text-align: left;
      border-bottom: 1px solid var(--border);
    }

    th {
      color: var(--primary);
      font-weight: 700;
      font-size: 0.82rem;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      background: #ffffff;
    }

    tbody tr:hover {
      background: #f9fcff;
    }

    .pill {
      display: inline-block;
      padding: 0.22rem 0.6rem;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 700;
    }

    .pill.ok {
      background: var(--accent-soft);
      color: var(--accent);
    }

    .pill.danger {
      background: var(--danger-soft);
      color: var(--danger);
    }

    .empty-cell {
      text-align: center;
      color: var(--text-muted);
      padding: 1.5rem;
    }
  `]
})
export class InventoryComponent implements OnInit {
  private readonly inventoryService = inject(InventoryService);
  private readonly fb = inject(FormBuilder);

  readonly products = signal<Product[]>([]);
  readonly savingProduct = signal(false);
  readonly savingEntry = signal(false);
  readonly feedbackMessage = signal<string | null>(null);
  readonly feedbackType = signal<'success' | 'error'>('success');

  readonly productForm = this.fb.nonNullable.group({
    sku: ['', [Validators.required]],
    name: ['', [Validators.required]],
    category: ['', [Validators.required]],
    stock_quantity: [10, [Validators.required, Validators.min(0)]],
    min_stock_alert: [2, [Validators.required, Validators.min(0)]],
    unit_purchase_cost: [0, [Validators.required, Validators.min(0)]],
  });

  readonly entryForm = this.fb.nonNullable.group({
    product_id: ['', [Validators.required]],
    quantity: [1, [Validators.required, Validators.min(1)]],
    unit_cost: [null as number | null],
  });

  ngOnInit() {
    this.loadProducts();
  }

  loadProducts() {
    this.inventoryService.getProducts().subscribe({
      next: (list) => this.products.set(list),
      error: (err) => {
        this.notify(err?.error?.message || 'Impossible de charger les produits.', 'error');
      },
    });
  }

  private notify(message: string, type: 'success' | 'error') {
    this.feedbackMessage.set(message);
    this.feedbackType.set(type);
  }

  onCreateProduct() {
    if (this.productForm.invalid) return;
    this.savingProduct.set(true);

    this.inventoryService.createProduct(this.productForm.getRawValue()).subscribe({
      next: () => {
        this.savingProduct.set(false);
        this.notify('Produit ajouté au catalogue.', 'success');
        this.productForm.reset({
          sku: '',
          name: '',
          category: '',
          stock_quantity: 10,
          min_stock_alert: 2,
          unit_purchase_cost: 0,
        });
        this.loadProducts();
      },
      error: (err) => {
        this.savingProduct.set(false);
        this.notify(err?.error?.message || 'Erreur lors de la création du produit.', 'error');
      },
    });
  }

  onAddStockEntry() {
    if (this.entryForm.invalid) return;
    this.savingEntry.set(true);

    const { product_id, quantity, unit_cost } = this.entryForm.getRawValue();
    this.inventoryService
      .addStockEntry({
        product_id,
        quantity,
        unit_cost: unit_cost ?? undefined,
      })
      .subscribe({
        next: () => {
          this.savingEntry.set(false);
          this.notify('Entrée en stock enregistrée.', 'success');
          this.entryForm.reset({ product_id: '', quantity: 1, unit_cost: null });
          this.loadProducts();
        },
        error: (err) => {
          this.savingEntry.set(false);
          this.notify(err?.error?.message || 'Erreur lors de l’entrée en stock.', 'error');
        },
      });
  }
}