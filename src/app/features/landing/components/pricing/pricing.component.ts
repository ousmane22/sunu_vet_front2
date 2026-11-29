import { Component, OnInit, inject, signal } from '@angular/core';
import { getActiveLocale } from '../../../../core/i18n/locale';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { HttpClient } from '@angular/common/http';
import { finalize } from 'rxjs/operators';
import { environment } from '../../../../../environments/environment';
import { LandingActionsService } from '../../services/landing-actions.service';

export interface LandingPlan {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  formatted_price: string;
  currency: string;
  duration_in_months: number;
  max_users: number;
  max_animals: number | null;
  features: string[];
  is_popular: boolean;
  /** Défini uniquement pour les plans de repli (textes traduits localement). */
  i18n?: 'trial' | 'monthly' | 'yearly';
}

@Component({
  selector: 'app-pricing',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './pricing.component.html',
  styleUrl: './pricing.component.scss',
})
export class PricingComponent implements OnInit {
  private http = inject(HttpClient);
  actions = inject(LandingActionsService);

  /** Plans visibles tout de suite (fallback) — évite une section vide pendant le chargement. */
  plans = signal<LandingPlan[]>(this.getDefaultPlans());
  loading = signal(true);
  loadError = signal(false);

  ngOnInit(): void {
    this.loadPlans();
  }

  loadPlans(): void {
    this.loading.set(true);
    this.loadError.set(false);

    this.http
      .get<unknown>(`${environment.apiUrl}/subscription-plans`)
      .pipe(finalize(() => this.loading.set(false)))
      .subscribe({
        next: (response) => {
          const fetched = this.normalizePlans(response);
          this.plans.set(fetched.length ? fetched : this.getDefaultPlans());
        },
        error: () => {
          this.loadError.set(true);
          this.plans.set(this.getDefaultPlans());
        },
      });
  }

  /** Accepte `{ data: [...] }` ou un tableau brut. */
  private normalizePlans(payload: unknown): LandingPlan[] {
    const raw = Array.isArray(payload)
      ? payload
      : (payload as { data?: unknown })?.data;

    if (!Array.isArray(raw)) {
      return [];
    }

    return raw
      .map((item) => this.normalizePlan(item))
      .filter((plan): plan is LandingPlan => plan !== null);
  }

  private normalizePlan(raw: unknown): LandingPlan | null {
    if (!raw || typeof raw !== 'object') {
      return null;
    }

    const plan = raw as Partial<LandingPlan> & { price?: number | string };
    const price = Number(plan.price ?? 0);
    const currency = plan.currency ?? 'XOF';
    const features = Array.isArray(plan.features) ? plan.features : [];

    if (!plan.name) {
      return null;
    }

    return {
      id: Number(plan.id ?? 0),
      name: plan.name,
      slug: plan.slug ?? '',
      description: plan.description ?? '',
      price,
      formatted_price:
        plan.formatted_price?.trim() ||
        `${new Intl.NumberFormat(getActiveLocale()).format(price)} ${currency}`,
      currency,
      duration_in_months: Number(plan.duration_in_months ?? 1),
      max_users: Number(plan.max_users ?? 0),
      max_animals: plan.max_animals ?? null,
      features,
      is_popular: Boolean(plan.is_popular),
    };
  }

  /** Montant en gros, devise en petit (évite le retour à la ligne du prix). */
  priceParts(plan: LandingPlan): { amount: string; currency: string; free: boolean } {
    if (plan.slug === 'trial' || plan.price <= 0) {
      return { amount: '', currency: '', free: true };
    }
    return { amount: new Intl.NumberFormat(getActiveLocale()).format(plan.price), currency: plan.currency, free: false };
  }

  /** Équivalent mensuel du plan annuel, pour le comparer au mensuel. */
  monthlyEquivalent(plan: LandingPlan): string | null {
    // L'API renvoie la durée en jours / 30 (ex. 12,17) : on arrondit au nombre de mois entier.
    const months = Math.round(plan.duration_in_months);
    if (plan.slug !== 'yearly' || plan.price <= 0 || months <= 1) {
      return null;
    }
    return new Intl.NumberFormat(getActiveLocale()).format(Math.round(plan.price / months));
  }

  /** Clé de traduction du libellé du bouton. */
  ctaKey(plan: LandingPlan): string {
    return plan.slug === 'trial' || plan.price <= 0 ? 'cta_free' : 'cta_trial';
  }

  /** Clé de traduction du suffixe de prix. */
  priceSuffixKey(plan: LandingPlan): string {
    if (plan.slug === 'trial' || plan.price <= 0) {
      return 'suffix_trial';
    }
    if (plan.slug === 'yearly') {
      return 'suffix_year';
    }
    return 'suffix_month';
  }

  getDefaultPlans(): LandingPlan[] {
    return [
      {
        id: 1,
        name: '',
        slug: 'trial',
        description: '',
        price: 0,
        formatted_price: '0 XOF',
        currency: 'XOF',
        duration_in_months: 1,
        max_users: 999,
        max_animals: 999999,
        features: ['trial_full'],
        is_popular: false,
        i18n: 'trial',
      },
      {
        id: 2,
        name: '',
        slug: 'monthly',
        description: '',
        price: 15000,
        formatted_price: '15 000 XOF',
        currency: 'XOF',
        duration_in_months: 1,
        max_users: 999,
        max_animals: 999999,
        features: ['all_features', 'priority_support'],
        is_popular: true,
        i18n: 'monthly',
      },
      {
        id: 3,
        name: '',
        slug: 'yearly',
        description: '',
        price: 150000,
        formatted_price: '150 000 XOF',
        currency: 'XOF',
        duration_in_months: 12,
        max_users: 999,
        max_animals: 999999,
        features: ['all_features', 'priority_support', 'free_training'],
        is_popular: false,
        i18n: 'yearly',
      },
    ];
  }
}
