import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, Subject } from 'rxjs';
import { shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { CurrencyService } from '../../../core/services/currency.service';
import type {
  BusinessProfileResponse,
  BusinessProfileUpdatePayload,
} from '../models';

@Injectable({
  providedIn: 'root',
})
export class BusinessProfileService {
  private http = inject(HttpClient);
  private currencyService = inject(CurrencyService);
  private baseUrl = `${environment.apiUrl}/business`;

  /**
   * Cache du profil business.
   * Utilisé dans de nombreux composants (POS, header, settings…).
   * Un seul appel HTTP par session, invalidé après update/logo/subscribe.
   */
  private profile$: Observable<BusinessProfileResponse> | null = null;
  private lastToken: string | null = null;
  private readonly changed$ = new Subject<void>();

  /** Émis après toute invalidation (ex. paramètres caisse mis à jour). */
  onChanged(): Observable<void> {
    return this.changed$.asObservable();
  }

  getProfile(forceRefresh = false): Observable<BusinessProfileResponse> {
    const currentToken = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
    if (currentToken !== this.lastToken) {
      this.profile$ = null;
      this.lastToken = currentToken;
    }
    if (forceRefresh) {
      this.profile$ = null;
    }
    if (!this.profile$) {
      this.profile$ = this.http
        .get<BusinessProfileResponse>(`${this.baseUrl}/profile`)
        .pipe(
          tap({
            next: (res) => this.currencyService.set(res.data?.currency),
            error: () => { this.profile$ = null; },
          }),
          shareReplay(1)
        );
    }
    return this.profile$;
  }

  /** Invalide le cache du profil après toute modification. */
  invalidateProfile(): void {
    this.profile$ = null;
    this.changed$.next();
  }

  updateProfile(payload: BusinessProfileUpdatePayload): Observable<BusinessProfileResponse & { message: string }> {
    return this.http
      .put<BusinessProfileResponse & { message: string }>(`${this.baseUrl}/profile`, payload)
      .pipe(tap({ next: (res) => { this.currencyService.set(res.data?.currency); this.invalidateProfile(); } }));
  }

  uploadLogo(file: File): Observable<BusinessProfileResponse & { message: string }> {
    const formData = new FormData();
    formData.append('logo', file);
    return this.http
      .post<BusinessProfileResponse & { message: string }>(`${this.baseUrl}/profile/logo`, formData)
      .pipe(tap({ next: (res) => { this.currencyService.set(res.data?.currency); this.invalidateProfile(); } }));
  }

  /** Souscrit la entreprise au plan donné (ex. passage essai → mensuel). */
  subscribeToPlan(planId: number): Observable<BusinessProfileResponse & { message: string }> {
    return this.http
      .post<BusinessProfileResponse & { message: string }>(`${this.baseUrl}/subscribe/${planId}`, {})
      .pipe(tap({ next: (res) => { this.currencyService.set(res.data?.currency); this.invalidateProfile(); } }));
  }
}




