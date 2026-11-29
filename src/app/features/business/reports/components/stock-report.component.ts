import { Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BaseChartDirective } from 'ng2-charts';
import { StockReport } from '../../models/report.model';
import { FormatPricePipe } from '../../../../core/pipes';
import { BusinessStrategyService } from '../../../../core/services/business-strategy.service';
import { REPORT_TOOLTIP, valueLabelsPlugin } from '../shared/report-chart.util';
import { ReportKpiCardComponent } from '../shared/report-kpi-card.component';
import { ReportPanelComponent } from '../shared/report-panel.component';
import { ReportEmptyStateComponent } from '../shared/report-empty-state.component';

@Component({
    selector: 'app-stock-report',
    standalone: true,
    imports: [CommonModule, TranslocoPipe, FormatPricePipe, BaseChartDirective, ReportKpiCardComponent, ReportPanelComponent, ReportEmptyStateComponent],
    templateUrl: './stock-report.component.html',
})
export class StockReportComponent {
    @Input({ required: true }) data!: StockReport;
    strategyService = inject(BusinessStrategyService);
    private t = inject(TranslocoService);

    get topSellersChartData() {
        const d = this.data;
        if (!d?.top_sellers?.length) {
            return { labels: [] as string[], datasets: [{ label: this.t.translate('ops.reports.stock.chart_sold'), data: [] as number[] }] };
        }
        const labels = d.top_sellers.map(s => (s.name.length > 20 ? s.name.slice(0, 20) + '…' : s.name));
        const values = d.top_sellers.map(s => s.total_sold);
        return {
            labels,
            datasets: [{
                label: this.t.translate('ops.reports.stock.chart_units_sold'),
                data: values,
                backgroundColor: '#006d77',
                borderRadius: 6,
                borderSkipped: false,
            }],
        };
    }

    labelsPlugin = [valueLabelsPlugin(v => `${Math.round(v)}`)];

    topSellersChartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        indexAxis: 'y' as const,
        plugins: { legend: { display: false }, tooltip: REPORT_TOOLTIP },
        layout: { padding: { right: 48 } },
        scales: {
            x: { beginAtZero: true, grid: { color: 'rgba(148,163,184,0.15)' } },
            y: { grid: { display: false } },
        },
    };
}
