import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LanguageService } from './language.service';

export type ReferenceKind =
  | 'species'
  | 'breeds'
  | 'vaccine_types'
  | 'product_types'
  | 'currencies'
  | 'countries'
  | 'payment_methods'
  | 'plans'
  | 'plan_descriptions';

/**
 * Traduit les données de référence venues de l'API/DB (espèces, races, vaccins, types de produit,
 * devises, modes de paiement) sans modifier leurs valeurs techniques. La clé est la valeur française
 * d'origine ; à défaut, la valeur est affichée telle quelle.
 */
@Injectable({ providedIn: 'root' })
export class ReferenceLabelsService {
  private readonly t = inject(TranslocoService);
  private readonly lang = inject(LanguageService);

  label(kind: ReferenceKind, value: string | null | undefined, fallback?: string): string {
    if (!value) return fallback ?? '';
    const key = kind === 'plans'
      ? `reference.plans.${value}.name`
      : kind === 'plan_descriptions'
        ? `reference.plans.${value}.description`
        : `reference.${kind}.${value}`;
    const translated = this.t.translate(key, {}, this.lang.lang());
    return translated && translated !== key ? translated : (fallback ?? value);
  }

  planName(slug: string | null | undefined, fallback: string): string {
    if (!slug) return fallback;
    const key = `reference.plans.${slug}.name`;
    const translated = this.t.translate(key, {}, this.lang.lang());
    return translated && translated !== key ? translated : fallback;
  }

  planDescription(slug: string | null | undefined, fallback: string): string {
    if (!slug) return fallback;
    const key = `reference.plans.${slug}.description`;
    const translated = this.t.translate(key, {}, this.lang.lang());
    return translated && translated !== key ? translated : fallback;
  }

  planFeature(feature: string | null | undefined): string {
    if (!feature) return '';
    const key = `reference.plan_features.${feature}`;
    const translated = this.t.translate(key, {}, this.lang.lang());
    return translated && translated !== key ? translated : feature;
  }
}
