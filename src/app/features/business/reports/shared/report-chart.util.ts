import { Plugin } from 'chart.js';

export const REPORT_TOOLTIP = {
    backgroundColor: '#ffffff',
    titleColor: '#000000',
    bodyColor: '#000000',
    borderColor: '#cbd5e1',
    borderWidth: 1,
    padding: 12,
    cornerRadius: 8,
};

/** Affiche la valeur au bout de chaque barre horizontale (évite de devoir survoler). */
export function valueLabelsPlugin(format: (v: number) => string): Plugin {
    return {
        id: 'valueLabels',
        afterDatasetsDraw(chart) {
            const { ctx } = chart;
            ctx.save();
            ctx.fillStyle = '#000000';
            ctx.font = '700 11px Inter, sans-serif';
            ctx.textBaseline = 'middle';
            chart.getDatasetMeta(0).data.forEach((bar, i) => {
                const v = Number(chart.data.datasets[0].data[i] ?? 0);
                ctx.fillText(format(v), (bar as any).x + 6, (bar as any).y);
            });
            ctx.restore();
        },
    };
}
