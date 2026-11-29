import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { shareReplay, tap } from 'rxjs/operators';
import { environment } from '../../../../environments/environment';
import { CashRegisterService } from './cash-register.service';
import {
    Client,
    ClientListResponse,
    ClientSingleResponse,
} from '../models';

@Injectable({ providedIn: 'root' })
export class ClientService {
    private http = inject(HttpClient);
    private cashRegisterService = inject(CashRegisterService);
    private apiBase = `${environment.apiUrl}/business/clients`;

    /**
     * Cache de la liste complète (sans recherche).
     * Utilisé par les dropdowns de filtre (ex. page Paiements).
     * Les appels avec `search` sont toujours live (autocomplétion).
     */
    private allClients$: Observable<ClientListResponse> | null = null;
    private lastToken: string | null = null;

    /**
     * - Par défaut : paginé à 15 par page depuis le backend (avec stats et meta).
     * - Avec `all = true` (sans recherche) : tous les clients mis en cache (shareReplay) pour les dropdowns.
     * - Avec `search` : appel HTTP direct live.
     */
    getAll(search?: string, page: number = 1, perPage: number = 15, all: boolean = false): Observable<ClientListResponse> {
        const currentToken = typeof window !== 'undefined' ? localStorage.getItem('auth_token') : null;
        if (currentToken !== this.lastToken) {
            this.allClients$ = null;
            this.lastToken = currentToken;
        }

        const params: Record<string, any> = {};
        if (search) params['search'] = search;
        if (all) {
            params['all'] = '1';
        } else {
            params['page'] = page;
            params['per_page'] = perPage;
        }

        if (search || !all) {
            return this.http.get<ClientListResponse>(this.apiBase, { params });
        }

        if (!this.allClients$) {
            this.allClients$ = this.http.get<ClientListResponse>(this.apiBase, { params: { all: '1' } }).pipe(
                tap({ error: () => { this.allClients$ = null; } }),
                shareReplay(1)
            );
        }
        return this.allClients$;
    }

    /** Invalide le cache après toute mutation (create, update, delete). */
    invalidateCache(): void {
        this.allClients$ = null;
    }

    getOne(id: number): Observable<ClientSingleResponse> {
        return this.http.get<ClientSingleResponse>(`${this.apiBase}/${id}`);
    }

    create(payload: Partial<Client>): Observable<ClientSingleResponse> {
        return this.http.post<ClientSingleResponse>(this.apiBase, payload).pipe(
            tap({ next: () => this.invalidateCache() })
        );
    }

    update(id: number, payload: Partial<Client>): Observable<ClientSingleResponse> {
        return this.http.put<ClientSingleResponse>(`${this.apiBase}/${id}`, payload).pipe(
            tap({ next: () => this.invalidateCache() })
        );
    }

    delete(id: number): Observable<{ message: string }> {
        return this.http.delete<{ message: string }>(`${this.apiBase}/${id}`).pipe(
            tap({ next: () => this.invalidateCache() })
        );
    }

    /** Enregistrer un paiement pour réduire le solde dû du client. */
    addPayment(
        clientId: number,
        payload: { amount: number; payment_method: string; note?: string }
    ): Observable<ClientSingleResponse> {
        return this.http.post<ClientSingleResponse>(`${this.apiBase}/${clientId}/payments`, payload).pipe(
            tap({ next: () => this.cashRegisterService.invalidateCurrent() }),
        );
    }
}




