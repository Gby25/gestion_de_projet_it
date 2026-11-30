import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

export type PlatformCountryCode = 'CM' | 'FR' | 'SN' | 'CI' | 'BE' | 'MA' | 'CH' | 'US' | 'GB' | 'CA';

export interface PlatformCountry {
  country_code: PlatformCountryCode;
  name: string;
  currency_code: string;
  currency_symbol: string;
  tax_rate: number;
}

export const PLATFORM_COUNTRIES: ReadonlyArray<{
  code: PlatformCountryCode;
  name: string;
  currencyCode: string;
  currencySymbol: string;
  taxRate: number;
}> = [
  { code: 'CM', name: 'Cameroun', currencyCode: 'XAF', currencySymbol: 'FCFA', taxRate: 19.25 },
  { code: 'FR', name: 'France', currencyCode: 'EUR', currencySymbol: '€', taxRate: 20 },
  { code: 'SN', name: 'Sénégal', currencyCode: 'XOF', currencySymbol: 'FCFA', taxRate: 18 },
  { code: 'CI', name: 'Côte d’Ivoire', currencyCode: 'XOF', currencySymbol: 'FCFA', taxRate: 18 },
  { code: 'BE', name: 'Belgique', currencyCode: 'EUR', currencySymbol: '€', taxRate: 21 },
  { code: 'MA', name: 'Maroc', currencyCode: 'MAD', currencySymbol: 'DH', taxRate: 20 },
  { code: 'CH', name: 'Suisse', currencyCode: 'CHF', currencySymbol: 'CHF', taxRate: 8.1 },
  { code: 'US', name: 'États-Unis', currencyCode: 'USD', currencySymbol: '$', taxRate: 0 },
  { code: 'GB', name: 'Royaume-Uni', currencyCode: 'GBP', currencySymbol: '£', taxRate: 20 },
  { code: 'CA', name: 'Canada', currencyCode: 'CAD', currencySymbol: '$', taxRate: 5 },
];

@Injectable({ providedIn: 'root' })
export class PlatformSettingsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/settings/country`;

  readonly country = signal<PlatformCountry | null>(null);
  readonly saving = signal(false);

  loadCountry(): Observable<PlatformCountry> {
    return this.http.get<PlatformCountry>(this.baseUrl).pipe(
      tap(country => this.country.set(country))
    );
  }

  saveCountry(countryCode: PlatformCountryCode): Observable<PlatformCountry> {
    this.saving.set(true);
    return this.http.put<PlatformCountry>(this.baseUrl, { country_code: countryCode }).pipe(
      tap(country => this.country.set(country)),
      finalize(() => this.saving.set(false))
    );
  }
}
