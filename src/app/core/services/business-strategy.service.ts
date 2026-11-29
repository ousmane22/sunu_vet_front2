import { Injectable, computed, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../i18n/language.service';
import { BusinessStrategy, VETERINARY_STRATEGY } from '../strategies/business.strategy';

@Injectable({
  providedIn: 'root'
})
export class BusinessStrategyService {
  private readonly t = inject(TranslocoService);
  private readonly language = inject(LanguageService);
  /** SunuVet ne gère que les cliniques vétérinaires. */
  strategy = computed<BusinessStrategy>(() => VETERINARY_STRATEGY);

  isVet = computed(() => true);

  getLabel(key: keyof BusinessStrategy['labels']): string {
    const label = this.strategy().labels[key] || '';
    const translated = this.t.translate(`reference.strategy_labels.${label}`, {}, this.language.lang());
    return translated && translated !== `reference.strategy_labels.${label}` ? translated : label;
  }

  isFieldVisible(field: string): boolean {
    return this.strategy().visibleFormFields.includes(field);
  }

  isMenuVisible(label: string): boolean {
    return this.strategy().visibleMenus.includes(label);
  }
}
