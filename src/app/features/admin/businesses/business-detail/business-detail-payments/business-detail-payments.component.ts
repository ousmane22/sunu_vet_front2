import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BusinessService } from '../../../services/business.service';
import { ModalService } from '../../../../../core/services/modal.service';
import { Business, SubscriptionPayment } from '../../../models';
import { subscriptionPaymentLabel } from '../../../../../core/utils/payment-labels.util';
import { PaymentModalComponent } from '../../payment-modal/payment-modal.component';
import { SunuDialogService } from '../../../../../shared/services/sunu-dialog.service';

const M_PAY = 'business-pay';
const M_PAY_EDIT = 'business-pay-edit';

@Component({
  selector: 'app-business-detail-payments',
  standalone: true,
  imports: [CommonModule, TranslocoPipe, PaymentModalComponent],
  templateUrl: './business-detail-payments.component.html',
})
export class BusinessDetailPaymentsComponent {
  private businessService = inject(BusinessService);
  modalService = inject(ModalService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  business = input.required<Business>();
  refreshed = output<void>();

  readonly M_PAY = M_PAY;
  readonly M_PAY_EDIT = M_PAY_EDIT;
  selectedPayment = signal<SubscriptionPayment | null>(null);

  /** Liste aplatie de tous les paiements avec planName, triée par date décroissante */
  allPayments = computed(() => {
    const subs = this.business()?.subscriptions ?? [];
    return subs
      .flatMap(s => (s.payments ?? []).map(p => ({ ...p, planName: s.plan?.name })))
      .sort((a, b) => new Date(b.paid_at ?? 0).getTime() - new Date(a.paid_at ?? 0).getTime());
  });

  totalRevenue = computed(() =>
    this.allPayments().filter(p => p.status === 'completed').reduce((s, p) => s + Number(p.amount), 0)
  );

  onSaved(modal: string) {
    this.modalService.close(modal);
    this.refreshed.emit();
  }

  openEditPayment(payment: SubscriptionPayment) {
    this.selectedPayment.set(payment);
    this.modalService.open(M_PAY_EDIT);
  }

  async deletePayment(payment: SubscriptionPayment) {
    const confirmed = await this.dialog.confirm(
      this.t.translate('admin.payments.delete_confirm'),
      {
        title: this.t.translate('admin.payments.delete_title'),
        destructive: true,
        confirmText: this.t.translate('admin.payments.delete'),
      },
    );
    if (!confirmed) return;

    const business = this.business();
    this.businessService.deletePayment(business.id, payment.subscription_id, payment.id).subscribe({
      next: () => this.refreshed.emit(),
    });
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




