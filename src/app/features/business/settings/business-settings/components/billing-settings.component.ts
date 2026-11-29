import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { BusinessProfileService } from '../../../services/business-profile.service';
import type { BusinessProfile } from '../../../models';

@Component({
    selector: 'app-business-billing-settings',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, TranslocoPipe],
    template: `
    @if (isLoading()) {
    <div class="flex justify-center py-12">
        <svg class="animate-spin h-10 w-10 text-primary-600" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
        </svg>
    </div>
    } @else {
    @if (errorMessage()) {
    <div class="mb-6 p-4 rounded-xl bg-red-50 border border-red-100 text-red-800 text-sm">
        {{ errorMessage() }}
    </div>
    }
    @if (successMessage()) {
    <div class="mb-6 p-4 rounded-xl bg-green-50 border border-green-100 text-green-800 text-sm">
        {{ successMessage() }}
    </div>
    }

    <form [formGroup]="form" (ngSubmit)="onSubmit()" class="space-y-6">
        <div class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div class="px-6 py-4 border-b border-gray-100 bg-gray-50/60 flex items-center gap-3">
                <svg class="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                        d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <h2 class="text-base font-bold text-gray-900">{{ 'ops.settings.billing_title' | transloco }}</h2>
            </div>

            <div class="p-6 space-y-8">
                <!-- Exiger caisse -->
                <div class="flex items-start justify-between gap-6">
                    <div class="flex-1 min-w-0">
                        <label for="require_open_register" class="text-sm font-bold text-gray-900 cursor-pointer">
                            {{ 'ops.settings.billing_require' | transloco }}
                        </label>
                        <p class="mt-1 text-sm text-gray-500">
                            {{ 'ops.settings.require_on_prefix' | transloco }}<strong>{{ 'ops.settings.require_on_enabled' | transloco }}</strong>{{ 'ops.settings.require_on_suffix' | transloco }}<em>{{ 'ops.settings.require_on_how' | transloco }}</em>{{ 'ops.settings.require_on_tail' | transloco }}
                        </p>
                        <p class="mt-2 text-sm text-gray-500">
                            {{ 'ops.settings.require_off_prefix' | transloco }}<strong>{{ 'ops.settings.require_off_disabled' | transloco }}</strong>{{ 'ops.settings.require_off_suffix' | transloco }}
                        </p>
                    </div>
                    <div class="flex items-center h-5 mt-1 shrink-0">
                        <label class="relative inline-flex items-center cursor-pointer">
                            <input id="require_open_register" type="checkbox" formControlName="require_open_register"
                                class="sr-only peer" />
                            <div
                                class="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-primary-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary-600">
                            </div>
                        </label>
                    </div>
                </div>

                <div class="border-t border-gray-100 pt-6">
                    <p class="text-sm font-bold text-gray-900">{{ 'ops.settings.billing_mode' | transloco }}</p>
                    <p class="mt-1 text-sm text-gray-500 mb-4">
                        {{ 'ops.settings.billing_mode_hint' | transloco }}
                    </p>

                    <div class="grid gap-3 sm:grid-cols-2">
                        <label
                            class="relative flex cursor-pointer rounded-xl border-2 p-4 transition-colors"
                            [class.border-primary-600]="form.value.cash_register_mode === 'shared'"
                            [class.bg-primary-50/40]="form.value.cash_register_mode === 'shared'"
                            [class.border-gray-200]="form.value.cash_register_mode !== 'shared'"
                            [class.hover:border-gray-300]="form.value.cash_register_mode !== 'shared'"
                        >
                            <input type="radio" formControlName="cash_register_mode" value="shared"
                                class="sr-only" />
                            <div class="min-w-0">
                                <p class="text-sm font-bold text-gray-900">
                                    {{ 'ops.settings.mode_shared' | transloco }}
                                    <span class="ml-1 text-[10px] font-bold uppercase tracking-wide text-primary-700 bg-primary-100 px-1.5 py-0.5 rounded">{{ 'ops.settings.recommended' | transloco }}</span>
                                </p>
                                <p class="mt-1.5 text-xs text-gray-600 leading-relaxed">
                                    {{ 'ops.settings.mode_shared_hint' | transloco }}
                                </p>
                            </div>
                        </label>

                        <label
                            class="relative flex cursor-pointer rounded-xl border-2 p-4 transition-colors"
                            [class.border-primary-600]="form.value.cash_register_mode === 'personal'"
                            [class.bg-primary-50/40]="form.value.cash_register_mode === 'personal'"
                            [class.border-gray-200]="form.value.cash_register_mode !== 'personal'"
                            [class.hover:border-gray-300]="form.value.cash_register_mode !== 'personal'"
                        >
                            <input type="radio" formControlName="cash_register_mode" value="personal"
                                class="sr-only" />
                            <div class="min-w-0">
                                <p class="text-sm font-bold text-gray-900">{{ 'ops.settings.mode_personal' | transloco }}</p>
                                <p class="mt-1.5 text-xs text-gray-600 leading-relaxed">
                                    {{ 'ops.settings.mode_personal_hint' | transloco }}
                                </p>
                            </div>
                        </label>
                    </div>
                </div>
            </div>
        </div>

        <div class="flex justify-end gap-3 pt-2">
            <button type="submit" [disabled]="form.invalid || isSaving()"
                class="px-6 py-2.5 text-sm font-medium text-white bg-primary-600 rounded-xl hover:bg-primary-700 focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none transition flex items-center gap-2">
                @if (isSaving()) {
                <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"></circle>
                    <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                </svg>
                <span>{{ 'ops.settings.saving' | transloco }}</span>
                } @else {
                <span>{{ 'ops.settings.save_changes' | transloco }}</span>
                }
            </button>
        </div>
    </form>
    }
  `
})
export class BillingSettingsComponent implements OnInit {
    private fb = inject(FormBuilder);
    private profileService = inject(BusinessProfileService);
    private t = inject(TranslocoService);

    profile = signal<BusinessProfile | null>(null);
    isLoading = signal(true);
    isSaving = signal(false);
    successMessage = signal<string | null>(null);
    errorMessage = signal<string | null>(null);

    form = this.fb.group({
        require_open_register: [false],
        cash_register_mode: ['shared' as 'shared' | 'personal'],
    });

    ngOnInit(): void {
        this.loadProfile();
    }

    loadProfile(): void {
        this.isLoading.set(true);
        this.errorMessage.set(null);
        this.profileService.getProfile().subscribe({
            next: (res) => {
                this.profile.set(res.data);
                this.form.patchValue({
                    require_open_register: res.data.settings?.require_open_register ?? false,
                    cash_register_mode: res.data.settings?.shared_cash_register === false ? 'personal' : 'shared',
                });
                this.isLoading.set(false);
            },
            error: (err) => {
                this.errorMessage.set(err.error?.message ?? this.t.translate('ops.settings.load_error'));
                this.isLoading.set(false);
            },
        });
    }

    onSubmit(): void {
        if (this.form.invalid || this.isSaving()) return;

        this.isSaving.set(true);
        this.successMessage.set(null);
        this.errorMessage.set(null);

        const value = this.form.getRawValue();
        const payload = {
            settings: {
                ...(this.profile()?.settings || {}),
                require_open_register: value.require_open_register ?? false,
                shared_cash_register: value.cash_register_mode === 'shared',
            },
        };

        this.profileService.updateProfile(payload).subscribe({
            next: (res) => {
                this.profile.set(res.data);
                this.successMessage.set(res.message ?? this.t.translate('ops.settings.saved'));
                this.isSaving.set(false);
            },
            error: (err) => {
                this.errorMessage.set(
                    err.error?.message ?? err.error?.errors
                        ? Object.values(err.error.errors).flat().join(' ')
                        : this.t.translate('ops.settings.error')
                );
                this.isSaving.set(false);
            },
        });
    }
}
