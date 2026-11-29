import { Injectable, signal } from '@angular/core';
import { Currency, DEFAULT_CURRENCY, setActiveCurrency } from '../utils/format.util';

const STORAGE_KEY = 'sunuvet_currency';

/**
 * Devise de la clinique connectée. Alimente le format des montants (pipe `formatPrice`, fonctions
 * `formatPrice` / `calculateNetAmount`…). Mémorisée pour éviter un flash en XOF au rechargement.
 */
@Injectable({ providedIn: 'root' })
export class CurrencyService {
  readonly currency = signal<Currency>(DEFAULT_CURRENCY);

  constructor() {
    const stored = this.readStored();
    if (stored) this.apply(stored);
  }

  /** Applique la devise renvoyée par le profil de la clinique. */
  set(currency: Currency | null | undefined): void {
    if (!currency?.code) return;
    this.apply(currency);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(currency));
    } catch {
      // Stockage indisponible : la devise sera rechargée avec le profil
    }
  }

  /** Retour à la devise par défaut (écrans super-admin, déconnexion). */
  reset(): void {
    this.apply(DEFAULT_CURRENCY);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignoré
    }
  }

  private apply(currency: Currency): void {
    setActiveCurrency(currency);
    this.currency.set(currency);
  }

  private readStored(): Currency | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed = raw ? (JSON.parse(raw) as Currency) : null;
      return parsed?.code && typeof parsed.decimals === 'number' ? parsed : null;
    } catch {
      return null;
    }
  }
}
