import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { persistSignal, persistControl } from '../../../../core/utils/view-state.util';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { PaymentMethodsService } from '../../services/payment-methods.service';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { FormatPricePipe, FormatDatePipe } from '../../../../core/pipes';
import { ExpenseService } from '../../services/expense.service';
import { AuthService } from '../../../auth/services/auth.service';
import { PAGINATION } from '../../../../core/config/pagination.config';
import type { Expense } from '../../models';
import { ExpenseCreateModalComponent } from '../components/expense-create-modal/expense-create-modal.component';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';
import { OpenRegisterPromptService } from '../../services/open-register-prompt.service';
import { OpenRegisterPromptComponent } from '../../../../shared/components/open-register-prompt/open-register-prompt.component';

import { formatPrice } from '../../../../core/utils/format.util';

@Component({
    selector: 'app-expenses-list',
    standalone: true,
    imports: [CommonModule, TranslocoPipe, ReactiveFormsModule, FormatPricePipe, FormatDatePipe, ExpenseCreateModalComponent, OpenRegisterPromptComponent],
    templateUrl: './expenses-list.component.html',
})
export class ExpensesListComponent implements OnInit {
    private expenseService = inject(ExpenseService);
    private fb = inject(FormBuilder);
    private authService = inject(AuthService);
    private dialog = inject(SunuDialogService);
    private registerPrompt = inject(OpenRegisterPromptService);
    private t = inject(TranslocoService);
    paymentMethods = inject(PaymentMethodsService);

    can(perm: string): boolean {
        return this.authService.hasPermission(perm);
    }

    expenses = signal<Expense[]>([]);
    isLoading = signal(true);

    // Modal state
    showModal     = signal(false);
    expenseToEdit = signal<Expense | null>(null);
    showRegisterPrompt = signal(false);

    // Filters
    filterForm = persistControl('expenses.filters', this.fb.group({
        date: [''],
        category: [''],
        status: [''],
    }));


    /** Catégories : le libellé est la clé `ops.expenses.categories.<value>` (et `_short` pour la version courte). */
    readonly categories = ['achats', 'salaires', 'factures', 'entretien', 'remboursements', 'autres']
        .map((value) => ({ value }));

    totalAmount = computed(() => {
        return this.expenses()
            .filter(e => e.status === 'completed')
            .reduce((acc, curr) => acc + Number(curr.amount), 0);
    });

    ngOnInit(): void {
        this.loadExpenses();

        // Reload on filter change
        this.filterForm.valueChanges.subscribe(() => {
            this.loadExpenses();
        });
    }

    loadExpenses(): void {
        this.isLoading.set(true);
        const filters = this.filterForm.value;

        this.expenseService.getAll({
            date: filters.date || undefined,
            category: filters.category || undefined,
            status: filters.status || undefined,
            per_page: PAGINATION.DEFAULT,
        }).subscribe({
            next: (res) => {
                this.expenses.set(res.data);
                this.isLoading.set(false);
            },
            error: () => {
                this.isLoading.set(false);
            }
        });
    }

    openModal(): void {
        this.registerPrompt.canProceed().subscribe((ok) => {
            if (ok) {
                this.expenseToEdit.set(null);
                this.showModal.set(true);
            } else {
                this.showRegisterPrompt.set(true);
            }
        });
    }

    onOpenRegisterFromPrompt(): void {
        this.showRegisterPrompt.set(false);
        this.registerPrompt.openRegisterPage('/business/expenses');
    }

    closeModal(): void {
        this.showModal.set(false);
        this.expenseToEdit.set(null);
    }

    openEditModal(expense: Expense): void {
        this.expenseToEdit.set(expense);
        this.showModal.set(true);
    }

    onExpenseCreated(expense: Expense): void {
        // Insertion en tête (tri par date décroissante), zéro appel réseau
        this.expenses.update(list => [expense, ...list]);
    }

    onExpenseUpdated(updated: Expense): void {
        this.expenses.update(list => list.map(e => e.id === updated.id ? updated : e));
    }

    async cancelExpense(expense: Expense): Promise<void> {
        if (expense.status === 'cancelled') return;

        const confirmed = await this.dialog.confirm(
            this.t.translate('ops.expenses.cancel_confirm', { amount: formatPrice(expense.amount) }),
            { title: this.t.translate('ops.expenses.cancel_title'), destructive: true },
        );
        if (!confirmed) return;

        this.expenseService.cancel(expense.id).subscribe({
            next: () => this.loadExpenses(),
            error: async (err) => {
                await this.dialog.alert(err.error?.message || this.t.translate('ops.expenses.cancel_error'), {
                    type: 'danger',
                    title: this.t.translate('ops.expenses.error_title'),
                });
            },
        });
    }

    getCategoryLabel(val: string): string {
        return this.categories.some(c => c.value === val) ? this.t.translate('ops.expenses.categories.' + val) : val;
    }
}




