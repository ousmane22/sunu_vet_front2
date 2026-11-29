import { Component, inject, input, output, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormatPricePipe } from '../../../../../core/pipes';

import { CurrencySymbolPipe } from '../../../../../core/pipes/currency-symbol.pipe';

@Component({
    selector: 'app-cash-register-close-modal',
    standalone: true,
    imports: [TranslocoPipe, CurrencySymbolPipe, CommonModule, ReactiveFormsModule, FormatPricePipe],
    templateUrl: './cash-register-close-modal.component.html',
})
export class CashRegisterCloseModalComponent {
    private fb = inject(FormBuilder);
    private t = inject(TranslocoService);

    open               = input<boolean>(false);
    theoreticalBalance = input<number>(0);
    isSubmitting       = input<boolean>(false);
    prefillValue       = input<number | null>(null);
    isCorrection       = input<boolean>(false);

    closeModal              = output<void>();
    closingBalanceConfirmed = output<number>();

    form = this.fb.group({
        closing_balance: [0 as number, [Validators.required, Validators.min(0)]],
    });

    modalTitle    = computed(() => this.t.translate(this.isCorrection() ? 'ops.cash.close.title_correction' : 'ops.cash.close.title'));
    modalSubtitle = computed(() => this.t.translate(this.isCorrection()
        ? 'ops.cash.close.subtitle_correction'
        : 'ops.cash.close.subtitle'));
    submitLabel   = computed(() => this.t.translate(this.isCorrection() ? 'ops.cash.close.submit_correction' : 'ops.cash.close.submit'));

    constructor() {
        effect(() => {
            if (this.open()) {
                const prefill = this.prefillValue();
                this.form.reset({ closing_balance: prefill !== null ? Math.round(Number(prefill)) : 0 });
            } else {
                this.form.reset({ closing_balance: 0 });
            }
        });
    }

    get difference(): number {
        return (Number(this.form.get('closing_balance')!.value) || 0) - this.theoreticalBalance();
    }

    submit(): void {
        if (this.form.invalid || this.isSubmitting()) return;
        this.closingBalanceConfirmed.emit(Number(this.form.value.closing_balance));
    }
}
