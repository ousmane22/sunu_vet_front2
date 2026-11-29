import { getActiveCurrency } from '../../../../core/utils/format.util';
import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { PaymentMethodsService } from '../../services/payment-methods.service';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate as formatDateUtil, formatPrice, getActiveLocale } from '../../../../core/utils/format.util';
import type { CashRegister, CashTransaction } from '../../models';
import {
    isCashRefund,
    sumCashBusinessExpenses,
    sumCashIncome,
    sumCashRefunds,
    sumIncomeByMethod,
    sumIncomeOtherMethods,
    sumPhysicalCashTheoreticalBalance,
} from '../utils/cash-transaction.util';

/** Remplace les espaces Unicode (ex. U+202F) par un espace standard pour un rendu PDF correct. */
function pdfSafePrice(value: number | null | undefined): string {
    return formatPrice(value).replace(/[\u202f\u00a0]/g, ' ');
}

/**
 * Service dédié à l'export PDF du rapport de caisse d'une session.
 */
@Injectable({ providedIn: 'root' })
export class CashRegisterReportPdfService {
    private i18n = inject(TranslocoService);
    private paymentMethods = inject(PaymentMethodsService);

    private t(key: string, params?: Record<string, unknown>): string {
        return this.i18n.translate('ops.cash.pdf.' + key, params);
    }

    private totalIncome(register: CashRegister): number {
        return sumCashIncome(register.transactions);
    }

    private totalExpense(register: CashRegister): number {
        return sumCashBusinessExpenses(register.transactions);
    }

    private totalRefund(register: CashRegister): number {
        return sumCashRefunds(register.transactions);
    }

    private theoreticalBalance(register: CashRegister): number {
        return sumPhysicalCashTheoreticalBalance(register.opening_balance, register.transactions);
    }

    exportSessionPdf(register: CashRegister): void {
        const doc = new jsPDF();
        const dateStr = formatDateUtil(register.date, true);
        const caissier = register.user?.name ?? '—';

        doc.setFontSize(16);
        doc.text(this.t('session_title'), 14, 20);
        doc.setFontSize(10);
        doc.text(this.t('session_subtitle', { date: dateStr, cashier: caissier }), 14, 28);

        const opening = Number(register.opening_balance) || 0;
        const income = this.totalIncome(register);
        const cashIncome = sumIncomeByMethod(register.transactions, 'cash');
        const cardIncome = sumIncomeByMethod(register.transactions, 'card');
        const mobileIncome = sumIncomeByMethod(register.transactions, 'mobile_money');
        const otherIncome = sumIncomeOtherMethods(register.transactions);
        const expense = this.totalExpense(register);
        const refund = this.totalRefund(register);
        const theoretical = this.theoreticalBalance(register);

        autoTable(doc, {
            startY: 36,
            head: [[this.t('col_item'), this.t('col_amount', { currency: getActiveCurrency().symbol })]],
            body: [
                [this.t('opening_float'), pdfSafePrice(opening)],
                [this.t('income_total'), `+ ${pdfSafePrice(income)}`],
                [this.t('income_cash'), `+ ${pdfSafePrice(cashIncome)}`],
                [this.t('income_card'), `+ ${pdfSafePrice(cardIncome)}`],
                [this.t('income_mobile'), `+ ${pdfSafePrice(mobileIncome)}`],
                ...(otherIncome > 0 ? [[this.t('income_other'), `+ ${pdfSafePrice(otherIncome)}`]] : []),
                [this.t('expenses'), `- ${pdfSafePrice(expense)}`],
                [this.t('refunds'), `- ${pdfSafePrice(refund)}`],
                [this.t('theoretical_drawer'), pdfSafePrice(theoretical)],
            ],
            styles: { fontSize: 10 },
            headStyles: { fillColor: [71, 85, 105] },
        });

        let finalY = (doc as any).lastAutoTable?.finalY ?? 36;
        finalY += 10;

        doc.setFontSize(11);
        doc.text(this.t('journal'), 14, finalY);
        finalY += 8;

        const transactions = [...(register.transactions ?? [])].sort(
            (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );
        if (transactions.length === 0) {
            doc.setFontSize(9);
            doc.text(this.t('no_transactions'), 14, finalY);
            finalY += 10;
        } else {
            const rows: string[][] = transactions.map((tx: CashTransaction) => {
                const kind = tx.type === 'income'
                    ? this.t('kind_income')
                    : (isCashRefund(tx) ? this.t('kind_refund') : this.t('kind_expense'));
                const libelle = `${kind}${this.t('colon')}${(tx.description || tx.category || '—')}`.slice(0, 45);
                const heure = new Date(tx.date).toLocaleTimeString(getActiveLocale(), { hour: '2-digit', minute: '2-digit' });
                const montant = tx.type === 'income'
                    ? `+ ${pdfSafePrice(Number(tx.amount))}`
                    : `- ${pdfSafePrice(Number(tx.amount))}`;
                const mode = tx.type === 'income' && tx.payment_method
                    ? this.paymentMethods.label(tx.payment_method)
                    : '—';
                return [heure, libelle, mode, tx.user?.name ?? '—', montant];
            });
            autoTable(doc, {
                startY: finalY,
                head: [[this.t('col_time'), this.t('col_label'), this.t('col_method'), this.t('col_operator'), this.t('col_amount_short')]],
                body: rows,
                styles: { fontSize: 8 },
                headStyles: { fillColor: [71, 85, 105] },
            });
            finalY = (doc as any).lastAutoTable?.finalY + 8;
        }

        if (register.status === 'closed' && register.closing_balance != null) {
            const closing = Number(register.closing_balance) || 0;
            const ecart = closing - theoretical;
            doc.setFontSize(10);
            doc.text(this.t('counted_final', { amount: pdfSafePrice(closing) }), 14, finalY);
            doc.text(this.t('difference', { amount: (ecart >= 0 ? '+' : '') + pdfSafePrice(ecart) }), 14, finalY + 6);
        }

        const safeDate = register.date ? new Date(register.date).toISOString().slice(0, 10) : '';
        doc.save(`rapport_caisse_session_${safeDate}_${register.id}.pdf`);
    }

    exportHistoryPdf(
        history: CashRegister[],
        getTheoreticalFinal: (reg: CashRegister) => number,
        getDifference: (reg: CashRegister) => number
    ): void {
        const doc = new jsPDF();
        const rows = history.map((reg) => {
            const dateStr = formatDateUtil(reg.date, false);
            const caissier = reg.user?.name ?? '—';
            const fondsFinal = reg.status === 'closed' ? pdfSafePrice(Number(reg.closing_balance) || 0) : this.t('in_progress');
            const theorique = reg.status === 'closed' ? pdfSafePrice(getTheoreticalFinal(reg)) : '—';
            const diff = getDifference(reg);
            const ecart = reg.status === 'closed' ? (diff > 0 ? '+' : '') + pdfSafePrice(diff) : '—';
            const statut = reg.status === 'open' ? this.t('status_open') : this.t('status_closed');
            return [dateStr, caissier, fondsFinal, theorique, ecart, statut];
        });
        doc.setFontSize(16);
        doc.text(this.t('history_title'), 14, 20);
        doc.setFontSize(10);
        doc.text(this.t('generated_on', { date: formatDateUtil(new Date().toISOString(), true) }), 14, 28);
        autoTable(doc, {
            startY: 34,
            head: [[this.t('col_date'), this.t('col_cashier'), this.t('col_final'), this.t('col_theoretical'), this.t('col_difference'), this.t('col_status')]],
            body: rows,
            styles: { fontSize: 9 },
            headStyles: { fillColor: [71, 85, 105] },
        });
        doc.save(`rapport_caisse_sessions_${new Date().getTime()}.pdf`);
    }
}
