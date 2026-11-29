import { Injectable, computed } from '@angular/core';
import { BusinessStrategy, VETERINARY_STRATEGY } from '../strategies/business.strategy';

@Injectable({
  providedIn: 'root'
})
export class BusinessStrategyService {
  /** SunuVet ne gère que les cliniques vétérinaires. */
  strategy = computed<BusinessStrategy>(() => VETERINARY_STRATEGY);

  isVet = computed(() => true);

  getLabel(key: keyof BusinessStrategy['labels']): string {
    return this.strategy().labels[key] || '';
  }

  isFieldVisible(field: string): boolean {
    return this.strategy().visibleFormFields.includes(field);
  }

  isMenuVisible(label: string): boolean {
    return this.strategy().visibleMenus.includes(label);
  }
}
