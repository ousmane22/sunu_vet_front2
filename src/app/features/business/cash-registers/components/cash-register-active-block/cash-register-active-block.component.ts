import { Component, input, output, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { getActiveLocale } from '../../../../../core/utils/format.util';
import { FormatPricePipe } from '../../../../../core/pipes';
import { AuthService } from '../../../../auth/services/auth.service';
import { sumCashNetIncome, sumCashRefunds, sumIncomeByMethod, sumIncomeOtherMethods } from '../../utils/cash-transaction.util';
import type { CashRegister } from '../../../models';

@Component({
    selector: 'app-cash-register-active-block',
    standalone: true,
    imports: [CommonModule, TranslocoPipe, FormatPricePipe],
    templateUrl: './cash-register-active-block.component.html',
})
export class CashRegisterActiveBlockComponent {
    private auth = inject(AuthService);
    private t = inject(TranslocoService);

    register = input.required<CashRegister>();
    theoreticalBalance = input.required<number>();

    openCloseModal = output<void>();
    openMovements = output<void>();

    isOwnRegister = computed(() => {
        const reg = this.register();
        const userId = this.auth.currentUser()?.id;
        return !!reg?.user?.id && reg.user.id === userId;
    });

    cashierLabel = computed(() => this.register()?.user?.name ?? this.t.translate('ops.cash.active.cashier_default'));

    /** Encaissé net (entrées − remboursements), aligné avec les rapports. */
    netIncomeToday = computed(() => sumCashNetIncome(this.register()?.transactions));

    refundsToday = computed(() => sumCashRefunds(this.register()?.transactions));

    cashIncomeToday = computed(() => sumIncomeByMethod(this.register()?.transactions, 'cash'));
    cardIncomeToday = computed(() => sumIncomeByMethod(this.register()?.transactions, 'card'));
    mobileIncomeToday = computed(() => sumIncomeByMethod(this.register()?.transactions, 'mobile_money'));
    /** Modes personnalisés de la clinique (Wave, virement, chèque…). */
    otherIncomeToday = computed(() => sumIncomeOtherMethods(this.register()?.transactions));

    openedAtLabel = computed(() => {
        const reg = this.register();
        const raw = reg?.date || reg?.created_at;
        if (!raw) return '';
        const d = new Date(raw);
        const time = d.toLocaleTimeString(getActiveLocale(), { hour: '2-digit', minute: '2-digit' });
        const date = d.toLocaleDateString(getActiveLocale());
        return `${time} · ${date}`;
    });

    elapsedLabel = computed(() => {
        const reg = this.register();
        const raw = reg?.date || reg?.created_at;
        if (!raw) return '';
        const start = new Date(raw).getTime();
        const mins = Math.max(0, Math.floor((Date.now() - start) / 60000));
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return h > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${m} min`;
    });
}
