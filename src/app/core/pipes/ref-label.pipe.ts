import { Pipe, PipeTransform, inject } from '@angular/core';
import { ReferenceKind, ReferenceLabelsService } from '../i18n/reference-labels.service';
import { LanguageService } from '../i18n/language.service';

/**
 * Affiche une donnée de référence (espèce, race, vaccin, type de produit, devise…) traduite.
 * Exemple : {{ animal.species_name | refLabel:'species' }}
 */
@Pipe({ name: 'refLabel', standalone: true, pure: false })
export class RefLabelPipe implements PipeTransform {
  private readonly labels = inject(ReferenceLabelsService);
  private readonly lang = inject(LanguageService);

  transform(value: string | null | undefined, kind: ReferenceKind, fallback?: string): string {
    // Dépendance à la langue active pour rafraîchir l'affichage après un changement.
    this.lang.lang();
    return this.labels.label(kind, value, fallback);
  }
}
