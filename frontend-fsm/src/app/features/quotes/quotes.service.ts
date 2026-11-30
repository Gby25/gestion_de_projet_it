import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export type QuoteStatus = 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REFUSED' | 'EXPIRED';
export type QuoteCountryCode =
  | 'CM' | 'FR' | 'SN' | 'CI' | 'BE' | 'MA' | 'CH' | 'US' | 'GB' | 'CA';

export interface QuoteItem {
  id?: string;
  product_id?: string | null;
  description: string;
  quantity: number;
  unit_price: number;
  total: number;
  position: number;
}

export interface Quote {
  id: string;
  quote_number: string;
  country_code: QuoteCountryCode;
  currency_code: string;
  currency_symbol: string;
  project_id: string | null;
  client_id: string | null;
  title: string;
  status: QuoteStatus;
  valid_until: string | null;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  notes: string | null;
  client_name?: string;
  project_code?: string;
  project_title?: string;
  items?: QuoteItem[];
  created_at: string;
}

export interface CreateQuotePayload {
  project_id?: string;
  client_id?: string;
  title: string;
  status: QuoteStatus;
  valid_until?: string;
  notes?: string;
  items: Omit<QuoteItem, 'id' | 'total' | 'position'>[];
}

@Injectable({ providedIn: 'root' })
export class QuotesService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/quotes`;

  getQuotes(): Observable<Quote[]> {
    return this.http.get<Quote[]>(this.baseUrl);
  }

  getQuote(id: string): Observable<Quote> {
    return this.http.get<Quote>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }

  createQuote(payload: CreateQuotePayload): Observable<Quote> {
    return this.http.post<Quote>(this.baseUrl, payload);
  }

  updateQuote(id: string, payload: Partial<Pick<Quote, 'title' | 'status' | 'valid_until' | 'tax_rate' | 'notes' | 'country_code'>>): Observable<Quote> {
    return this.http.patch<Quote>(`${this.baseUrl}/${encodeURIComponent(id)}`, payload);
  }

  deleteQuote(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/${encodeURIComponent(id)}`);
  }
}
