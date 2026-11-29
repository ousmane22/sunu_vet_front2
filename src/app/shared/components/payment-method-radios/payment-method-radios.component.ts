import { Component, computed, effect, inject, input, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { PaymentMethodsService } from '../../../features/business/services/payment-methods.service';

interface RadioOption {
  code: string;
  label: string;
  /** Classes appliquées quand l'option est cochée. */
  checked: string;
  /** Icône SVG (chemin) : espèces, carte, mobile ou générique. */
  icon: string;
  legacy: boolean;
}

/** Couleurs de l'option cochée, par mode par défaut ; les modes personnalisés tournent sur cette palette. */
const CHECKED_BY_CODE: Record<string, string> = {
  cash: 'peer-checked:bg-emerald-100 peer-checked:border-emerald-400 peer-checked:text-emerald-900',
  card: 'peer-checked:bg-blue-100 peer-checked:border-blue-400 peer-checked:text-blue-900',
  mobile_money: 'peer-checked:bg-amber-100 peer-checked:border-amber-400 peer-checked:text-amber-900',
};

const CUSTOM_CHECKED = [
  'peer-checked:bg-teal-100 peer-checked:border-teal-400 peer-checked:text-teal-900',
  'peer-checked:bg-rose-100 peer-checked:border-rose-400 peer-checked:text-rose-900',
  'peer-checked:bg-indigo-100 peer-checked:border-indigo-400 peer-checked:text-indigo-900',
  'peer-checked:bg-lime-100 peer-checked:border-lime-400 peer-checked:text-lime-900',
  'peer-checked:bg-orange-100 peer-checked:border-orange-400 peer-checked:text-orange-900',
];

const ICONS: Record<string, string> = {
  cash: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z',
  card: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  mobile_money: 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z',
  other: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
};

/**
 * Choix du mode de paiement (cartes à cocher) alimenté par les modes activés de la clinique.
 * `autoDefault` : en création, bascule sur « Espèces » (ou le premier mode actif) si le mode
 * sélectionné n'est plus proposé. À désactiver en édition pour ne pas écraser un ancien mode.
 */
@Component({
  selector: 'app-payment-method-radios',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, TranslocoPipe],
  template: `
    <div class="grid grid-cols-2 sm:grid-cols-3 gap-2" role="radiogroup" [attr.aria-label]="'shared.payment_methods.group_aria' | transloco">
      @for (m of options(); track m.code) {
      <label class="cursor-pointer">
        <input type="radio" [formControl]="control()" [value]="m.code" class="sr-only peer" />
        <div class="flex flex-col items-center justify-center gap-1.5 py-3 px-1 rounded-xl border-2 border-gray-300 bg-white text-sm text-gray-900 font-bold text-center transition-all hover:bg-gray-50 peer-focus-visible:ring-2 peer-focus-visible:ring-primary-500"
          [ngClass]="m.checked">
          <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="m.icon" />
          </svg>
          <span class="break-words max-w-full">{{ m.label }}</span>
          @if (m.legacy) { <span class="text-[10px] font-semibold text-gray-600">{{ 'shared.payment_methods.disabled' | transloco }}</span> }
        </div>
      </label>
      }
    </div>
  `,
})
export class PaymentMethodRadiosComponent {
  private readonly service = inject(PaymentMethodsService);

  control = input.required<FormControl<any>>();
  autoDefault = input(true);

  options = computed<RadioOption[]>(() => {
    const enabled = this.service.enabled();
    const list: RadioOption[] = enabled.map((m, i) => this.toOption(m.code, m.label, i, false));
    // Édition d'un ancien enregistrement dont le mode a été désactivé depuis : on l'affiche tout de même.
    const current = this.control().value as string | null;
    if (current && !enabled.some((m) => m.code === current)) {
      list.push(this.toOption(current, this.service.label(current), list.length, true));
    }
    return list;
  });

  constructor() {
    effect(() => {
      if (!this.autoDefault()) return;
      const enabled = this.service.enabled();
      untracked(() => {
        const ctrl = this.control();
        if (enabled.length && !enabled.some((m) => m.code === ctrl.value)) {
          const fallback = enabled.find((m) => m.code === 'cash') ?? enabled[0];
          ctrl.setValue(fallback.code);
        }
      });
    });
  }

  private toOption(code: string, label: string, index: number, legacy: boolean): RadioOption {
    return {
      code,
      label,
      legacy,
      checked: CHECKED_BY_CODE[code] ?? CUSTOM_CHECKED[index % CUSTOM_CHECKED.length],
      icon: ICONS[code] ?? ICONS['other'],
    };
  }
}
