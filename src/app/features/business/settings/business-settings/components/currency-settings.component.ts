import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { getActiveLocale } from '../../../../../core/i18n/locale';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../../../../environments/environment';
import { BusinessProfileService } from '../../../services/business-profile.service';
import { CurrencyService } from '../../../../../core/services/currency.service';
import { RefLabelPipe } from '../../../../../core/pipes';
import { ReferenceLabelsService } from '../../../../../core/i18n/reference-labels.service';
import { SunuDialogService } from '../../../../../shared/services/sunu-dialog.service';
import type { Currency } from '../../../../../core/utils/format.util';

/** Devise de la clinique : affichée partout (montants, caisse, rapports, reçus). */
@Component({
  selector: 'app-business-currency-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslocoPipe, RefLabelPipe],
  template: `
    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100 bg-gray-50/60">
        <h2 class="text-lg font-bold text-gray-900">{{ 'ops.settings.currency_title' | transloco }}</h2>
        <p class="text-base text-gray-900 mt-1">{{ 'ops.settings.currency_subtitle' | transloco }}</p>
      </div>

      <div class="p-6 space-y-4">
        @if (errorMessage()) {
        <div class="p-4 rounded-xl bg-red-50 border border-red-100 text-red-800 text-base" role="alert">{{ errorMessage() }}</div>
        }
        @if (successMessage()) {
        <div class="p-4 rounded-xl bg-green-50 border border-green-100 text-green-800 text-base" role="status">{{ successMessage() }}</div>
        }

        <div class="flex items-center gap-3">
          <span class="w-12 h-12 rounded-xl bg-primary-50 text-primary-800 flex items-center justify-center text-lg font-extrabold shrink-0" aria-hidden="true">
            {{ current().symbol }}
          </span>
          <div>
            <p class="text-base font-semibold text-gray-900">{{ current().code | refLabel:'currencies':current().name }}</p>
            <p class="text-sm text-gray-900">{{ 'ops.settings.currency_current' | transloco: { code: current().code } }}</p>
          </div>
        </div>

        <div>
          <label for="currency-select" class="block text-base font-semibold text-gray-900 mb-1.5">{{ 'ops.settings.currency_change' | transloco }}</label>
          <select id="currency-select" [ngModel]="selected()" (ngModelChange)="selected.set($event)"
            class="w-full rounded-xl border border-gray-200 px-4 py-3 text-base text-gray-900 bg-white focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20">
            @for (c of currencies(); track c.code) {
            <option [value]="c.code">{{ c.code | refLabel:'currencies':c.name }} ({{ c.code }} · {{ c.symbol }})</option>
            }
          </select>
          <p class="mt-2 text-base text-gray-900">{{ 'ops.settings.currency_preview' | transloco }}<strong>{{ preview() }}</strong></p>
        </div>

        <p class="text-sm text-gray-900 border-l-4 border-amber-300 pl-3">
          {{ 'ops.settings.currency_warning_before' | transloco }}<strong>{{ 'ops.settings.currency_warning_strong' | transloco }}</strong>{{ 'ops.settings.currency_warning_after' | transloco }}
        </p>

        <button type="button" (click)="save()" [disabled]="isSaving() || selected() === current().code"
          class="px-6 py-3 text-base font-semibold text-white bg-primary-600 rounded-xl hover:bg-primary-700 disabled:opacity-50">
          {{ (isSaving() ? 'ops.settings.currency_saving' : 'ops.settings.currency_save') | transloco }}
        </button>
      </div>
    </div>
  `,
})
export class CurrencySettingsComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly profileService = inject(BusinessProfileService);
  private readonly currencyService = inject(CurrencyService);
  private readonly refs = inject(ReferenceLabelsService);
  private readonly dialog = inject(SunuDialogService);
  private readonly t = inject(TranslocoService);

  currencies = signal<Currency[]>([]);
  selected = signal<string>(this.currencyService.currency().code);
  isSaving = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  current = this.currencyService.currency;

  preview = computed(() => {
    const c = this.currencies().find((x) => x.code === this.selected()) ?? this.current();
    const formatted = new Intl.NumberFormat(getActiveLocale(), { minimumFractionDigits: c.decimals, maximumFractionDigits: c.decimals }).format(12500.5);
    return `${formatted} ${c.symbol}`;
  });

  ngOnInit(): void {
    this.http.get<{ data: Currency[] }>(`${environment.apiUrl}/business/currencies`).subscribe({
      next: (res) => this.currencies.set(res.data ?? []),
      error: () => this.errorMessage.set(this.t.translate('ops.settings.currency_load_error')),
    });
    this.profileService.getProfile(true).subscribe({
      next: (res) => this.selected.set(res.data.currency?.code ?? this.currencyService.currency().code),
    });
  }

  async save(): Promise<void> {
    const target = this.currencies().find((c) => c.code === this.selected());
    if (!target || target.code === this.current().code || this.isSaving()) return;

    const confirmed = await this.dialog.confirm(
      this.t.translate('ops.settings.currency_confirm', { from: this.current().code, to: target.code, symbol: target.symbol }),
      { title: this.t.translate('ops.settings.currency_change_title'), destructive: true, confirmText: this.t.translate('ops.settings.currency_change_title') },
    );
    if (!confirmed) {
      this.selected.set(this.current().code);
      return;
    }

    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.isSaving.set(true);

    this.profileService.updateProfile({ settings: { currency: target.code } } as never).subscribe({
      next: () => {
        this.isSaving.set(false);
        this.successMessage.set(this.t.translate('ops.settings.currency_changed', { name: this.refs.label('currencies', target.code, target.name), symbol: target.symbol }));
      },
      error: (err) => {
        this.isSaving.set(false);
        this.errorMessage.set(err?.error?.errors?.['settings.currency']?.[0] ?? err?.error?.message ?? this.t.translate('ops.settings.currency_change_error'));
      },
    });
  }
}
