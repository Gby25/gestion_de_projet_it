import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface Client {
  id: string;
  name: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
}

export interface Project {
  id: string;
  client_id: string;
  site_id?: string | null;
  code: string;
  title: string;
  status: string;
  billed_amount: number;
  estimated_material_cost: number;
  estimated_labor_cost: number;
  estimated_extra_cost: number;
}

export interface CreateProjectPayload {
  client_id: string;
  site_id?: string | null;
  code: string;
  title: string;
  status: 'DRAFT' | 'IN_PROGRESS' | 'ON_HOLD' | 'COMPLETED' | 'CANCELLED';
  billed_amount: number;
  estimated_material_cost: number;
  estimated_labor_cost: number;
  estimated_extra_cost: number;
}

export interface ProjectMarginReport {
  project_id: string;
  billed_amount: number;
  estimated_total_cost: number;
  actual_material_cost: number;
  actual_labor_cost: number;
  actual_extra_cost: number;
  actual_total_cost: number;
  actual_margin_amount: number;
  actual_margin_rate: number;
}

@Injectable({ providedIn: 'root' })
export class ProjectsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiUrl;

  getClients(): Observable<Client[]> {
    return this.http.get<Client[]>(`${this.baseUrl}/clients`);
  }

  createClient(payload: { name: string; phone?: string; email?: string }): Observable<Client> {
    return this.http.post<Client>(`${this.baseUrl}/clients`, payload);
  }

  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(`${this.baseUrl}/projects`);
  }

  createProject(payload: CreateProjectPayload): Observable<Project> {
    return this.http.post<Project>(`${this.baseUrl}/projects`, payload);
  }

  getProjectMargin(projectId: string): Observable<ProjectMarginReport> {
    return this.http.get<ProjectMarginReport>(`${this.baseUrl}/projects/${projectId}/margin`);
  }
}