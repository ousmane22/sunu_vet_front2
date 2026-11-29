import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from '../../../../environments/environment';
import { LanguageService } from '../../../core/i18n/language.service';
import type { PaymentMethodOption, PaymentMethodsResponse } from '../models';

/** Libellés des modes par défaut, utilisés tant que la liste de la clinique n'est pas chargée. */
const DEFAULT_LABELS: Record<string, string> = {
  cash: 'Espèces',
  card: 'Carte',
  mobile_money: 'Mobile money',
};

const BADGE_BY_CODE: Record<string, string> = {
  cash: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  card: 'bg-sky-100 text-sky-900 border-sky-300',
  mobile_money: 'bg-violet-100 text-violet-900 border-violet-300',
};

/** Palette des modes personnalisés (couleur stable selon le code). */
const CUSTOM_BADGES = [
  'bg-amber-100 text-amber-900 border-amber-300',
  'bg-rose-100 text-rose-900 border-rose-300',
  'bg-teal-100 text-teal-900 border-teal-300',
  'bg-indigo-100 text-indigo-900 border-indigo-300',
  'bg-lime-100 text-lime-900 border-lime-300',
  'bg-orange-100 text-orange-900 border-orange-300',
];

/**
 * Modes de paiement de la clinique : les 3 modes par défaut (décochables, renommables) + ses modes
 * personnalisés. Source unique pour tous les écrans d'encaissement et d'affichage.
 */
@Injectable({ providedIn: 'root' })
export class PaymentMethodsService {
  private readonly http = inject(HttpClient);
  private readonly t = inject(TranslocoService);
  private readonly lang = inject(LanguageService);
  private readonly url = `${environment.apiUrl}/business/payment-methods`;

  /** Tous les modes configurés (actifs ou non). */
  readonly all = signal<PaymentMethodOption[]>([]);
  readonly loaded = signal(false);
  private loading = false;

  /** Modes proposés à l'encaissement. Avant chargement : les modes par défaut, pour ne jamais afficher une liste vide. */
  readonly enabled = computed<PaymentMethodOption[]>(() => {
    this.lang.lang();
    if (!this.loaded()) {
      return Object.keys(DEFAULT_LABELS).map((code) => ({
        code,
        label: this.builtinLabel(code),
        enabled: true,
        builtin: true,
      }));
    }
    return this.all().filter((m) => m.enabled).map((m) => ({
      ...m,
      label: m.builtin ? this.builtinLabel(m.code) : m.label,
    }));
  });

  /** Charge la liste une seule fois (idempotent). */
  ensureLoaded(): void {
    if (this.loaded() || this.loading) return;
    this.loading = true;
    this.http.get<PaymentMethodsResponse>(this.url).subscribe({
      next: (res) => this.apply(res.data),
      error: () => (this.loading = false),
    });
  }

  refresh(): void {
    this.loaded.set(false);
    this.loading = false;
    this.ensureLoaded();
  }

  save(methods: Array<Pick<PaymentMethodOption, 'code' | 'label' | 'enabled'> | { label: string; enabled: boolean }>): Observable<PaymentMethodsResponse> {
    return this.http.put<PaymentMethodsResponse>(this.url, { methods }).pipe(tap((res) => this.apply(res.data)));
  }

  /** Libellé d'un code, même pour un mode supprimé depuis (ancien paiement). */
  label(code: string | null | undefined): string {
    if (!code) return '—';
    const found = this.all().find((m) => m.code === code);
    if (found) return found.builtin ? this.builtinLabel(code) : found.label;
    if (DEFAULT_LABELS[code]) return this.builtinLabel(code);
    const raw = code.startsWith('custom_') ? code.slice('custom_'.length) : code;
    const text = raw.replace(/_/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /** Libellé d'un mode intégré (cash/card/mobile_money), traduit dans la langue active. */
  private builtinLabel(code: string): string {
    const key = `reference.payment_methods.${code}`;
    const translated = this.t.translate(key, {}, this.lang.lang());
    return translated && translated !== key ? translated : (DEFAULT_LABELS[code] ?? code);
  }

  /** Classes Tailwind (fond + texte + bordure) du badge d'un mode. */
  badgeClass(code: string | null | undefined): string {
    if (!code) return 'bg-gray-100 text-gray-800 border-gray-300';
    if (BADGE_BY_CODE[code]) return BADGE_BY_CODE[code];
    let hash = 0;
    for (const ch of code) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return CUSTOM_BADGES[hash % CUSTOM_BADGES.length];
  }

  /** Couleur pleine (graphiques) d'un mode personnalisé, stable selon son code. */
  chartColor(code: string): string {
    const colors = ['bg-amber-500', 'bg-rose-500', 'bg-teal-500', 'bg-indigo-500', 'bg-lime-500', 'bg-orange-500'];
    let hash = 0;
    for (const ch of code) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    return colors[hash % colors.length];
  }

  /** Seul « Espèces » entre dans le tiroir-caisse ; tous les autres modes sont des encaissements hors tiroir. */
  isCash(code: string | null | undefined): boolean {
    return code === 'cash';
  }

  private apply(methods: PaymentMethodOption[]): void {
    this.all.set(methods ?? []);
    this.loaded.set(true);
    this.loading = false;
  }
}
