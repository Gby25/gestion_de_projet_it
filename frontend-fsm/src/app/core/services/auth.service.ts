import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export type UserRole = 'ADMIN' | 'PLANNER' | 'TECHNICIAN';

export interface AuthUser {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  hourly_cost?: number;
}

interface LoginResponse {
  token: string;
  user: AuthUser;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  role?: UserRole;
  hourly_cost?: number;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly baseUrl = `${environment.apiUrl}/auth`;

  readonly token = signal<string | null>(this.readToken());
  readonly user = signal<AuthUser | null>(this.readUser());

  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${this.baseUrl}/login`, { email, password })
      .pipe(tap(({ token, user }) => this.saveSession(token, user)));
  }

  register(payload: RegisterPayload): Observable<AuthUser> {
    return this.http.post<AuthUser>(`${this.baseUrl}/register`, payload);
  }

  getUsers(): Observable<AuthUser[]> {
    return this.http.get<AuthUser[]>(`${this.baseUrl}/users`);
  }

  hasRole(...roles: UserRole[]): boolean {
    const currentUser = this.user();
    return currentUser !== null && roles.includes(currentUser.role);
  }

  isAuthenticated(): boolean {
    return this.token() !== null;
  }

  logout(redirectToLogin = false): void {
    localStorage.removeItem('auth_token');
    localStorage.removeItem('auth_user');
    this.token.set(null);
    this.user.set(null);
    if (redirectToLogin) {
      void this.router.navigate(['/login']);
    }
  }
  private saveSession(token: string, user: AuthUser): void {
    localStorage.setItem('auth_token', token);
    localStorage.setItem('auth_user', JSON.stringify(user));
    this.token.set(token);
    this.user.set(user);
  }

  private readToken(): string | null {
    return localStorage.getItem('auth_token');
  }

  private readUser(): AuthUser | null {
    const value = localStorage.getItem('auth_user');
    if (!value) {
      return null;
    }

    try {
      const user = JSON.parse(value) as AuthUser;
      if (
        typeof user.id !== 'string' ||
        typeof user.full_name !== 'string' ||
        typeof user.email !== 'string' ||
        !['ADMIN', 'PLANNER', 'TECHNICIAN'].includes(user.role)
      ) {
        throw new Error('Données utilisateur invalides');
      }
      return user;
    } catch {
      localStorage.removeItem('auth_user');
      return null;
    }
  }
}
