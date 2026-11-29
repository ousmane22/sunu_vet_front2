import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../../environments/environment';

export type CheckoutStatus = 'pending' | 'paid' | 'failed' | 'expired';

export interface SubscriptionCheckout {
  id: number;
  status: CheckoutStatus;
  /** Paiement confirmé mais montant à vérifier : on n'annonce ni succès ni échec. */
  needs_review?: boolean;
  method: string;
  amount: number;
  currency: string;
  instructions: string | null;
  redirect_url: string | null;
  deep_link: string | null;
  qr_code: string | null;
  expires_at: string | null;
}

export interface CheckoutMethod {
  code: string;
  label: string;
  category: 'mobile_money' | 'card';
  /** Devises acceptées par ce mode (déjà filtrées côté serveur sur celle du plan). */
  currencies: string[];
}

/** Prix du plan exprimé dans la devise d'encaissement du pays (converti au taux du jour si elle diffère). */
export interface CheckoutQuote {
  currency: string;
  amount: number;
  rate: number;
  converted: boolean;
}

export interface CheckoutCountry {
  code: string;
  name: string;
  dial: string;
  currency: string;
  quote: CheckoutQuote | null;
  methods: CheckoutMethod[];
}

export interface CheckoutMethods {
  enabled: boolean;
  countries: CheckoutCountry[];
}

/** Paiement en ligne de l'abonnement (Paxity) — tout passe par notre API, la clé reste côté serveur. */
@Injectable({ providedIn: 'root' })
export class SubscriptionCheckoutService {
  private http = inject(HttpClient);
  private base = `${environment.apiUrl}/business`;

  methods(planId?: number): Observable<CheckoutMethods> {
    return this.http
      .get<{ data: CheckoutMethods }>(`${this.base}/subscription-checkout/methods`, { params: planId ? { plan: planId } : {} })
      .pipe(map((r) => r.data));
  }

  start(planId: number, country: string, method: string, phone: string): Observable<SubscriptionCheckout> {
    return this.http
      .post<{ data: SubscriptionCheckout }>(`${this.base}/subscribe/${planId}/checkout`, { country, method, phone })
      .pipe(map((r) => r.data));
  }

  status(id: number): Observable<SubscriptionCheckout> {
    return this.http
      .get<{ data: SubscriptionCheckout }>(`${this.base}/subscription-checkout/${id}`)
      .pipe(map((r) => r.data));
  }
}
