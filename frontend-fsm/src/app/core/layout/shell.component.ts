import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../services/auth.service';
import {
  PLATFORM_COUNTRIES,
  PlatformCountryCode,
  PlatformSettingsService,
} from '../services/platform-settings.service';

@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  template: `
    <header class="topbar">
      <div class="topbar-main">
        <div class="brand">
          <span class="logo-dot"></span>
          <div>
            <strong>BuildNet FSM</strong>
            @if (auth.user(); as currentUser) {
              <span class="user-pill">{{ currentUser.full_name }} · {{ currentUser.role }}</span>
            }
          </div>
        </div>

        <button
          type="button"
          class="mobile-menu-toggle"
          [attr.aria-expanded]="mobileMenuOpen()"
          aria-controls="main-navigation"
          [attr.aria-label]="mobileMenuOpen() ? 'Fermer le menu' : 'Ouvrir le menu'"
          (click)="toggleMobileMenu()"
        >
          <span></span><span></span><span></span>
        </button>
      </div>

      <div
        id="main-navigation"
        class="topbar-panel"
        [class.is-open]="mobileMenuOpen()"
        (keydown.escape)="closeMobileMenu()"
      >
        <nav class="nav-links" aria-label="Navigation principale">
          <a routerLink="/dashboard" routerLinkActive="active" (click)="closeMobileMenu()">Tableau de bord</a>
          <a routerLink="/projects" routerLinkActive="active" (click)="closeMobileMenu()">Projets & Marge</a>
          <a routerLink="/work-orders" routerLinkActive="active" (click)="closeMobileMenu()">Rapports Terrain</a>
          @if (canManageCatalog()) {
            <a routerLink="/quotes" routerLinkActive="active" (click)="closeMobileMenu()">Devis</a>
          }
          @if (canManageCatalog()) {
            <a routerLink="/inventory" routerLinkActive="active" (click)="closeMobileMenu()">Stock</a>
          }
          @if (isAdmin()) {
            <a routerLink="/users" routerLinkActive="active" (click)="closeMobileMenu()">Utilisateurs</a>
          }
        </nav>

        <div class="platform-setting">
          @if (platformSettings.country(); as country) {
            @if (isAdmin()) {
              <label for="platformCountry">Pays / devise</label>
              <select
                id="platformCountry"
                [value]="country.country_code"
                [disabled]="platformSettings.saving()"
                (change)="savePlatformCountry($event)"
              >
                @for (option of countries; track option.code) {
                  <option [value]="option.code">{{ option.name }} · {{ option.currencyCode }}</option>
                }
              </select>
            } @else {
              <span>Pays / devise : <strong>{{ country.name }} · {{ country.currency_code }}</strong></span>
            }
          } @else if (countryError()) {
            <span class="country-error" role="alert">{{ countryError() }}</span>
          }
        </div>

        <button type="button" class="btn-outline logout-button" (click)="closeMobileMenu(); auth.logout(true)">
          Déconnexion
        </button>
      </div>
    </header>

    <main class="content">
      <router-outlet />
    </main>
  `,
  styles: [`
    .topbar {
      position: sticky;
      top: 0;
      z-index: 10;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      padding: 0.85rem 1.5rem;
      background: var(--bg-surface);
      border-bottom: 1px solid var(--border);
      box-shadow: var(--shadow-sm);
      flex-wrap: wrap;
    }

    .topbar-main { display:contents; }
    .topbar-panel { display:contents; }
    .mobile-menu-toggle {
      display:none;
      align-items:center;
      justify-content:center;
      flex-direction:column;
      gap:5px;
      width:44px;
      height:44px;
      padding:.6rem;
      background:var(--primary-soft);
      border:1px solid var(--border);
      border-radius:var(--radius-sm);
    }
    .mobile-menu-toggle span {
      display:block;
      width:20px;
      height:2px;
      background:var(--primary);
      border-radius:2px;
    }

    .brand {
      display: flex;
      align-items: center;
      gap: 0.65rem;
    }

    .brand strong {
      color: var(--primary);
      font-size: 1.05rem;
      margin-right: 0.5rem;
    }

    .logo-dot {
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: linear-gradient(135deg, var(--primary), var(--accent));
    }

    .user-pill {
      font-size: 0.8rem;
      padding: 0.2rem 0.6rem;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--accent);
      font-weight: 600;
    }

    .nav-links {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .nav-links a {
      text-decoration: none;
      color: var(--text-muted);
      font-weight: 600;
      font-size: 0.92rem;
      padding: 0.45rem 0.85rem;
      border-radius: var(--radius-sm);
      transition: all 0.2s ease;
    }

    .nav-links a:hover {
      color: var(--primary);
      background: var(--primary-soft);
    }

    .nav-links a.active {
      color: var(--primary);
      background: var(--primary-soft);
      border-bottom: 2px solid var(--accent);
    }

    .platform-setting { display:flex; align-items:center; gap:.45rem; color:var(--text-muted); font-size:.78rem; }
    .platform-setting label { font-weight:600; }
    .platform-setting select { width:auto; min-width:155px; padding:.4rem .55rem; }
    .country-error { color:var(--danger); }
    .logout-button { white-space:nowrap; }

    .content {
      max-width: 1120px;
      margin: 1.75rem auto;
      padding: 0 1.25rem;
    }

    @media (max-width: 900px) {
      .topbar { gap:.7rem; padding:.7rem 1rem; }
      .nav-links { gap:.15rem; }
      .nav-links a { padding:.45rem .55rem; font-size:.84rem; }
    }

    @media (max-width: 760px) {
      .topbar { display:block; padding:.65rem .85rem; }
      .topbar-main { display:flex; align-items:center; justify-content:space-between; min-height:44px; }
      .mobile-menu-toggle { display:flex; }
      .topbar-panel { display:none; padding:.65rem 0 .25rem; }
      .topbar-panel.is-open { display:flex; flex-direction:column; align-items:stretch; gap:.75rem; }
      .nav-links { display:flex; flex-direction:column; align-items:stretch; gap:.2rem; }
      .nav-links a { padding:.7rem .75rem; font-size:.95rem; }
      .platform-setting { padding:.3rem .75rem; align-items:flex-start; flex-direction:column; font-size:.85rem; }
      .platform-setting select { width:100%; min-width:0; }
      .logout-button { width:100%; min-height:44px; }
      .content { margin:1rem auto; padding:0 .75rem; }
    }
  `]
})
export class ShellComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly platformSettings = inject(PlatformSettingsService);
  readonly canManageCatalog = computed(() => this.auth.hasRole('ADMIN', 'PLANNER'));
  readonly isAdmin = computed(() => this.auth.hasRole('ADMIN'));
  readonly countries = PLATFORM_COUNTRIES;
  readonly countryError = signal<string | null>(null);
  readonly mobileMenuOpen = signal(false);

  toggleMobileMenu(): void {
    this.mobileMenuOpen.update(open => !open);
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  ngOnInit(): void {
    this.platformSettings.loadCountry().subscribe({
      error: (error: HttpErrorResponse) => {
        this.countryError.set(error.error?.message || 'Impossible de charger le pays global.');
      },
    });
  }

  savePlatformCountry(event: Event): void {
    const code = (event.target as HTMLSelectElement).value as PlatformCountryCode;
    if (!this.countries.some(country => country.code === code)) return;
    this.countryError.set(null);
    this.platformSettings.saveCountry(code).subscribe({
      error: (error: HttpErrorResponse) => {
        this.countryError.set(error.error?.message || 'Impossible d’enregistrer le pays global.');
      },
    });
  }
}