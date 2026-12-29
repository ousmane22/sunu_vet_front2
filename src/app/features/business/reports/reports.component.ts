import { Chart } from 'chart.js';
import { persistSignal } from '../../../core/utils/view-state.util';
import 'chart.js/auto';
import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';

import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { getActiveLocale } from '../../../core/i18n/language.service';
import { ReportService } from '../services/report.service';
import { TreasuryReport, StockReport, MedicalReport, DebtsReport } from '../models/report.model';
import { FormatPricePipe } from '../../../core/pipes';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

import { TreasuryReportComponent } from './components/treasury-report.component';
import { StockReportComponent } from './components/stock-report.component';
import { MedicalReportComponent } from './components/medical-report.component';
import { DebtsReportComponent } from './components/debts-report.component';
import { BusinessStrategyService } from '../../../core/services/business-strategy.service';
import { BusinessProfileService } from '../services/business-profile.service';
import { formatPrice } from '../../../core/utils/format.util';
import { PerformanceReportComponent } from './components/performance-report.component';
import { PerformanceReport } from '../models/report.model';

Chart.defaults.color = '#000000';
Chart.defaults.font.weight = 600;

type ReportPreset = 'today' | 'week' | 'days30' | 'month' | 'custom';
type ReportTab = 'performance' | 'treasury' | 'stock' | 'medical' | 'debts';

import { PaymentMethodsService } from '../services/payment-methods.service';

@Component({
    selector: 'app-reports',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        TranslocoPipe,
        TreasuryReportComponent,
        StockReportComponent,
        MedicalReportComponent,
        DebtsReportComponent,
        PerformanceReportComponent
    ],
    providers: [provideCharts(withDefaultRegisterables())],
    templateUrl: './reports.component.html',
})
export class ReportsComponent implements OnInit {
    private reportService = inject(ReportService);
    private paymentMethodsService = inject(PaymentMethodsService);
    private profileService = inject(BusinessProfileService);
    private t = inject(TranslocoService);
    strategyService = inject(BusinessStrategyService);

    businessName = signal<string>('');

    readonly tabs: { id: ReportTab; labelKey: string; icon: string }[] = [
        { id: 'performance', labelKey: 'ops.reports.tabs.performance', icon: 'fas fa-chart-line' },
        { id: 'treasury', labelKey: 'ops.reports.tabs.treasury', icon: 'fas fa-cash-register' },
        { id: 'stock', labelKey: 'ops.reports.tabs.stock', icon: 'fas fa-pills' },
        { id: 'medical', labelKey: 'ops.reports.tabs.care', icon: 'fas fa-stethoscope' },
        { id: 'debts', labelKey: 'ops.reports.tabs.debts', icon: 'fas fa-user-clock' },
    ];

    activeTab = persistSignal('reports.tab', signal<ReportTab>('performance'));
    isLoading = signal(false);

    // Filtres (par défaut : semaine courante)
    startDate = persistSignal('reports.start', signal(this.getDefaultStartDate()));
    endDate = persistSignal('reports.end', signal(this.getDefaultEndDate()));

    treasuryData = signal<TreasuryReport | null>(null);
    stockData = signal<StockReport | null>(null);
    medicalData = signal<MedicalReport | null>(null);
    debtsData = signal<DebtsReport | null>(null);
    performanceData = signal<PerformanceReport | null>(null);
    /** Même rapport sur la période précédente (de durée identique) — sert aux variations « vs période préc. ». */
    previousPerformance = signal<PerformanceReport | null>(null);
    previousTreasury = signal<TreasuryReport | null>(null);

    readonly presets: { id: ReportPreset; labelKey: string }[] = [
        { id: 'today', labelKey: 'ops.reports.presets.today' },
        { id: 'week', labelKey: 'ops.reports.presets.week' },
        { id: 'days30', labelKey: 'ops.reports.presets.days30' },
        { id: 'month', labelKey: 'ops.reports.presets.month' },
        { id: 'custom', labelKey: 'ops.reports.presets.custom' },
    ];
    preset = persistSignal('reports.preset', signal<ReportPreset>('week'));

    ngOnInit(): void {
        this.tabs[2].labelKey = this.strategyService.isVet() ? 'ops.reports.tabs.pharmacy' : 'ops.reports.tabs.stock';
        this.tabs[2].icon = this.strategyService.isVet() ? 'fas fa-pills' : 'fas fa-boxes';
        this.tabs[3].labelKey = this.strategyService.isVet() ? 'ops.reports.tabs.care' : 'ops.reports.tabs.activity';
        this.tabs[3].icon = this.strategyService.isVet() ? 'fas fa-stethoscope' : 'fas fa-chart-line';
        this.loadProfile();
        this.switchTab(this.activeTab());
    }

    loadProfile(): void {
        this.profileService.getProfile().subscribe(res => {
            if (res.data) {
                this.businessName.set(res.data.name);
            }
        });
    }

    /** Début de la semaine courante (lundi). */
    private getDefaultStartDate(): string {
        const d = new Date();
        const day = d.getDay(); // 0 = dimanche, 1 = lundi, ...
        const daysToMonday = day === 0 ? 6 : day - 1;
        d.setDate(d.getDate() - daysToMonday);
        return d.toISOString().split('T')[0];
    }

    /** Fin de la semaine courante (dimanche). */
    private getDefaultEndDate(): string {
        const d = new Date();
        const day = d.getDay();
        const daysToSunday = day === 0 ? 0 : 7 - day;
        d.setDate(d.getDate() + daysToSunday);
        return d.toISOString().split('T')[0];
    }

    onDateChange(): void {
        this.preset.set('custom');
        this.loadData();
    }

    applyPreset(id: ReportPreset): void {
        this.preset.set(id);
        if (id === 'custom') return;
        const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().split('T')[0];
        const today = new Date();
        let start = new Date(today);
        let end = new Date(today);
        if (id === 'week') {
            start = new Date(this.getDefaultStartDate());
            end = new Date(this.getDefaultEndDate());
        } else if (id === 'days30') {
            start.setDate(today.getDate() - 29);
        } else if (id === 'month') {
            start = new Date(today.getFullYear(), today.getMonth(), 1);
            end = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        }
        this.startDate.set(iso(start));
        this.endDate.set(iso(end));
        this.loadData();
    }

    /** Période de même durée qui précède immédiatement la période affichée. */
    private previousRange(): { start_date: string; end_date: string } {
        const start = new Date(this.startDate());
        const end = new Date(this.endDate());
        const days = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
        const prevEnd = new Date(start);
        prevEnd.setDate(prevEnd.getDate() - 1);
        const prevStart = new Date(prevEnd);
        prevStart.setDate(prevStart.getDate() - (days - 1));
        const iso = (d: Date) => d.toISOString().split('T')[0];
        return { start_date: iso(prevStart), end_date: iso(prevEnd) };
    }

    switchTab(tab: ReportTab): void {
        this.activeTab.set(tab);
        this.loadData();
    }

    loadData(): void {
        const tab = this.activeTab();
        this.isLoading.set(true);

        const params = {
            start_date: this.startDate(),
            end_date: this.endDate()
        };

        const obs: Record<ReportTab, () => void> = {
            performance: () => {
                this.previousPerformance.set(null);
                this.reportService.getPerformance(params).subscribe((d: any) => { this.performanceData.set(d); this.finishLoad(); });
                this.reportService.getPerformance(this.previousRange()).subscribe({ next: (d: any) => this.previousPerformance.set(d), error: () => undefined });
            },
            treasury: () => {
                this.previousTreasury.set(null);
                this.reportService.getTreasury(params).subscribe((d: any) => { this.treasuryData.set(d); this.finishLoad(); });
                this.reportService.getTreasury(this.previousRange()).subscribe({ next: (d: any) => this.previousTreasury.set(d), error: () => undefined });
            },
            stock: () => this.reportService.getStock(params).subscribe((d: any) => { this.stockData.set(d); this.finishLoad(); }),
            medical: () => this.reportService.getMedical(params).subscribe((d: any) => { this.medicalData.set(d); this.finishLoad(); }),
            debts: () => this.reportService.getDebts().subscribe((d: any) => { this.debtsData.set(d); this.finishLoad(); }),
        };

        obs[tab]();
    }

    private finishLoad(): void {
        this.isLoading.set(false);
    }

    // -- EXPORT PDF --
    exportPdf(): void {
        const doc = new jsPDF();
        const tab = this.activeTab();
        const dateRange = this.t.translate('ops.reports.pdf.period', { start: this.startDate(), end: this.endDate() });
        const bName = this.businessName() || this.t.translate('ops.reports.pdf.your_clinic');

        // Header
        doc.setFillColor(30, 41, 59); // Slate 800
        doc.rect(0, 0, 210, 40, 'F');

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(22);
        doc.setFont('helvetica', 'bold');
        doc.text(bName, 14, 20);

        doc.setFontSize(10);
        doc.setFont('helvetica', 'normal');
        doc.text(this.t.translate('ops.reports.pdf.report', { name: this.getTabLabel(tab) }), 14, 30);
        doc.text(dateRange, 196, 30, { align: 'right' });

        doc.setTextColor(0, 0, 0);

        if (tab === 'performance' && this.performanceData()) {
            const data = this.performanceData()!;

            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text(this.t.translate('ops.reports.pdf.perf_heading'), 14, 55);

            autoTable(doc, {
                startY: 60,
                head: [[this.t.translate('ops.reports.pdf.key_figures'), this.t.translate('ops.reports.pdf.quantity'), this.t.translate('ops.reports.pdf.net_amount')]],
                body: [
                    [this.t.translate('ops.reports.pdf.sales_meds'), `${data.summary.sales_count}`, formatPrice(data.summary.sales_net)],
                    [this.t.translate('ops.reports.pdf.consult_acts'), `${data.summary.consultations_count}`, formatPrice(data.summary.consultations_net)],
                    [this.t.translate('ops.reports.pdf.total_collected_net'), '', formatPrice(data.summary.total_net)],
                    [this.t.translate('ops.reports.pdf.new_credits_client'), '', formatPrice(data.new_debts)],
                ],
                theme: 'striped',
                headStyles: { fillColor: [79, 70, 229] }
            });

            doc.text(this.t.translate('ops.reports.pdf.payments_breakdown'), 14, (doc as any).lastAutoTable.finalY + 15);
            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [[this.t.translate('ops.reports.pdf.payment_mode'), this.t.translate('ops.reports.pdf.total_collected')]],
                body: data.payments.map(p => [this.getPaymentMethodLabel(p.payment_method), formatPrice(p.total)]),
                theme: 'grid'
            });

            doc.addPage();
            doc.text(this.t.translate('ops.reports.pdf.top10_items'), 14, 20);
            autoTable(doc, {
                startY: 25,
                head: [[this.t.translate('ops.reports.pdf.product'), this.t.translate('ops.reports.pdf.quantity'), this.t.translate('ops.reports.pdf.total')]],
                body: data.top_articles.map(a => [a.name, `${a.qty}`, formatPrice(a.total)]),
                theme: 'striped'
            });

        } else if (tab === 'treasury' && this.treasuryData()) {
            const data = this.treasuryData()!;

            // Summary Info
            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text(this.t.translate('ops.reports.pdf.financial_summary'), 14, 55);

            autoTable(doc, {
                startY: 60,
                head: [[this.t.translate('ops.reports.pdf.item'), this.t.translate('ops.reports.pdf.amount')]],
                body: [
                    [this.t.translate('ops.reports.pdf.total_revenue'), formatPrice(data.total_revenue)],
                    [this.t.translate('ops.reports.pdf.total_expenses'), formatPrice(data.total_expenses)],
                    [this.t.translate('ops.reports.pdf.net_margin'), formatPrice(data.net_margin)],
                ],
                theme: 'striped',
                headStyles: { fillColor: [79, 70, 229] }
            });

            // Details
            doc.text(this.t.translate('ops.reports.pdf.expenses_by_category'), 14, (doc as any).lastAutoTable.finalY + 15);
            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [[this.t.translate('ops.reports.pdf.category'), this.t.translate('ops.reports.pdf.total')]],
                body: data.expenses_by_category.map(c => [this.getCategoryLabel(c.category), formatPrice(c.total)]),
                theme: 'grid'
            });

        } else if (tab === 'stock' && this.stockData()) {
            const data = this.stockData()!;

            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text(this.t.translate('ops.reports.pdf.stock_state'), 14, 55);

            autoTable(doc, {
                startY: 60,
                head: [[this.t.translate('ops.reports.pdf.indicator'), this.t.translate('ops.reports.pdf.value')]],
                body: [
                    [this.t.translate('ops.reports.pdf.stock_valuation'), formatPrice(data.total_valuation)],
                    [this.t.translate('ops.reports.pdf.low_stock_items'), `${data.low_stock_count}`],
                    [this.t.translate('ops.reports.pdf.expiring_items'), `${data.expiring_soon_count}`],
                ],
                headStyles: { fillColor: [79, 70, 229] }
            });

            doc.text(this.t.translate('ops.reports.pdf.top10_sales_qty'), 14, (doc as any).lastAutoTable.finalY + 15);
            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [[this.t.translate('ops.reports.pdf.product'), this.t.translate('ops.reports.pdf.qty_sold')]],
                body: data.top_sellers.map(s => [s.name, `${s.total_sold}`]),
                theme: 'striped'
            });

        } else if (tab === 'medical' && this.medicalData()) {
            const data = this.medicalData()!;

            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text(this.t.translate('ops.reports.pdf.medical_activity'), 14, 55);

            // Consultations by species
            autoTable(doc, {
                startY: 60,
                head: [[this.t.translate('ops.reports.pdf.species'), this.t.translate('ops.reports.pdf.consultations_count')]],
                body: data.by_species.map(s => [s.animal_species, `${s.count}`]),
                headStyles: { fillColor: [79, 70, 229] }
            });

            doc.text(this.t.translate('ops.reports.pdf.monthly_trend'), 14, (doc as any).lastAutoTable.finalY + 15);
            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [[this.t.translate('ops.reports.pdf.month'), this.t.translate('ops.reports.pdf.total_count')]],
                body: data.monthly_volume.map(v => [v.month, `${v.total}`]),
                theme: 'grid'
            });

            if (data.medications_by_product?.length) {
                doc.addPage();
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.text(this.t.translate('ops.reports.medical.med_summary_title'), 14, 20);
                autoTable(doc, {
                    startY: 25,
                    head: [[
                        this.t.translate('ops.reports.medical.med_col_name'),
                        this.t.translate('ops.reports.medical.med_col_usages'),
                        this.t.translate('ops.reports.medical.med_col_consults'),
                        this.t.translate('ops.reports.medical.med_col_qty'),
                        this.t.translate('ops.reports.medical.med_col_value'),
                    ]],
                    body: data.medications_by_product.map(m => [
                        m.medication_name,
                        `${m.usages_count}`,
                        `${m.consultations_count}`,
                        `${m.total_quantity}${m.unit ? ' ' + m.unit : ''}`,
                        formatPrice(m.total_value),
                    ]),
                    headStyles: { fillColor: [0, 109, 119] }
                });
            }

            if (data.medications_details?.length) {
                doc.addPage();
                doc.setFontSize(14);
                doc.setFont('helvetica', 'bold');
                doc.text(this.t.translate('ops.reports.medical.med_detail_title'), 14, 20);
                autoTable(doc, {
                    startY: 25,
                    styles: { fontSize: 7 },
                    head: [[
                        this.t.translate('ops.reports.medical.det_date'),
                        '#',
                        this.t.translate('ops.reports.medical.det_patient'),
                        this.t.translate('ops.reports.medical.det_client'),
                        this.t.translate('ops.reports.medical.med_col_name'),
                        this.t.translate('ops.reports.medical.med_col_qty'),
                        this.t.translate('ops.reports.medical.det_protocol'),
                        this.t.translate('ops.reports.medical.med_col_value'),
                    ]],
                    body: data.medications_details.map(d => [
                        d.date?.slice(0, 10) || '—',
                        `${d.consultation_id}`,
                        `${d.animal_name || '—'}${d.animal_species ? ' (' + d.animal_species + ')' : ''}`,
                        d.client_name || '—',
                        d.medication_name,
                        `${d.quantity}${d.unit ? ' ' + d.unit : ''}`,
                        [d.dosage, d.route, d.frequency, d.duration].filter(Boolean).join(' · ') || '—',
                        formatPrice(d.total_price),
                    ]),
                    headStyles: { fillColor: [0, 109, 119] }
                });
            }

        } else if (tab === 'debts' && this.debtsData()) {
            const data = this.debtsData()!;

            doc.setFontSize(14);
            doc.setFont('helvetica', 'bold');
            doc.text(this.t.translate('ops.reports.pdf.debts_mgmt'), 14, 55);

            autoTable(doc, {
                startY: 60,
                head: [[this.t.translate('ops.reports.pdf.indicator'), this.t.translate('ops.reports.pdf.value')]],
                body: [
                    [this.t.translate('ops.reports.pdf.total_receivables'), formatPrice(data.total_outstanding)],
                    [this.t.translate('ops.reports.pdf.active_debtors'), `${data.debtors_count}`],
                ],
                headStyles: { fillColor: [79, 70, 229] }
            });

            doc.text(this.t.translate('ops.reports.pdf.top_debtors'), 14, (doc as any).lastAutoTable.finalY + 15);
            autoTable(doc, {
                startY: (doc as any).lastAutoTable.finalY + 20,
                head: [[this.t.translate('ops.reports.pdf.client'), this.t.translate('ops.reports.pdf.phone'), this.t.translate('ops.reports.pdf.balance_due')]],
                body: data.top_debtors.map(d => [d.name, d.phone || '—', formatPrice(d.balance_due)]),
                headStyles: { fillColor: [220, 38, 38] } // Red for debts
            });
        }

        // Footer
        const pageCount = (doc as any).internal.getNumberOfPages();
        for (let i = 1; i <= pageCount; i++) {
            doc.setPage(i);
            doc.setFontSize(8);
            doc.setTextColor(150);
            doc.text(this.t.translate('ops.reports.pdf.footer', { date: new Date().toLocaleString(getActiveLocale()), page: i, pages: pageCount }), 105, 285, { align: 'center' });
        }

        doc.save(`${this.t.translate('ops.reports.pdf.file_prefix')}_${tab}_${this.startDate()}_${this.endDate()}.pdf`);
    }

    private getPaymentMethodLabel(method: string): string {
        return this.paymentMethodsService.label(method);
    }

    private getCategoryLabel(cat: string): string {
        const known = ['achats', 'salaires', 'factures', 'entretien', 'remboursements', 'autres'];
        return known.includes(cat) ? this.t.translate('ops.reports.pdf.categories.' + cat) : cat;
    }

    private getTabLabel(tab: ReportTab): string {
        const vet = this.strategyService.isVet();
        switch (tab) {
            case 'performance': return this.t.translate('ops.reports.pdf.tab_title.performance');
            case 'treasury': return this.t.translate('ops.reports.pdf.tab_title.treasury');
            case 'stock': return this.t.translate(vet ? 'ops.reports.pdf.tab_title.pharmacy' : 'ops.reports.pdf.tab_title.stock');
            case 'medical': return this.t.translate('ops.reports.pdf.tab_title.medical');
            case 'debts': return this.t.translate('ops.reports.pdf.tab_title.debts');
            default: return tab;
        }
    }

    // -- EXPORT EXCEL --
    exportExcel(): void {
        const tab = this.activeTab();
        const wb = XLSX.utils.book_new();
        const rev = this.t.translate('ops.reports.excel.revenue');
        const colTotal = this.t.translate('ops.reports.pdf.total');
        const colProduct = this.t.translate('ops.reports.pdf.product');
        const colQty = this.t.translate('ops.reports.pdf.quantity');
        const colItem = this.t.translate('ops.reports.pdf.item');
        const colAmount = this.t.translate('ops.reports.pdf.amount');
        const colCategory = this.t.translate('ops.reports.pdf.category');
        const colInd = this.t.translate('ops.reports.pdf.indicator');
        const colVal = this.t.translate('ops.reports.pdf.value');
        const colSpecies = this.t.translate('ops.reports.pdf.species');
        const colMonth = this.t.translate('ops.reports.pdf.month');
        const colPhone = this.t.translate('ops.reports.pdf.phone');
        const colBalance = this.t.translate('ops.reports.pdf.balance_due');

        if (tab === 'performance' && this.performanceData()) {
            const data = this.performanceData()!;
            const summary = [
                { [rev]: this.t.translate('ops.reports.excel.sales_net'), Montant: data.summary.sales_net },
                { [rev]: this.t.translate('ops.reports.excel.consult_net'), Montant: data.summary.consultations_net },
                { [rev]: this.t.translate('ops.reports.excel.total_net'), Montant: data.summary.total_net },
                { [rev]: this.t.translate('ops.reports.excel.new_credits'), Montant: data.new_debts },
            ];
            const payments = data.payments.map(p => ({
                [this.t.translate('ops.reports.excel.payment_method')]: this.getPaymentMethodLabel(p.payment_method),
                [colTotal]: p.total
            }));
            const top = data.top_articles.map(a => ({
                [colProduct]: a.name,
                [colQty]: a.qty,
                [colTotal]: a.total
            }));

            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), this.t.translate('ops.reports.excel.sheet_summary'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(payments), this.t.translate('ops.reports.excel.sheet_payments'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(top), this.t.translate('ops.reports.excel.sheet_top_sales'));

        } else if (tab === 'treasury' && this.treasuryData()) {
            const data = this.treasuryData()!;
            const summary = [
                { [colItem]: this.t.translate('ops.reports.pdf.total_revenue'), [colAmount]: data.total_revenue },
                { [colItem]: this.t.translate('ops.reports.pdf.total_expenses'), [colAmount]: data.total_expenses },
                { [colItem]: this.t.translate('ops.reports.pdf.net_margin'), [colAmount]: data.net_margin }
            ];
            const categories = data.expenses_by_category.map(c => ({
                [colCategory]: this.getCategoryLabel(c.category),
                [colTotal]: c.total
            }));

            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), this.t.translate('ops.reports.excel.sheet_summary'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(categories), this.t.translate('ops.reports.excel.sheet_expense_detail'));

        } else if (tab === 'stock' && this.stockData()) {
            const data = this.stockData()!;
            const summary = [
                { [colInd]: this.t.translate('ops.reports.excel.stock_total_value'), [colVal]: data.total_valuation },
                { [colInd]: this.t.translate('ops.reports.excel.low_stock'), [colVal]: data.low_stock_count },
                { [colInd]: this.t.translate('ops.reports.excel.expiring'), [colVal]: data.expiring_soon_count }
            ];
            const topSellers = data.top_sellers.map(s => ({
                [colProduct]: s.name,
                [this.t.translate('ops.reports.excel.qty_sold')]: s.total_sold
            }));

            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), this.t.translate('ops.reports.excel.sheet_indicators'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(topSellers), this.t.translate('ops.reports.excel.sheet_top_sales'));

        } else if (tab === 'medical' && this.medicalData()) {
            const data = this.medicalData()!;
            const species = data.by_species.map(s => ({
                [colSpecies]: s.animal_species,
                [this.t.translate('ops.reports.excel.consult_volume')]: s.count
            }));
            const volume = data.monthly_volume.map(v => ({
                [colMonth]: v.month,
                [colTotal]: v.total
            }));

            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(species), this.t.translate('ops.reports.excel.sheet_by_species'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(volume), this.t.translate('ops.reports.excel.sheet_monthly'));

            if (data.medications_by_product?.length) {
                const medsSummary = data.medications_by_product.map(m => ({
                    [this.t.translate('ops.reports.medical.med_col_name')]: m.medication_name,
                    DCI: m.dci || '',
                    [this.t.translate('ops.reports.medical.med_col_usages')]: m.usages_count,
                    [this.t.translate('ops.reports.medical.med_col_consults')]: m.consultations_count,
                    [this.t.translate('ops.reports.medical.med_col_qty')]: m.total_quantity,
                    Unité: m.unit || '',
                    [this.t.translate('ops.reports.medical.med_col_value')]: m.total_value,
                }));
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(medsSummary), 'Synthèse médicaments');
            }

            if (data.medications_details?.length) {
                const medsDetails = data.medications_details.map(d => ({
                    [this.t.translate('ops.reports.medical.det_date')]: d.date?.slice(0, 10) || '',
                    Consultation: d.consultation_id,
                    Animal: d.animal_name || '',
                    Espèce: d.animal_species || '',
                    Client: d.client_name || '',
                    Vétérinaire: d.veterinarian_name || '',
                    Médicament: d.medication_name,
                    DCI: d.dci || '',
                    Quantité: d.quantity,
                    Unité: d.unit || '',
                    Dosage: d.dosage || '',
                    Voie: d.route || '',
                    Fréquence: d.frequency || '',
                    Durée: d.duration || '',
                    'Prix unitaire': d.unit_price,
                    Total: d.total_price,
                    Notes: d.notes || '',
                }));
                XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(medsDetails), 'Détail médicaments');
            }

        } else if (tab === 'debts' && this.debtsData()) {
            const data = this.debtsData()!;
            const summary = [
                { [colInd]: this.t.translate('ops.reports.excel.total_receivables'), [colVal]: data.total_outstanding },
                { [colInd]: this.t.translate('ops.reports.excel.debtors_count'), [colVal]: data.debtors_count }
            ];
            const debtors = data.top_debtors.map(d => ({
                [this.t.translate('ops.reports.excel.name')]: d.name,
                [colPhone]: d.phone,
                [colBalance]: d.balance_due
            }));

            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summary), this.t.translate('ops.reports.excel.sheet_summary'));
            XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(debtors), this.t.translate('ops.reports.excel.sheet_debtors'));
        }

        XLSX.writeFile(wb, `${this.t.translate('ops.reports.pdf.file_prefix')}_${tab}_${this.startDate()}_${this.endDate()}.xlsx`);
    }
}
