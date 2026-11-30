import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../../core/services/auth.service';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category?: string | null;
  unit?: string | null;
  stock_quantity: number;
  min_stock_alert: number;
  unit_purchase_cost: number;
}

export interface CreateProductPayload {
  sku: string;
  name: string;
  category?: string;
  unit?: string;
  stock_quantity: number;
  min_stock_alert: number;
  unit_purchase_cost: number;
}

export interface StockEntryPayload {
  product_id: string;
  quantity: number;
  unit_cost?: number;
}

@Injectable({ providedIn: 'root' })
export class InventoryService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);
  private readonly baseUrl = environment.apiUrl;

  getProducts(): Observable<Product[]> {
    return this.http.get<Product[]>(`${this.baseUrl}/products`);
  }

  createProduct(payload: CreateProductPayload): Observable<Product> {
    return this.http.post<Product>(`${this.baseUrl}/products`, payload);
  }

  addStockEntry(payload: StockEntryPayload) {
    const { product_id, quantity, unit_cost } = payload;
    return this.http.post(
      `${this.baseUrl}/products/${encodeURIComponent(product_id)}/stock-in`,
      {
        quantity,
        unit_cost,
        user_id: this.auth.user()?.id,
      }
    );
  }
}