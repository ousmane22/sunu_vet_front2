import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FormatPricePipe } from '../../../../core/pipes';
import { PaymentService, type PaymentStats } from '../../services/payment.service';
import { ClientService } from '../../services/client.service';
import { PaginationComponent } from '../../../../shared/components/pagination/pagination.component';
import type { Payment, Client } from '../../models';

import { PaymentMethodsService } from '../../services/payment-methods.service';

@Component({
    selector: 'app-payments-list',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, FormatPricePipe, PaginationComponent, TranslocoPipe],
    templateUrl: './payments-list.component.html',
})
export class PaymentsListComponent implements OnInit {
    paymentMethodsService = inject(PaymentMethodsService);

    /** Filtre : tous les modes configurés, même désactivés (pour retrouver d'anciens paiements). */
    paymentMethodFilterOptions = computed(() => {
        const all = this.paymentMethodsService.all();
        return all.length ? all : this.paymentMethodsService.enabled();
    });

    private paymentService = inject(PaymentService);
    private clientService = inject(ClientService);
    private fb = inject(FormBuilder);
    private t = inject(TranslocoService);

    payments = signal<Payment[]>([]);
    clients = signal<Client[]>([]);
    isLoading = signal(true);
    totalCount = signal(0);
    currentPage = signal(1);
    lastPage = signal(1);
    perPage = signal(15);
    stats = signal<PaymentStats | null>(null);

    readonly today = new Date().toISOString().slice(0, 10);

    filterForm = this.fb.group({
        date: [this.today],
        payment_method: [''],
        client_id: [''],
    });

    periodLabel = computed(() => {
        const d = this.filterForm.value.date;
        if (!d) return this.t.translate('ops.payments.all_dates');
        return d === this.today ? this.t.translate('ops.payments.today') : d;
    });

    /** Total des paiements (depuis les stats backend ou la somme locale de repli). */
    filteredTotal = computed(() =>
        this.stats()?.total_amount ?? this.payments().reduce((acc, p) => acc + Number(p.amount), 0)
    );

    ngOnInit(): void {
        this.loadInitialData();
        this.loadPayments(1);
        this.filterForm.valueChanges.subscribe(() => this.loadPayments(1));
    }

    loadInitialData(): void {
        this.clientService.getAll().subscribe((res) => this.clients.set(res.data));
    }

    loadPayments(page = 1): void {
        this.isLoading.set(true);
        const val = {
            ...this.filterForm.value,
            page,
            per_page: this.perPage(),
        };

        this.paymentService.getAll(val).subscribe({
            next: (res) => {
                const list = Array.isArray(res?.data) ? res.data : [];
                this.payments.set(list);
                if (res?.meta) {
                    this.currentPage.set(res.meta.current_page);
                    this.lastPage.set(res.meta.last_page);
                    this.totalCount.set(res.meta.total);
                } else {
                    this.currentPage.set(page);
                    this.lastPage.set(1);
                    this.totalCount.set(list.length);
                }
                const summary = res?.stats || res?.summary;
                if (summary) {
                    this.stats.set(summary);
                }
                this.isLoading.set(false);
            },
            error: () => {
                this.payments.set([]);
                this.totalCount.set(0);
                this.isLoading.set(false);
            },
        });
    }

    changePage(page: number): void {
        if (page >= 1 && page <= this.lastPage()) {
            this.loadPayments(page);
        }
    }

    resetFilters(): void {
        this.filterForm.reset(
            { date: this.today, payment_method: '', client_id: '' },
            { emitEvent: false }
        );
        this.loadPayments(1);
    }

    getPaymentMethodLabel(method: string): string {
        return this.paymentMethodsService.label(method);
    }

    getPaymentMethodClass(method: string): string {
        return this.paymentMethodsService.badgeClass(method);
    }

    getPayableTypeLabel(payableType: string | null | undefined): string {
        if (!payableType) return '—';
        const short = payableType.split('\\').pop() ?? payableType;
        switch (short) {
            case 'Sale': return 'ops.payments.type_sale';
            case 'Consultation': return 'ops.payments.type_consultation';
            default: return short;
        }
    }

    getPayableTypeClass(payableType: string | null | undefined): string {
        if (payableType?.includes('Sale')) return 'bg-primary-100 text-primary-900 border-primary-300';
        if (payableType?.includes('Consultation')) return 'bg-teal-100 text-teal-900 border-teal-300';
        return 'bg-gray-100 text-black border-gray-300';
    }
}
