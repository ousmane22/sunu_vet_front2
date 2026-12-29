import { Component, Input, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BaseChartDirective } from 'ng2-charts';
import { MedicalReport, ConsultationMedicationDetail } from '../../models/report.model';
import { BusinessStrategyService } from '../../../../core/services/business-strategy.service';
import { FormatPricePipe, FormatDatePipe } from '../../../../core/pipes';
import { REPORT_TOOLTIP } from '../shared/report-chart.util';
import { ReportKpiCardComponent } from '../shared/report-kpi-card.component';
import { ReportPanelComponent } from '../shared/report-panel.component';
import { ReportEmptyStateComponent } from '../shared/report-empty-state.component';

@Component({
    selector: 'app-medical-report',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        TranslocoPipe,
        BaseChartDirective,
        FormatPricePipe,
        FormatDatePipe,
        ReportKpiCardComponent,
        ReportPanelComponent,
        ReportEmptyStateComponent,
    ],
    templateUrl: './medical-report.component.html',
})
export class MedicalReportComponent {
    @Input({ required: true }) data!: MedicalReport;
    strategyService = inject(BusinessStrategyService);
    private t = inject(TranslocoService);

    medicationSearch = signal('');

    get medSummary() {
        return this.data?.medications_summary ?? {
            total_usages: 0,
            unique_medications: 0,
            total_quantity: 0,
            total_value: 0,
            consultations_with_medications: 0,
        };
    }

    get medByProduct() {
        return this.data?.medications_by_product ?? [];
    }

    get filteredMedDetails(): ConsultationMedicationDetail[] {
        const list = this.data?.medications_details ?? [];
        const q = this.medicationSearch().trim().toLowerCase();
        if (!q) return list;
        return list.filter(row =>
            [
                row.medication_name,
                row.dci,
                row.animal_name,
                row.animal_species,
                row.client_name,
                row.veterinarian_name,
                row.dosage,
                row.route,
                row.frequency,
                row.duration,
                row.notes,
                `#${row.consultation_id}`,
            ]
                .filter(Boolean)
                .some(val => String(val).toLowerCase().includes(q))
        );
    }

    get topMedicationsChartData() {
        const rows = this.medByProduct.slice(0, 10);
        if (!rows.length) {
            return { labels: [] as string[], datasets: [] };
        }
        return {
            labels: rows.map(r => r.medication_name),
            datasets: [{
                label: this.t.translate('ops.reports.medical.med_col_qty'),
                data: rows.map(r => r.total_quantity),
                backgroundColor: '#006d77',
                borderRadius: 6,
                maxBarThickness: 42,
            }],
        };
    }

    topMedicationsChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: REPORT_TOOLTIP },
        scales: {
            y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.12)' } },
            x: { grid: { display: false } },
        },
    };

    get speciesChartData() {
        const d = this.data;
        if (!d?.by_species?.length) {
            return { labels: [] as string[], datasets: [{ data: [] as number[], backgroundColor: [] as string[], borderWidth: 0 }] };
        }
        const labels = d.by_species.map(s => s.animal_species || this.t.translate('ops.reports.medical.unspecified'));
        const values = d.by_species.map(s => s.count);
        const colors = ['#006d77', '#83c5be', '#e29578', '#475569', '#94a3b8', '#cbd5e1'];
        return { labels, datasets: [{ data: values, backgroundColor: colors.slice(0, values.length), borderWidth: 0, hoverOffset: 6 }] };
    }

    speciesChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: { legend: { display: false }, tooltip: REPORT_TOOLTIP },
    };

    get monthlyChartData() {
        const d = this.data;
        if (!d?.monthly_volume?.length) return { labels: [] as string[], datasets: [] };
        const labels = d.monthly_volume.map(m => m.month);
        const values = d.monthly_volume.map(m => m.total);
        return {
            labels,
            datasets: [{
                label: this.t.translate(this.strategyService.isVet() ? 'ops.reports.medical.consultations' : 'ops.reports.medical.activity'),
                data: values,
                borderColor: '#006d77',
                backgroundColor: 'rgba(0, 109, 119, 0.12)',
                fill: true,
                tension: 0.35,
                pointRadius: 4,
                pointHoverRadius: 6,
                borderWidth: 2,
            }],
        };
    }

    monthlyChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false }, tooltip: REPORT_TOOLTIP },
        scales: {
            y: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.12)' } },
            x: { grid: { display: false } },
        },
    };
}
