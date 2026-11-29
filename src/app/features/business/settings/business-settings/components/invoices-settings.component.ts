import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import jsPDF from 'jspdf';
import { SubscriptionInvoice, SubscriptionInvoiceList, SubscriptionInvoiceService } from '../../../services/subscription-invoice.service';
import { BusinessProfileService } from '../../../services/business-profile.service';
import { formatAmountIn } from '../../../../../core/utils/format.util';
import { subscriptionPaymentLabel } from '../../../../../core/utils/payment-labels.util';
import { getActiveLocale } from '../../../../../core/i18n/language.service';

/** Onglet « Factures » : l'historique de ce que la clinique a payé pour son abonnement SunuVet. */
@Component({
  selector: 'app-business-invoices-settings',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  template: `
    <div class="space-y-6">
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div class="rounded-2xl bg-white ring-1 ring-gray-200 p-5">
          <p class="text-xs font-bold uppercase tracking-wider text-black">{{ 'ops.settings.invoices_total_paid' | transloco }}</p>
          <p class="mt-1 text-2xl font-black text-black">{{ totalLabel() }}</p>
        </div>
        <div class="rounded-2xl bg-white ring-1 ring-gray-200 p-5">
          <p class="text-xs font-bold uppercase tracking-wider text-black">{{ 'ops.settings.invoices_count' | transloco }}</p>
          <p class="mt-1 text-2xl font-black text-black">{{ list()?.meta?.count ?? 0 }}</p>
        </div>
      </div>

      <div class="rounded-2xl bg-white ring-1 ring-gray-200 overflow-x-auto">
        @if (loading()) {
          <p class="p-8 text-center text-black">{{ 'ops.settings.invoices_loading' | transloco }}</p>
        } @else if (error()) {
          <p class="p-8 text-center text-red-700" role="alert">{{ error() }}</p>
        } @else if (!list()?.data?.length) {
          <div class="p-10 text-center">
            <p class="font-bold text-black">{{ 'ops.settings.invoices_empty' | transloco }}</p>
            <p class="mt-1 text-sm text-black">{{ 'ops.settings.invoices_empty_hint' | transloco }}</p>
          </div>
        } @else {
          <table class="min-w-full divide-y divide-gray-200 text-left">
            <thead class="bg-gray-50">
              <tr>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black">{{ 'ops.settings.invoices_col_number' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black">{{ 'ops.settings.invoices_col_date' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black">{{ 'ops.settings.invoices_col_plan' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black">{{ 'ops.settings.invoices_col_method' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black text-right">{{ 'ops.settings.invoices_col_amount' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black">{{ 'ops.settings.invoices_col_status' | transloco }}</th>
                <th class="px-5 py-3 text-xs font-bold uppercase text-black text-right">{{ 'ops.settings.invoices_col_receipt' | transloco }}</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100">
              @for (inv of list()!.data; track inv.id) {
                <tr class="hover:bg-gray-50">
                  <td class="px-5 py-4 text-sm font-mono text-black whitespace-nowrap">{{ inv.number }}</td>
                  <td class="px-5 py-4 text-sm text-black whitespace-nowrap">{{ inv.paid_at ? (inv.paid_at | date:'dd/MM/yyyy') : '—' }}</td>
                  <td class="px-5 py-4 text-sm text-black">
                    {{ inv.plan ?? '—' }}
                    @if (inv.period_start && inv.period_end) {
                      <span class="block text-xs text-black">{{ inv.period_start | date:'dd/MM/yyyy' }} → {{ inv.period_end | date:'dd/MM/yyyy' }}</span>
                    }
                  </td>
                  <td class="px-5 py-4 text-sm text-black whitespace-nowrap">{{ label(inv.payment_method) }}</td>
                  <td class="px-5 py-4 text-sm font-bold text-black text-right whitespace-nowrap">
                    {{ money(inv.amount, inv.currency) }}
                    @if (inv.charged_amount !== null && inv.charged_currency) {
                      <span class="block text-xs font-medium">{{ 'ops.settings.invoices_charged' | transloco: { amount: money(inv.charged_amount, inv.charged_currency) } }}</span>
                    }
                  </td>
                  <td class="px-5 py-4 whitespace-nowrap">
                    <span class="inline-flex rounded-full px-2.5 py-1 text-xs font-semibold"
                      [class]="inv.status === 'completed' ? 'bg-green-100 text-green-800' : inv.status === 'pending' ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'">
                      {{ statusLabel(inv.status) | transloco }}
                    </span>
                  </td>
                  <td class="px-5 py-4 text-right whitespace-nowrap">
                    @if (inv.status === 'completed') {
                      <button type="button" (click)="downloadReceipt(inv)"
                        class="inline-flex items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-primary-700">
                        PDF
                      </button>
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        }
      </div>
    </div>
  `,
})
export class InvoicesSettingsComponent implements OnInit {
  private service = inject(SubscriptionInvoiceService);
  private profileService = inject(BusinessProfileService);
  private t = inject(TranslocoService);

  list = signal<SubscriptionInvoiceList | null>(null);
  loading = signal(true);
  error = signal<string | null>(null);
  businessName = signal('');

  label = (code: string | null | undefined) => subscriptionPaymentLabel(code, this.t.translate.bind(this.t));
  money = formatAmountIn;

  ngOnInit(): void {
    this.service.list().subscribe({
      next: (res) => {
        this.list.set(res);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(this.t.translate('ops.settings.invoices_error'));
        this.loading.set(false);
      },
    });
    this.profileService.getProfile().subscribe({ next: (r) => this.businessName.set(r.data?.name ?? ''), error: () => undefined });
  }

  totalLabel(): string {
    const items = (this.list()?.data ?? []).filter((i) => i.status === 'completed');
    if (!items.length) return this.money(0, 'XOF');
    const currency = items[0].currency;
    const sameCurrency = items.every((i) => i.currency === currency);
    return sameCurrency ? this.money(this.list()!.meta.total, currency) : this.t.translate('ops.settings.invoices_payments_count', { count: items.length });
  }

  statusLabel(status: string): string {
    return ({ completed: 'ops.settings.invoice_status_completed', pending: 'ops.settings.invoice_status_pending', failed: 'ops.settings.invoice_status_failed', refunded: 'ops.settings.invoice_status_refunded' } as Record<string, string>)[status] ?? status;
  }

  /** Reçu PDF généré dans le navigateur (jsPDF), comme les autres documents de l'application. */
  downloadReceipt(inv: SubscriptionInvoice): void {
    const doc = new jsPDF();
    const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString(getActiveLocale()) : '—');
    // jsPDF (police standard) ne rend pas les espaces insécables : on les remplace par des espaces simples.
    const clean = (v: string) => v.replace(/[  ]/g, ' ');

    doc.setFillColor(0, 109, 119);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text('SunuVet', 14, 20);
    doc.setFontSize(11);
    doc.setFont('helvetica', 'normal');
    doc.text(this.t.translate('ops.settings.receipt_title'), 14, 28);
    doc.text(inv.number, 196, 20, { align: 'right' });

    doc.setTextColor(0, 0, 0);
    doc.setFontSize(11);
    const rows: [string, string][] = [
      [this.t.translate('ops.settings.receipt_clinic'), this.businessName() || '—'],
      [this.t.translate('ops.settings.receipt_date'), fmt(inv.paid_at)],
      [this.t.translate('ops.settings.receipt_plan'), inv.plan ?? '—'],
      [this.t.translate('ops.settings.receipt_period'), inv.period_start && inv.period_end ? this.t.translate('ops.settings.receipt_period_range', { start: fmt(inv.period_start), end: fmt(inv.period_end) }) : '—'],
      [this.t.translate('ops.settings.receipt_method'), this.label(inv.payment_method)],
      [this.t.translate('ops.settings.receipt_reference'), inv.transaction_id ?? '—'],
    ];
    let y = 52;
    for (const [k, v] of rows) {
      doc.setFont('helvetica', 'bold');
      doc.text(k, 14, y);
      doc.setFont('helvetica', 'normal');
      doc.text(clean(v), 70, y);
      y += 10;
    }

    y += 6;
    doc.setDrawColor(200);
    doc.line(14, y, 196, y);
    y += 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(this.t.translate('ops.settings.receipt_amount'), 14, y);
    doc.text(clean(this.money(inv.amount, inv.currency)), 196, y, { align: 'right' });
    if (inv.charged_amount !== null && inv.charged_currency) {
      y += 9;
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text(clean(this.t.translate('ops.settings.receipt_charged', { amount: this.money(inv.charged_amount, inv.charged_currency) })), 196, y, { align: 'right' });
    }

    doc.setFontSize(9);
    doc.setTextColor(90);
    doc.text(this.t.translate('ops.settings.receipt_footer'), 14, 280);
    doc.save(`${inv.number}.pdf`);
  }
}
