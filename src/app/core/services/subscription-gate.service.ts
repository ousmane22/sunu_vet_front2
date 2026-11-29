import { Injectable, signal } from '@angular/core';

/**
 * État « abonnement expiré » de la clinique connectée.
 * L'utilisateur reste connecté : l'application affiche un popup bloquant (non fermable)
 * jusqu'au renouvellement, au lieu de le déconnecter.
 */
@Injectable({ providedIn: 'root' })
export class SubscriptionGateService {
  /** Vrai tant que l'abonnement (ou l'essai) est expiré et pas renouvelé. */
  readonly expired = signal(false);

  /** Date de fin (ISO) quand le serveur la fournit. */
  readonly endedAt = signal<string | null>(null);

  markExpired(endedAt?: string | null): void {
    this.expired.set(true);
    if (endedAt) this.endedAt.set(endedAt);
  }

  clear(): void {
    this.expired.set(false);
    this.endedAt.set(null);
  }
}
