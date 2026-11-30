import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import type { Product } from '../inventory/inventory.service';

export type ProductItem = Product;
export type WorkOrderStatus = 'PLANNED' | 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CLOSED';
export type WorkOrderType = 'INSTALLATION' | 'PREVENTIVE' | 'CORRECTIVE';

export interface WorkOrder {
  id: string;
  project_id: string;
  site_id: string;
  type: string;
  title?: string;
  description?: string | null;
  status: WorkOrderStatus;
  report_summary?: string | null;
  scheduled_at?: string | null;
  workers_names?: string | null;
  assigned_technician_name?: string | null;
}

export interface WorkOrderReport {
  status: WorkOrderStatus;
  report_summary: string;
}

export interface TimeLogPayload {
  project_id: string;
  work_order_id: string;
  user_id: string;
  hours: number;
}

export interface StockConsumptionPayload {
  product_id: string;
  project_id: string;
  work_order_id: string;
  quantity: number;
  user_id?: string;
}

export interface ExtraCostPayload {
  project_id: string;
  work_order_id: string;
  label: string;
  amount: number;
  is_billable_to_client: boolean;
}

@Injectable({ providedIn: 'root' })
export class WorkOrdersService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getWorkOrders(projectId?: string): Observable<WorkOrder[]> {
    const options = projectId ? { params: { projectId } } : {};
    return this.http.get<WorkOrder[]>(`${this.baseUrl}/work-orders`, options);
  }

  getProducts(): Observable<ProductItem[]> {
    return this.http.get<ProductItem[]>(`${this.baseUrl}/products`);
  }

  updateWorkOrder(id: string, report: WorkOrderReport): Observable<WorkOrder> {
    return this.http.patch<WorkOrder>(
      `${this.baseUrl}/work-orders/${encodeURIComponent(id)}`,
      report
    );
  }

  addTimeLog(payload: TimeLogPayload): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/time-logs`, payload);
  }

  consumeStock(payload: StockConsumptionPayload): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/stock-movements/consume`, payload);
  }

  addExtraCost(payload: ExtraCostPayload): Observable<unknown> {
    return this.http.post(`${this.baseUrl}/extra-costs`, payload);
  }

  createWorkOrder(payload: CreateWorkOrderPayload): Observable<WorkOrder> {
    return this.http.post<WorkOrder>(`${this.baseUrl}/work-orders`, payload);
  }

  deleteWorkOrder(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/work-orders/${encodeURIComponent(id)}`);
  }

  getTechnicians(): Observable<TechnicianOption[]> {
    return this.http.get<TechnicianOption[]>(`${this.baseUrl}/auth/users`);
  }
}
export interface CreateWorkOrderPayload {
  project_id: string;
  site_id?: string;
  title?: string;
  description?: string;
  assigned_to?: string;
  type: WorkOrderType;
  priority?: 'LOW' | 'MEDIUM' | 'HIGH';
  status?: WorkOrderStatus;
  scheduled_at?: string;
}

export interface TechnicianOption {
  id: string;
  full_name: string;
  role: string;
}