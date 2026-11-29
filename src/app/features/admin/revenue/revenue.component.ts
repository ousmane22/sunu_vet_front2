import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { subscriptionPaymentLabel } from '../../../core/utils/payment-labels.util';
import { SuperAdminService, RevenuePaymentItem, RevenueFilters } from '../services/super-admin.service';

@Component({
  selector: 'app-revenue',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, TranslocoPipe],
  templateUrl: './revenue.component.html',
})
export class RevenueComponent implements OnInit {
  private superAdminService = inject(SuperAdminService);
  private fb = inject(FormBuilder);
  private t = inject(TranslocoService);

  payments = signal<RevenuePaymentItem[]>([]);
  total = signal(0);
  count = signal(0);
  isLoading = signal(true);

  /** Années possibles pour le filtre (année en cours + 2 précédentes) */
  years: number[] = [];
  months = [
    { value: 1, labelKey: 'admin.revenue.months.january' }, { value: 2, labelKey: 'admin.revenue.months.february' },
    { value: 3, labelKey: 'admin.revenue.months.march' }, { value: 4, labelKey: 'admin.revenue.months.april' },
    { value: 5, labelKey: 'admin.revenue.months.may' }, { value: 6, labelKey: 'admin.revenue.months.june' },
    { value: 7, labelKey: 'admin.revenue.months.july' }, { value: 8, labelKey: 'admin.revenue.months.august' },
    { value: 9, labelKey: 'admin.revenue.months.september' }, { value: 10, labelKey: 'admin.revenue.months.october' },
    { value: 11, labelKey: 'admin.revenue.months.november' }, { value: 12, labelKey: 'admin.revenue.months.december' },
  ];

  filterForm = this.fb.group({
    year: [null as number | null],
    month: [null as number | null],
    date_from: [null as string | null],
    date_to: [null as string | null],
  });

  ngOnInit() {
    const currentYear = new Date().getFullYear();
    this.years = [currentYear, currentYear - 1, currentYear - 2];
    this.load();
  }

  load() {
    this.isLoading.set(true);
    const v = this.filterForm.value;
    const filters: RevenueFilters = {};
    if (v.year != null) filters.year = v.year;
    if (v.month != null) filters.month = v.month;
    if (v.date_from) filters.date_from = v.date_from;
    if (v.date_to) filters.date_to = v.date_to;

    this.superAdminService.getRevenue(filters).subscribe({
      next: (res) => {
        this.payments.set(res.data);
        this.total.set(res.total);
        this.count.set(res.count);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  applyFilters() {
    this.load();
  }

  resetFilters() {
    this.filterForm.reset({ year: null, month: null, date_from: null, date_to: null });
    this.load();
  }

  /** Libellé lisible du mode de paiement : les moyens génériques sont traduits, les marques restent telles quelles. */
  methodLabel(code: string | null | undefined): string {
    const generic = ['card', 'cash', 'bank_transfer'];
    if (code && generic.includes(code.toLowerCase())) {
      return this.t.translate(`admin.payment_methods.${code.toLowerCase()}`);
    }
    return subscriptionPaymentLabel(code, this.t.translate.bind(this.t));
  }

  /** Clé de libellé d'un statut de paiement (valeur technique inchangée côté API). */
  paymentStatusKey(status: string): string {
    return ['completed', 'pending', 'failed'].includes(status) ? `admin.payment_status.${status}` : status;
  }
}




