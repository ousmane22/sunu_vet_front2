import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BaseChartDirective } from 'ng2-charts';
import { TreasuryReport } from '../../models/report.model';
import { FormatPricePipe } from '../../../../core/pipes';
import { REPORT_TOOLTIP } from '../shared/report-chart.util';
import { ReportKpiCardComponent } from '../shared/report-kpi-card.component';
import { ReportPanelComponent } from '../shared/report-panel.component';
import { ReportEmptyStateComponent } from '../shared/report-empty-state.component';

@Component({
    selector: 'app-treasury-report',
    standalone: true,
    imports: [CommonModule, TranslocoPipe, FormatPricePipe, BaseChartDirective, ReportKpiCardComponent, ReportPanelComponent, ReportEmptyStateComponent],
    templateUrl: './treasury-report.component.html',
})
export class TreasuryReportComponent {
    @Input({ required: true }) data!: TreasuryReport;
    @Input() previous: TreasuryReport | null = null;
    private t = inject(TranslocoService);

    get expensesChartData() {
        const d = this.data;
        if (!d?.expenses_by_category?.length) {
            return { labels: [] as string[], datasets: [{ data: [] as number[], backgroundColor: [] as string[], borderWidth: 0 }] };
        }
        const labels = d.expenses_by_category.map(c => this.getCategoryLabel(c.category));
        const values = d.expenses_by_category.map(c => c.total);
        const colors = ['#006d77', '#83c5be', '#e29578', '#475569', '#94a3b8', '#cbd5e1'];
        return { labels, datasets: [{ data: values, backgroundColor: colors.slice(0, values.length), borderWidth: 0, hoverOffset: 6 }] };
    }

    expensesChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '58%',
        plugins: { legend: { display: false }, tooltip: REPORT_TOOLTIP },
    };

    getCategoryLabel(cat: string): string {
        const known = ['achats', 'salaires', 'factures', 'entretien', 'remboursements', 'autres'];
        return known.includes(cat) ? this.t.translate('ops.reports.treasury.categories.' + cat) : cat;
    }

    expenseShare(total: number): number {
        return Math.round((total / (this.data.total_expenses || 1)) * 100);
    }
}
