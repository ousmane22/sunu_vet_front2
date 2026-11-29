import { Component, input, output, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { DetailSlideOverComponent } from '../../../../../shared/components/detail-slide-over/detail-slide-over.component';
import { FormatDatePipe } from '../../../../../core/pipes';
import { CashRegisterDetailsComponent } from '../cash-register-details.component';
import type { CashRegister } from '../../../models';

@Component({
    selector: 'app-cash-register-details-modal',
    standalone: true,
    imports: [CommonModule, TranslocoPipe, DetailSlideOverComponent, FormatDatePipe, CashRegisterDetailsComponent],
    templateUrl: './cash-register-details-modal.component.html',
})
export class CashRegisterDetailsModalComponent {
    private t = inject(TranslocoService);

    register = input<CashRegister | null>(null);
    close = output<void>();

    subtitle = computed(() => {
        const reg = this.register();
        if (!reg) return null;
        const caissier = reg.user?.name ?? '—';
        return `${caissier} · ${this.t.translate(reg.status === 'open' ? 'ops.cash.details_modal.session_open' : 'ops.cash.details_modal.session_closed')}`;
    });
}
