import { Injectable, inject } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from '../../../../core/utils/format.util';
import type { InventorySession } from '../../models';

@Injectable({ providedIn: 'root' })
export class InventoryReportPdfService {
  private readonly t = inject(TranslocoService);

  exportSessionPdf(session: InventorySession): void {
    const doc = new jsPDF();
    const startedStr = formatDate(session.started_at, true);
    const completedStr = session.completed_at ? formatDate(session.completed_at, true) : '—';
    const user = session.user?.name ?? '—';

    doc.setFontSize(16);
    doc.text(this.t.translate('stock.inventory.pdf_title'), 14, 20);
    doc.setFontSize(10);
    doc.text(
      this.t.translate('stock.inventory.pdf_meta', { id: String(session.id).padStart(5, '0'), date: startedStr, user }),
      14,
      28,
    );
    doc.text(
      this.t.translate('stock.inventory.pdf_status', { status: this.statusLabel(session.status), date: completedStr }),
      14,
      34,
    );

    const lines = session.lines ?? [];
    const body = lines.map((l) => [
      String(l.product?.name ?? this.t.translate('stock.inventory.pdf_product', { id: l.product_id })).slice(0, 40),
      String(l.quantity_system),
      l.quantity_counted != null ? String(l.quantity_counted) : '—',
      l.quantity_difference != null ? (l.quantity_difference > 0 ? `+${l.quantity_difference}` : String(l.quantity_difference)) : '—',
    ]);

    autoTable(doc, {
      startY: 44,
      head: [[
        this.t.translate('stock.inventory.pdf_col_product'),
        this.t.translate('stock.inventory.pdf_col_system'),
        this.t.translate('stock.inventory.pdf_col_counted'),
        this.t.translate('stock.inventory.pdf_col_diff'),
      ]],
      body: body.length ? body : [[this.t.translate('stock.inventory.pdf_no_lines'), '—', '—', '—']],
      styles: { fontSize: 9 },
      headStyles: { fillColor: [71, 85, 105] },
      columnStyles: {
        0: { cellWidth: 70 },
        1: { cellWidth: 30 },
        2: { cellWidth: 30 },
        3: { cellWidth: 25 },
      },
    });

    const finalY = (doc as any).lastAutoTable?.finalY ?? 44;
    doc.setFontSize(9);
    doc.text(this.t.translate('stock.inventory.pdf_generated', { date: formatDate(new Date().toISOString(), true) }), 14, finalY + 12);
    const prefix = this.t.translate('stock.inventory.pdf_filename');
    doc.save(`${prefix}_${String(session.id).padStart(5, '0')}_${session.started_at?.slice(0, 10) ?? 'session'}.pdf`);
  }

  private statusLabel(status: string): string {
    const map: Record<string, string> = {
      in_progress: 'stock.inventory.status_in_progress',
      completed: 'stock.inventory.status_completed',
      cancelled: 'stock.inventory.status_cancelled',
    };
    return this.t.translate(map[status] ?? status);
  }
}
