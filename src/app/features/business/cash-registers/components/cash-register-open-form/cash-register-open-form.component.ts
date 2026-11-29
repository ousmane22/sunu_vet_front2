import { Component, input, output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';

import { CurrencySymbolPipe } from '../../../../../core/pipes/currency-symbol.pipe';

@Component({
    selector: 'app-cash-register-open-form',
    standalone: true,
    imports: [TranslocoPipe, CurrencySymbolPipe, CommonModule, ReactiveFormsModule],
    templateUrl: './cash-register-open-form.component.html',
})
export class CashRegisterOpenFormComponent {
    openForm = input.required<FormGroup>();
    isSubmitting = input<boolean>(false);
    submit = output<void>();
}




