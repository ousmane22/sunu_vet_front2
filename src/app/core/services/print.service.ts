import { Injectable, inject } from '@angular/core';
import { Sale, SaleItem, BusinessProfile, Quote, QuoteItem } from '../../features/business/models';
import type { InventorySession, AnimalDetail, Consultation, Hospitalization } from '../../features/business/models';
import { formatPrice, getActiveLocale } from '../utils/format.util';
import { BusinessProfileService } from '../../features/business/services/business-profile.service';
import { SunuDialogService } from '../../shared/services/sunu-dialog.service';
import { firstValueFrom } from 'rxjs';
import { TranslocoService } from '@jsverse/transloco';

import { PaymentMethodsService } from '../../features/business/services/payment-methods.service';

@Injectable({ providedIn: 'root' })
export class PrintService {
    private paymentMethodsService = inject(PaymentMethodsService);
    private t = inject(TranslocoService);

    private businessService = inject(BusinessProfileService);
    private dialog = inject(SunuDialogService);

    private async getBusinessInfo(): Promise<BusinessProfile | null> {
        try {
            const res = await firstValueFrom(this.businessService.getProfile());
            return res.data;
        } catch {
            return null;
        }
    }

    private getPaymentMethodLabel(method: string | undefined): string {
        const map: Record<string, string> = {
            'cash': this.t.translate('print.payment_cash'),
            'card': this.t.translate('print.payment_card'),
            'mobile_money': 'Mobile Money',
            'mobile-money': 'Mobile Money',
            'mobilemoney': 'Mobile Money',
        };
        if (!method) return '—';
        const key = String(method).toLowerCase().replace(/-/g, '_');
        return map[key] ?? map[method] ?? this.paymentMethodsService.label(method);
    }

    /** Ouvre une fenêtre d'impression avec le reçu de la vente. */
    async printSaleReceipt(sale: Sale): Promise<void> {
        const business = await this.getBusinessInfo();
        const paymentLabel = this.getPaymentMethodLabel(sale.payment_method);
        
        const dateStr = sale.created_at 
            ? new Date(sale.created_at).toLocaleDateString(getActiveLocale(), { 
                day: '2-digit', month: '2-digit', year: 'numeric', 
                hour: '2-digit', minute: '2-digit' 
              }) 
            : new Date().toLocaleDateString(getActiveLocale(), { 
                day: '2-digit', month: '2-digit', year: 'numeric', 
                hour: '2-digit', minute: '2-digit' 
              });

        const rows = sale.items.map((item: SaleItem) =>
            `<tr>
                <td>${String(item.product?.name || this.t.translate('print.article')).replace(/</g, '&lt;')}</td>
                <td style="text-align:center">${item.quantity}</td>
                <td style="text-align:right">${formatPrice(item.unit_price).replace(/\u202f/g, ' ')}</td>
                <td style="text-align:right">${formatPrice(item.subtotal).replace(/\u202f/g, ' ')}</td>
            </tr>`
        ).join('');

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${this.t.translate('print.receipt_title')} #${sale.id}</title>
    <style>
        body { font-family: 'Courier New', Courier, monospace; max-width: 300px; margin: 0 auto; padding: 10px; font-size: 12px; line-height: 1.2; color: #000; }
        .header { text-align: center; margin-bottom: 15px; border-bottom: 1px dashed #000; padding-bottom: 10px; }
        .header h1 { font-size: 16px; margin: 0; text-transform: uppercase; }
        .meta { font-size: 10px; margin-top: 5px; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { padding: 4px 0; border-bottom: 1px dashed #eee; }
        th { text-align: left; font-size: 10px; text-transform: uppercase; }
        .totals { margin-top: 10px; border-top: 1px solid #000; padding-top: 5px; }
        .total-row { display: flex; justify-content: space-between; font-weight: bold; margin-bottom: 2px; }
        .total-row.grand-total { font-size: 14px; border-top: 1px dashed #000; margin-top: 5px; padding-top: 5px; }
        .footer { font-size: 10px; text-align: center; margin-top: 20px; border-top: 1px dashed #000; padding-top: 10px; }
        @media print {
            body { width: 80mm; margin: 0; padding: 5mm; }
            .no-print { display: none; }
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>${business?.name || 'SUNU VET'}</h1>
        <div class="meta">${business?.description || this.t.translate('print.veterinary_clinic')}</div>
        <div class="meta">${business?.address || ''} ${business?.city || ''}</div>
        <div class="meta">${this.t.translate('print.tel')}: ${business?.phone || ''}</div>
    </div>

    <div class="meta" style="text-align: center; font-weight: bold;">
        ${this.t.translate('print.receipt_sale')} #${String(sale.id).padStart(5, '0')}
    </div>
    <div class="meta" style="text-align: center;">
        ${this.t.translate('print.date')}: ${dateStr}
    </div>

    <div style="margin-top: 10px;">
        <strong>${this.t.translate('print.client')}:</strong> ${String(sale.client?.name || this.t.translate('print.walk_in_client')).replace(/</g, '&lt;')}
    </div>

    <table>
        <thead>
            <tr>
                <th>${this.t.translate('print.designation')}</th>
                <th style="text-align:center">${this.t.translate('print.qty_short')}</th>
                <th style="text-align:right">${this.t.translate('print.unit_price_short')}</th>
                <th style="text-align:right">${this.t.translate('print.total')}</th>
            </tr>
        </thead>
        <tbody>
            ${rows}
        </tbody>
    </table>

    <div class="totals">
        <div class="total-row">
            <span>${this.t.translate('print.subtotal_colon')}</span>
            <span>${formatPrice(sale.total_amount).replace(/\u202f/g, ' ')}</span>
        </div>
        ${sale.discount_amount > 0 ? `
        <div class="total-row">
            <span>${this.t.translate('print.discount_colon')}</span>
            <span>- ${formatPrice(sale.discount_amount).replace(/\u202f/g, ' ')}</span>
        </div>
        ` : ''}
        <div class="total-row grand-total">
            <span>${this.t.translate('print.total_net')}:</span>
            <span>${formatPrice(sale.net_amount).replace(/\u202f/g, ' ')}</span>
        </div>
        <div class="total-row" style="margin-top: 5px; font-weight: normal; font-size: 11px;">
            <span>${this.t.translate('print.paid')} (${paymentLabel}):</span>
            <span>${formatPrice(sale.amount_paid).replace(/\u202f/g, ' ')}</span>
        </div>
        ${sale.amount_due > 0 ? `
        <div class="total-row" style="font-weight: normal; font-size: 11px; color: red;">
            <span>${this.t.translate('print.balance_due')}</span>
            <span>${formatPrice(sale.amount_due).replace(/\u202f/g, ' ')}</span>
        </div>
        ` : ''}
        ${sale.change_given > 0 ? `
        <div class="total-row" style="font-weight: normal; font-size: 11px;">
            <span>${this.t.translate('print.change_given')}</span>
            <span>${formatPrice(sale.change_given).replace(/\u202f/g, ' ')}</span>
        </div>
        ` : ''}
    </div>

    <div style="margin-top: 10px; font-size: 10px;">
        ${this.t.translate('print.seller')}: ${(sale.user?.name || '—').replace(/</g, '&lt;')}
    </div>

    <div class="footer">
        ${this.t.translate('print.thanks_visit')}<br>
        ${this.t.translate('print.see_you_soon')}
    </div>
</body>
</html>`;

        const w = window.open('', '_blank', 'width=450,height=600');
        if (w) {
            w.document.write(html);
            w.document.close();
            w.focus();
            w.onload = () => {
                setTimeout(() => {
                    w.print();
                    w.close();
                }, 300);
            };
        } else {
            await this.dialog.alert(this.t.translate('print.allow_popups_receipt'), {
                type: 'warning',
                title: this.t.translate('print.print_blocked'),
            });
        }
    }

    /** Ouvre une fenêtre d'impression avec la facture (A4) de la vente. */
    async printSaleInvoice(sale: Sale): Promise<void> {
        const business = await this.getBusinessInfo();
        const paymentLabel = this.getPaymentMethodLabel(sale.payment_method);
        
        const dateStr = sale.created_at 
            ? new Date(sale.created_at).toLocaleDateString(getActiveLocale(), { 
                day: '2-digit', month: '2-digit', year: 'numeric', 
                hour: '2-digit', minute: '2-digit' 
              }) 
            : new Date().toLocaleDateString(getActiveLocale(), { 
                day: '2-digit', month: '2-digit', year: 'numeric', 
                hour: '2-digit', minute: '2-digit' 
              });

        const rows = sale.items.map((item: SaleItem) =>
            `<tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${String(item.product?.name || this.t.translate('print.article')).replace(/</g, '&lt;')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:center">${item.quantity}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${formatPrice(item.unit_price).replace(/\u202f/g, ' ')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${formatPrice(item.subtotal).replace(/\u202f/g, ' ')}</td>
            </tr>`
        ).join('');

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${this.t.translate('print.invoice_title')} #${sale.id}</title>
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; color: #1a202c; margin: 0; padding: 40px; line-height: 1.5; }
        .invoice-container { max-width: 800px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; margin-bottom: 50px; }
        .business-info h1 { margin: 0; font-size: 28px; font-weight: 900; color: #2d3748; }
        .business-info p { margin: 4px 0; color: #718096; font-size: 14px; }
        .invoice-title { text-align: right; }
        .invoice-title h2 { margin: 0; font-size: 32px; font-weight: 900; color: #cbd5e0; }
        .invoice-title p { margin: 4px 0; font-weight: bold; }
        
        .details { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
        .details h3 { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #a0aec0; margin-bottom: 10px; }
        .details p { margin: 2px 0; font-weight: 600; }

        table { width: 100%; border-collapse: collapse; margin: 30px 0; }
        th { background: #f7fafc; padding: 12px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #a0aec0; border-bottom: 2px solid #edf2f7; }
        
        .totals-container { display: flex; justify-content: flex-end; }
        .totals { width: 300px; }
        .total-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #edf2f7; }
        .total-row.grand-total { border-bottom: none; font-size: 20px; font-weight: 900; color: #2d3748; padding-top: 20px; }
        
        .footer { margin-top: 80px; padding-top: 20px; border-top: 2px solid #edf2f7; text-align: center; color: #a0aec0; font-size: 12px; }
        @media print { body { padding: 0; } .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="invoice-container">
        <div class="header">
            <div class="business-info">
                <h1>${business?.name || 'SUNU VET'}</h1>
                <p>${business?.address || ''}</p>
                <p>${business?.city || ''}</p>
                <p>${this.t.translate('print.tel')}: ${business?.phone || ''}</p>
                <p>Email: ${business?.email || ''}</p>
            </div>
            <div class="invoice-title">
                <h2>${this.t.translate('print.invoice')}</h2>
                <p>#${String(sale.id).padStart(5, '0')}</p>
                <p style="font-weight: normal; color: #a0aec0;">${this.t.translate('print.date')}: ${dateStr}</p>
            </div>
        </div>

        <div class="details">
            <div>
                <h3>${this.t.translate('print.billed_to')}</h3>
                <p>${String(sale.client?.name || this.t.translate('print.walk_in_client')).replace(/</g, '&lt;')}</p>
                ${sale.client?.phone ? `<p>${sale.client.phone}</p>` : ''}
            </div>
            <div>
                <h3>${this.t.translate('print.information')}</h3>
                <p>${this.t.translate('print.payment_method')}: ${paymentLabel}</p>
                <p>${this.t.translate('print.seller')}: ${sale.user?.name || '—'}</p>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>${this.t.translate('print.designation')}</th>
                    <th style="text-align:center">${this.t.translate('print.qty_short')}</th>
                    <th style="text-align:right">${this.t.translate('print.unit_price')}</th>
                    <th style="text-align:right">${this.t.translate('print.amount')}</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>

        <div class="totals-container">
            <div class="totals">
                <div class="total-row">
                    <span>${this.t.translate('print.subtotal')}</span>
                    <span>${formatPrice(sale.total_amount).replace(/\u202f/g, ' ')}</span>
                </div>
                ${sale.discount_amount > 0 ? `
                <div class="total-row" style="color: #38a169;">
                    <span>Remise</span>
                    <span>- ${formatPrice(sale.discount_amount).replace(/\u202f/g, ' ')}</span>
                </div>
                ` : ''}
                <div class="total-row grand-total">
                    <span>${this.t.translate('print.total_incl_tax')}</span>
                    <span>${formatPrice(sale.net_amount).replace(/\u202f/g, ' ')}</span>
                </div>
                <div class="total-row" style="color: #718096; border: none; padding-top: 5px;">
                    <span>${this.t.translate('print.amount_paid')}</span>
                    <span>${formatPrice(sale.amount_paid).replace(/\u202f/g, ' ')}</span>
                </div>
            </div>
        </div>

        <div class="footer">
            <p>${this.t.translate('print.thanks_trust')}</p>
            <p>${business?.website || ''}</p>
        </div>
    </div>
</body>
</html>`;

        const w = window.open('', '_blank');
        if (w) {
            w.document.write(html);
            w.document.close();
            w.focus();
            w.onload = () => {
                setTimeout(() => {
                    w.print();
                    w.close();
                }, 500);
            };
        } else {
            await this.dialog.alert(this.t.translate('print.allow_popups_invoice'), {
                type: 'warning',
                title: this.t.translate('print.print_blocked'),
            });
        }
    }
    /** Ouvre une fenêtre d'impression pour un devis ou une proforma. */
    async printQuote(quote: Quote): Promise<void> {
        const business = await this.getBusinessInfo();
        
        const dateStr = quote.created_at 
            ? new Date(quote.created_at).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' }) 
            : new Date().toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });

        const validUntilStr = quote.valid_until
            ? new Date(quote.valid_until).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' })
            : '—';

        const rows = quote.items.map((item: QuoteItem) =>
            `<tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${String(item.product?.name || this.t.translate('print.article')).replace(/</g, '&lt;')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:center">${item.quantity}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${formatPrice(item.unit_price).replace(/\u202f/g, ' ')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${formatPrice(item.subtotal).replace(/\u202f/g, ' ')}</td>
            </tr>`
        ).join('');

        const label = quote.type === 'proforma' ? this.t.translate('print.proforma') : this.t.translate('print.quote');

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${label} #${quote.id}</title>
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; color: #1a202c; margin: 0; padding: 40px; line-height: 1.5; }
        .invoice-container { max-width: 800px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; margin-bottom: 50px; }
        .business-info h1 { margin: 0; font-size: 28px; font-weight: 900; color: #2d3748; }
        .business-info p { margin: 4px 0; color: #718096; font-size: 14px; }
        .invoice-title { text-align: right; }
        .invoice-title h2 { margin: 0; font-size: 32px; font-weight: 900; color: #cbd5e0; }
        .invoice-title p { margin: 4px 0; font-weight: bold; }
        
        .details { display: grid; grid-template-columns: 1fr 1fr; gap: 40px; margin-bottom: 40px; }
        .details h3 { font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #a0aec0; margin-bottom: 10px; }
        .details p { margin: 2px 0; font-weight: 600; }

        table { width: 100%; border-collapse: collapse; margin: 30px 0; }
        th { background: #f7fafc; padding: 12px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 1px; color: #a0aec0; border-bottom: 2px solid #edf2f7; }
        
        .totals-container { display: flex; justify-content: flex-end; }
        .totals { width: 300px; }
        .total-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #edf2f7; }
        .total-row.grand-total { border-bottom: none; font-size: 20px; font-weight: 900; color: #2d3748; padding-top: 20px; }
        
        .footer { margin-top: 80px; padding-top: 20px; border-top: 2px solid #edf2f7; text-align: center; color: #a0aec0; font-size: 12px; }
        .notes { margin-top: 40px; padding: 20px; background: #f7fafc; border-radius: 8px; font-size: 13px; }
    </style>
</head>
<body>
    <div class="invoice-container">
        <div class="header">
            <div class="business-info">
                <h1>${business?.name || 'SUNU VET'}</h1>
                <p>${business?.address || ''}</p>
                <p>${this.t.translate('print.tel')}: ${business?.phone || ''}</p>
                <p>Email: ${business?.email || ''}</p>
            </div>
            <div class="invoice-title">
                <h2>${label}</h2>
                <p>#${String(quote.id).padStart(5, '0')}</p>
                <p style="font-weight: normal; color: #a0aec0;">${this.t.translate('print.date')}: ${dateStr}</p>
                <p style="font-weight: normal; color: #a0aec0;">${this.t.translate('print.valid_until')}: ${validUntilStr}</p>
            </div>
        </div>

        <div class="details">
            <div>
                <h3>${this.t.translate('print.recipient')}</h3>
                <p>${String(quote.client?.name || this.t.translate('print.walk_in_client')).replace(/</g, '&lt;')}</p>
                ${quote.client?.phone ? `<p>${quote.client.phone}</p>` : ''}
            </div>
            <div>
                <h3>${this.t.translate('print.information')}</h3>
                <p>${this.t.translate('print.status')}: ${quote.status}</p>
                <p>${this.t.translate('print.prepared_by')}: ${quote.user?.name || '—'}</p>
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>${this.t.translate('print.designation')}</th>
                    <th style="text-align:center">${this.t.translate('print.qty_short')}</th>
                    <th style="text-align:right">${this.t.translate('print.unit_price')}</th>
                    <th style="text-align:right">${this.t.translate('print.amount')}</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>

        <div class="totals-container">
            <div class="totals">
                <div class="total-row">
                    <span>${this.t.translate('print.subtotal_excl_tax')}</span>
                    <span>${formatPrice(quote.total_amount).replace(/\u202f/g, ' ')}</span>
                </div>
                ${quote.discount_amount > 0 ? `
                <div class="total-row" style="color: #38a169;">
                    <span>Remise</span>
                    <span>- ${formatPrice(quote.discount_amount).replace(/\u202f/g, ' ')}</span>
                </div>
                ` : ''}
                <div class="total-row grand-total">
                    <span>${this.t.translate('print.total_incl_tax')}</span>
                    <span>${formatPrice(quote.net_amount).replace(/\u202f/g, ' ')}</span>
                </div>
            </div>
        </div>

        ${quote.notes ? `
        <div class="notes">
            <strong>${this.t.translate('print.notes_colon')}</strong><br>
            ${quote.notes.replace(/\n/g, '<br>')}
        </div>
        ` : ''}

        <div class="footer">
            <p>${this.t.translate('print.document_generated')}</p>
        </div>
    </div>
</body>
</html>`;

        const w = window.open('', '_blank');
        if (w) {
            w.document.write(html);
            w.document.close();
            w.focus();
            w.onload = () => {
                setTimeout(() => {
                    w.print();
                    w.close();
                }, 500);
            };
        }
    }

    async printInventoryReport(session: InventorySession): Promise<void> {
        const business = await this.getBusinessInfo();
        const startedStr = session.started_at
            ? new Date(session.started_at).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : '—';
        const completedStr = session.completed_at
            ? new Date(session.completed_at).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
            : '—';
        const statusLabel = session.status === 'in_progress' ? this.t.translate('print.status_in_progress') : session.status === 'completed' ? this.t.translate('print.status_completed') : this.t.translate('print.status_cancelled');

        const rows = (session.lines ?? []).map((l) => {
            const diff = l.quantity_difference != null ? (l.quantity_difference > 0 ? `+${l.quantity_difference}` : String(l.quantity_difference)) : '—';
            return `<tr>
                <td style="padding:10px;border-bottom:1px solid #eee">${String(l.product?.name ?? this.t.translate('print.product_number', { id: l.product_id })).replace(/</g, '&lt;')}</td>
                <td style="padding:10px;border-bottom:1px solid #eee;text-align:center">${l.quantity_system}</td>
                <td style="padding:10px;border-bottom:1px solid #eee;text-align:center">${l.quantity_counted ?? '—'}</td>
                <td style="padding:10px;border-bottom:1px solid #eee;text-align:right">${diff}</td>
            </tr>`;
        }).join('');

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>${this.t.translate('print.inventory_report_short')} #${session.id}</title>
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; color: #1a202c; margin: 0; padding: 40px; line-height: 1.5; }
        .container { max-width: 800px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; margin-bottom: 30px; }
        .business-info h1 { margin: 0; font-size: 22px; font-weight: 800; color: #2d3748; }
        .business-info p { margin: 4px 0; color: #718096; font-size: 13px; }
        .report-title h2 { margin: 0; font-size: 18px; font-weight: 800; color: #4a5568; }
        .report-title p { margin: 4px 0; font-size: 12px; color: #718096; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th { background: #f7fafc; padding: 10px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #718096; border-bottom: 2px solid #e2e8f0; }
        .footer { margin-top: 40px; padding-top: 16px; border-top: 1px solid #e2e8f0; text-align: center; color: #a0aec0; font-size: 11px; }
        @media print { body { padding: 0; } .no-print { display: none; } }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="business-info">
                <h1>${business?.name ?? 'SUNU VET'}</h1>
                <p>${business?.address ?? ''} ${business?.city ?? ''}</p>
                <p>${this.t.translate('print.tel')}: ${business?.phone ?? ''}</p>
            </div>
            <div class="report-title">
                <h2>${this.t.translate('print.inventory_report_title')}</h2>
                <p>Session #${String(session.id).padStart(5, '0')}</p>
                <p>${this.t.translate('print.started_on')} ${startedStr}</p>
                <p>${this.t.translate('print.by')} ${(session.user?.name ?? '—').replace(/</g, '&lt;')}</p>
                <p>${this.t.translate('print.status')}: ${statusLabel} • ${this.t.translate('print.closed')}: ${completedStr}</p>
            </div>
        </div>
        <table>
            <thead>
                <tr>
                    <th>${this.t.translate('print.product')}</th>
                    <th style="text-align:center">${this.t.translate('print.qty_system')}</th>
                    <th style="text-align:center">${this.t.translate('print.qty_counted')}</th>
                    <th style="text-align:right">${this.t.translate('print.difference')}</th>
                </tr>
            </thead>
            <tbody>${rows || `<tr><td colspan="4" style="padding:20px;text-align:center">${this.t.translate('print.no_lines')}</td></tr>`}</tbody>
        </table>
        <div class="footer">${this.t.translate('print.document_generated')} • ${new Date().toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
    </div>
</body>
</html>`;

        const w = window.open('', '_blank');
        if (w) {
            w.document.write(html);
            w.document.close();
            w.focus();
            w.onload = () => {
                setTimeout(() => {
                    w.print();
                    w.close();
                }, 500);
            };
        } else {
            await this.dialog.alert(this.t.translate('print.allow_popups_report'), {
                type: 'warning',
                title: this.t.translate('print.print_blocked'),
            });
        }
    }

    /** Ouvre une fenêtre d'impression avec le récapitulatif de facturation d'un animal (consultations + hospitalisations). */
    async printAnimalBilling(
        animal: AnimalDetail,
        entries: { kind: 'consultation' | 'hospitalisation'; date: string; entry: Consultation | Hospitalization }[]
    ): Promise<void> {
        const business = await this.getBusinessInfo();

        const isConsultation = (e: Consultation | Hospitalization): e is Consultation => !('admitted_at' in e);
        const entryLabel = (e: Consultation | Hospitalization): string =>
            isConsultation(e) ? (e.reason_visit || 'Consultation') : `${this.t.translate('print.hospitalization')}${e.location ? ' — ' + e.location : ''}`;

        const totalNet = entries.reduce((sum, { entry }) => sum + (entry.net_amount || 0), 0);
        const totalPaid = entries.reduce((sum, { entry }) => sum + (entry.amount_paid || 0), 0);
        const totalDue = entries.reduce((sum, { entry }) => sum + (entry.amount_due || 0), 0);

        const rows = entries.map(({ date, entry }) => {
            const dateStr = new Date(date).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
            return `<tr>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${dateStr}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${entryLabel(entry).replace(/</g, '&lt;')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee;">${entry.status}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${formatPrice(entry.net_amount || 0).replace(/ /g, ' ')}</td>
                <td style="padding: 12px; border-bottom: 1px solid #eee; text-align:right">${entry.amount_due > 0 ? formatPrice(entry.amount_due).replace(/ /g, ' ') : '—'}</td>
            </tr>`;
        }).join('');

        const animalName = animal.name || `${animal.animal_species?.name || animal.species_name || 'Animal'} #${animal.id}`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <title>Facturation ${animalName}</title>
    <style>
        body { font-family: 'Inter', system-ui, sans-serif; color: #1a202c; margin: 0; padding: 40px; line-height: 1.5; }
        .container { max-width: 800px; margin: 0 auto; }
        .header { display: flex; justify-content: space-between; margin-bottom: 40px; }
        .business-info h1 { margin: 0; font-size: 24px; font-weight: 900; color: #2d3748; }
        .business-info p { margin: 4px 0; color: #718096; font-size: 13px; }
        .report-title { text-align: right; }
        .report-title h2 { margin: 0; font-size: 20px; font-weight: 900; color: #4a5568; }
        .report-title p { margin: 4px 0; font-size: 13px; color: #718096; }
        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
        th { background: #f7fafc; padding: 10px; text-align: left; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; color: #718096; border-bottom: 2px solid #e2e8f0; }
        .totals-container { display: flex; justify-content: flex-end; }
        .totals { width: 280px; }
        .total-row { display: flex; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #edf2f7; }
        .total-row.grand-total { border-bottom: none; font-size: 18px; font-weight: 900; color: #2d3748; padding-top: 14px; }
        .footer { margin-top: 60px; padding-top: 16px; border-top: 1px solid #e2e8f0; text-align: center; color: #a0aec0; font-size: 11px; }
        @media print { body { padding: 0; } }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="business-info">
                <h1>${business?.name ?? 'SUNU VET'}</h1>
                <p>${business?.address ?? ''} ${business?.city ?? ''}</p>
                <p>${this.t.translate('print.tel')}: ${business?.phone ?? ''}</p>
            </div>
            <div class="report-title">
                <h2>${this.t.translate('print.billing_summary')}</h2>
                <p>${this.t.translate('print.patient')}: ${animalName.replace(/</g, '&lt;')}</p>
                ${animal.client ? `<p>${this.t.translate('print.owner_label')} ${animal.client.name.replace(/</g, '&lt;')}</p>` : ''}
            </div>
        </div>

        <table>
            <thead>
                <tr>
                    <th>${this.t.translate('print.date')}</th>
                    <th>${this.t.translate('print.act')}</th>
                    <th>${this.t.translate('print.status')}</th>
                    <th style="text-align:right">${this.t.translate('print.net_amount')}</th>
                    <th style="text-align:right">${this.t.translate('print.balance_due_short')}</th>
                </tr>
            </thead>
            <tbody>${rows || `<tr><td colspan="5" style="padding:20px;text-align:center">${this.t.translate('print.no_billed_items')}</td></tr>`}</tbody>
        </table>

        <div class="totals-container">
            <div class="totals">
                <div class="total-row">
                    <span>${this.t.translate('print.collected')}</span>
                    <span>${formatPrice(totalPaid).replace(/ /g, ' ')}</span>
                </div>
                ${totalDue > 0 ? `
                <div class="total-row" style="color: #c05621;">
                    <span>${this.t.translate('print.balance_due_short')}</span>
                    <span>${formatPrice(totalDue).replace(/ /g, ' ')}</span>
                </div>
                ` : ''}
                <div class="total-row grand-total">
                    <span>${this.t.translate('print.total_billed')}</span>
                    <span>${formatPrice(totalNet).replace(/ /g, ' ')}</span>
                </div>
            </div>
        </div>

        <div class="footer">${this.t.translate('print.document_generated')} • ${new Date().toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
    </div>
</body>
</html>`;

        const w = window.open('', '_blank');
        if (w) {
            w.document.write(html);
            w.document.close();
            w.focus();
            w.onload = () => {
                setTimeout(() => {
                    w.print();
                    w.close();
                }, 500);
            };
        } else {
            await this.dialog.alert(this.t.translate('print.allow_popups_billing'), {
                type: 'warning',
                title: this.t.translate('print.print_blocked'),
            });
        }
    }
}
