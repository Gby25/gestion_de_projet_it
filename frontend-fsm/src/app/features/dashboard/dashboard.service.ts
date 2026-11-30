import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface TechnicalDashboardResponse {
  kpis: {
    active_projects: number;
    open_work_orders: number;
    total_billed: number;
    total_actual_cost: number;
    actual_margin_amount: number;
    actual_margin_rate: number;
    total_hours: number;
    low_stock_count: number;
  };
  projects: Array<{
    id: string;
    code: string;
    title: string;
    status: string;
    billed_amount: number;
    estimated_total_cost: number;
    actual_total_cost: number;
    actual_margin_amount: number;
    actual_margin_rate: number;
  }>;
  work_orders: DashboardWorkOrder[];
  low_stock_products: Array<{
    id: string;
    sku: string;
    name: string;
    stock_quantity: number;
    min_stock_alert: number;
  }>;
  technicians: Array<{
    id: string;
    full_name: string;
    total_hours: number;
    work_orders_touched: number;
  }>;
}

export interface DashboardWorkOrder {
  id: string;
  title: string | null;
  status: string;
  scheduled_at: string | null;
  project_code: string;
  project_title: string;
  assigned_technician_name: string | null;
  workers_names: string;
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/dashboard`;

  getTechnicalDashboard(): Observable<TechnicalDashboardResponse> {
    return this.http.get<TechnicalDashboardResponse>(`${this.baseUrl}/technical`);
  }

  getTechnicianDashboard(): Observable<{ work_orders: DashboardWorkOrder[] }> {
    return this.http.get<{ work_orders: DashboardWorkOrder[] }>(`${this.baseUrl}/technician`);
  }
}
