import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';

export interface SubscriptionInvoice {
  id: number;
  number: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  amount: number;
  currency: string;
  payment_method: string | null;
  transaction_id: string | null;
  paid_at: string | null;
  plan: string | null;
  period_start: string | null;
  period_end: string | null;
  /** Montant réellement débité quand le paiement a été converti dans une autre devise. */
  charged_amount: number | null;
  charged_currency: string | null;
  online: boolean;
}

export interface SubscriptionInvoiceList {
  data: SubscriptionInvoice[];
  meta: { total: number; count: number };
}

/** Factures d'abonnement : ce que la clinique a payé à SunuVet. */
@Injectable({ providedIn: 'root' })
export class SubscriptionInvoiceService {
  private http = inject(HttpClient);

  list(): Observable<SubscriptionInvoiceList> {
    return this.http.get<SubscriptionInvoiceList>(`${environment.apiUrl}/business/subscription-invoices`);
  }
}
