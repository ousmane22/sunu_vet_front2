import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';

/** Variation en % entre la valeur courante et celle de la période précédente. */
@Component({
    selector: 'app-report-delta',
    standalone: true,
    imports: [TranslocoPipe],
    template: `
    @if (pct() !== null) {
    <span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold" [class]="tone()">
        {{ pct()! > 0 ? '▲' : pct()! < 0 ? '▼' : '=' }} {{ abs() }} %
        <span class="font-medium text-black">{{ 'ops.reports.shared.vs_previous' | transloco }}</span>
    </span>
    }
    `,
})
export class ReportDeltaComponent {
    current = input.required<number>();
    previous = input<number | null | undefined>(null);
    /** Pour les dépenses / créances : une hausse est défavorable. */
    invert = input(false);

    pct = computed<number | null>(() => {
        const prev = this.previous();
        if (prev === null || prev === undefined) return null;
        if (prev === 0) return this.current() === 0 ? 0 : null;
        return Math.round(((this.current() - prev) / Math.abs(prev)) * 100);
    });
    abs = computed(() => Math.abs(this.pct() ?? 0));
    tone = computed(() => {
        const p = this.pct() ?? 0;
        if (p === 0) return 'bg-slate-100 text-black';
        const good = this.invert() ? p < 0 : p > 0;
        return good ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800';
    });
}
