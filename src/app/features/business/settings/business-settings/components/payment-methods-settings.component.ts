import { Component, OnInit, computed, effect, inject, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PaymentMethodsService } from '../../../services/payment-methods.service';

interface EditableMethod {
  code: string | null;
  label: string;
  enabled: boolean;
  builtin: boolean;
}

/** Suggestions fréquentes en Afrique de l'Ouest : un clic pour les ajouter. */
const SUGGESTION_KEYS = ['wave', 'orange_money', 'free_money', 'bank_transfer', 'cheque', 'credit'];

@Component({
  selector: 'app-business-payment-methods-settings',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslocoPipe],
  template: `
    @if (errorMessage()) {
    <div class="mb-6 p-4 rounded-xl bg-red-50 border border-red-100 text-red-800 text-base" role="alert">{{ errorMessage() }}</div>
    }
    @if (successMessage()) {
    <div class="mb-6 p-4 rounded-xl bg-green-50 border border-green-100 text-green-800 text-base" role="status">{{ successMessage() }}</div>
    }

    <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
      <div class="px-6 py-4 border-b border-gray-100 bg-gray-50/60">
        <h2 class="text-lg font-bold text-gray-900">{{ 'ops.settings.payment_methods_title' | transloco }}</h2>
        <p class="text-base text-gray-900 mt-1">
          {{ 'ops.settings.payment_methods_subtitle' | transloco }}
        </p>
      </div>

      <div class="p-6 space-y-6">
        <ul class="space-y-3">
          @for (m of methods(); track $index) {
          <li class="flex items-center gap-3 rounded-xl border border-gray-200 px-4 py-3" [class.bg-gray-50]="!m.enabled">
            <span class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              [class]="m.enabled ? 'bg-primary-50 text-primary-700' : 'bg-gray-100 text-gray-900'">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" [attr.d]="iconFor(m.code)" />
              </svg>
            </span>
            <span class="flex-1 min-w-0">
              <span class="block text-base font-semibold text-gray-900 truncate">{{ m.label }}</span>
              <span class="block text-sm text-gray-900">{{ (m.builtin ? 'ops.settings.method_default' : 'ops.settings.method_custom') | transloco }}</span>
            </span>
            @if (!m.builtin) {
            <button type="button" (click)="remove($index)" [attr.aria-label]="'ops.settings.delete_method_aria' | transloco: { label: m.label }" [title]="'ops.settings.delete_method_title' | transloco"
              class="p-2 rounded-lg text-gray-900 hover:bg-red-50 hover:text-red-600 transition-colors">
              <svg class="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
            }
            <button type="button" role="switch" [attr.aria-checked]="m.enabled" [attr.aria-label]="(m.enabled ? 'ops.settings.disable_method_aria' : 'ops.settings.enable_method_aria') | transloco: { label: m.label }"
              (click)="setEnabled($index, !m.enabled)"
              class="relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              [class]="m.enabled ? 'bg-primary-600' : 'bg-gray-300'">
              <span class="inline-block h-5 w-5 rounded-full bg-white shadow transition-transform"
                [class]="m.enabled ? 'translate-x-6' : 'translate-x-1'"></span>
            </button>
          </li>
          }
        </ul>

        <div>
          <label for="pm-new" class="block text-base font-semibold text-gray-900 mb-1.5">{{ 'ops.settings.new_method' | transloco }}</label>
          <div class="flex flex-col sm:flex-row gap-3">
            <input id="pm-new" type="text" [(ngModel)]="newLabel" (keydown.enter)="addCustom()" maxlength="40" [placeholder]="'ops.settings.new_method_ph' | transloco"
              class="flex-1 rounded-xl border border-gray-200 px-4 py-3 text-base text-gray-900 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20" />
            <button type="button" (click)="addCustom()" [disabled]="!newLabel.trim()"
              class="px-5 py-3 text-base font-semibold text-primary-800 bg-primary-50 border border-primary-200 rounded-xl hover:bg-primary-100 disabled:opacity-50">
              {{ 'ops.settings.add' | transloco }}
            </button>
          </div>
          @if (availableSuggestions().length) {
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span class="text-sm text-gray-900">{{ 'ops.settings.suggestions' | transloco }}</span>
            @for (s of availableSuggestions(); track s) {
            <button type="button" (click)="addSuggestion(s)"
              class="px-3 py-1.5 text-sm font-semibold text-gray-900 bg-white border border-gray-300 rounded-full hover:border-primary-400 hover:bg-primary-50 transition-colors">
              + {{ s }}
            </button>
            }
          </div>
          }
        </div>

        <p class="text-sm text-gray-900 border-l-4 border-primary-200 pl-3">
          {{ 'ops.settings.methods_note_1' | transloco }}<br>
          {{ 'ops.settings.methods_note_cash_before' | transloco }}<strong>{{ 'ops.settings.methods_note_cash_strong' | transloco }}</strong>{{ 'ops.settings.methods_note_after' | transloco }}
        </p>

        <div class="pt-2">
          <button type="button" (click)="save()" [disabled]="isSaving() || !canSave()"
            class="px-6 py-3 text-base font-semibold text-white bg-primary-600 rounded-xl hover:bg-primary-700 disabled:opacity-50">
            {{ (isSaving() ? 'ops.settings.methods_saving' : 'ops.settings.methods_save') | transloco }}
          </button>
          @if (!canSave()) {
          <p class="mt-2 text-sm text-red-700">{{ 'ops.settings.methods_keep_one' | transloco }}</p>
          }
        </div>
      </div>
    </div>
  `,
})
export class PaymentMethodsSettingsComponent implements OnInit {
  private readonly service = inject(PaymentMethodsService);
  private readonly t = inject(TranslocoService);

  methods = signal<EditableMethod[]>([]);
  newLabel = '';
  isSaving = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  canSave = computed(() => this.methods().some((m) => m.enabled) && this.methods().every((m) => m.label.trim().length >= 2));

  availableSuggestions = computed(() => {
    const taken = this.methods().map((m) => m.label.trim().toLowerCase());
    return SUGGESTION_KEYS
      .map((key) => this.t.translate(`reference.payment_suggestions.${key}`))
      .filter((s) => !taken.includes(s.toLowerCase()));
  });

  constructor() {
    // La liste éditable reflète la configuration du serveur dès qu'elle est chargée ou enregistrée.
    effect(() => {
      if (!this.service.loaded()) return;
      const all = this.service.all();
      untracked(() => this.methods.set(all.map((m) => ({ ...m }))));
    });
  }

  ngOnInit(): void {
    this.service.refresh();
  }

  /** Icône (chemin SVG) selon le mode : espèces, carte, mobile ou générique. */
  iconFor(code: string | null): string {
    switch (code) {
      case 'cash':
        return 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z';
      case 'card':
        return 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z';
      case 'mobile_money':
        return 'M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z';
      default:
        return 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z';
    }
  }

  setEnabled(index: number, enabled: boolean): void {
    this.methods.update((list) => list.map((m, i) => (i === index ? { ...m, enabled } : m)));
  }

  remove(index: number): void {
    this.methods.update((list) => list.filter((_, i) => i !== index));
  }

  addSuggestion(label: string): void {
    this.newLabel = label;
    this.addCustom();
  }

  addCustom(): void {
    const label = this.newLabel.trim();
    if (!label) return;
    if (this.methods().some((m) => m.label.trim().toLowerCase() === label.toLowerCase())) {
      this.errorMessage.set(this.t.translate('ops.settings.method_exists'));
      return;
    }
    this.errorMessage.set(null);
    this.methods.update((list) => [...list, { code: null, label, enabled: true, builtin: false }]);
    this.newLabel = '';
  }

  save(): void {
    if (this.isSaving() || !this.canSave()) return;
    this.errorMessage.set(null);
    this.successMessage.set(null);
    this.isSaving.set(true);

    const payload = this.methods().map((m) => ({
      ...(m.code ? { code: m.code } : {}),
      label: m.label.trim(),
      enabled: m.enabled,
    }));

    this.service.save(payload as never).subscribe({
      next: (res) => {
        this.methods.set(res.data.map((m) => ({ ...m })));
        this.isSaving.set(false);
        this.successMessage.set(this.t.translate('ops.settings.methods_saved'));
      },
      error: (err) => {
        this.isSaving.set(false);
        this.errorMessage.set(
          err?.error?.errors?.methods?.[0] ?? err?.error?.message ?? this.t.translate('ops.settings.methods_save_error'),
        );
      },
    });
  }
}
