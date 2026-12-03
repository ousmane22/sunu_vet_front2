import { AfterViewInit, Component, ElementRef, computed, inject, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { RefLabelPipe } from '../../../../core/pipes';
import { environment } from '../../../../../environments/environment';
import { SubscriptionGateService } from '../../../../core/services/subscription-gate.service';
import { BusinessProfileService } from '../../services/business-profile.service';
import { formatAmountIn } from '../../../../core/utils/format.util';
import { FormatDatePipe } from '../../../../core/pipes/format-date.pipe';
import { SubscriptionCheckoutService, CheckoutMethods } from '../../services/subscription-checkout.service';
import { SubscriptionPaymentComponent } from '../subscription-payment/subscription-payment.component';
import type { SubscriptionPlanProfile } from '../../models/business.model';

/**
 * Popup bloquant, non fermable (ni croix, ni clic extérieur, ni Échap) affiché quand l'abonnement
 * est expiré. L'utilisateur reste connecté ; il doit renouveler pour retrouver l'application.
 */
@Component({
  selector: 'app-subscription-expired-modal',
  standalone: true,
  imports: [CommonModule, FormatDatePipe, SubscriptionPaymentComponent, TranslocoPipe, RefLabelPipe],
  templateUrl: './subscription-expired-modal.component.html',
})
export class SubscriptionExpiredModalComponent implements AfterViewInit {
  readonly gate = inject(SubscriptionGateService);
  private readonly http = inject(HttpClient);
  private readonly transloco = inject(TranslocoService);
  private readonly profileService = inject(BusinessProfileService);
  private readonly checkoutService = inject(SubscriptionCheckoutService);

  private readonly renewButton = viewChild<ElementRef<HTMLButtonElement>>('renewButton');

  plans = signal<SubscriptionPlanProfile[]>([]);
  selectedPlanId = signal<number | null>(null);
  isRenewing = signal(false);
  renewed = signal(false);
  errorMessage = signal<string | null>(null);
  /** Paiement en ligne disponible (sinon : activation manuelle comme avant). */
  online = signal<CheckoutMethods>({ enabled: false, countries: [] });
  paying = signal(false);

  /** Plans payants uniquement : l'essai gratuit ne se « renouvelle » pas. */
  paidPlans = computed(() => this.plans().filter((p) => p.slug !== 'trial' && (p.price ?? 0) > 0));
  selectedPlan = computed(() => this.paidPlans().find((p) => p.id === this.selectedPlanId()) ?? null);

  constructor() {
    this.checkoutService.methods().subscribe({ next: (m) => this.online.set(m), error: () => undefined });
    this.http.get<{ data: SubscriptionPlanProfile[] }>(`${environment.apiUrl}/business/subscription-plans`).subscribe({
      next: (res) => {
        this.plans.set(res.data ?? []);
        const monthly = this.paidPlans().find((p) => p.slug === 'monthly') ?? this.paidPlans()[0];
        this.selectedPlanId.set(monthly?.id ?? null);
      },
      error: () => this.plans.set([]),
    });
  }

  ngAfterViewInit(): void {
    // Le focus entre dans le popup (le reste de l'application est inerte).
    setTimeout(() => this.renewButton()?.nativeElement.focus(), 0);
  }

  planLabelKey(plan: SubscriptionPlanProfile): string | null {
    return plan.slug === 'yearly' ? 'shell.expired.plan_yearly' : plan.slug === 'monthly' ? 'shell.expired.plan_monthly' : null;
  }

  priceOf(plan: SubscriptionPlanProfile): string {
    return formatAmountIn(plan.price, plan.currency);
  }

  planSuffixKey(plan: SubscriptionPlanProfile): string {
    return plan.slug === 'yearly' ? 'shell.expired.per_year' : 'shell.expired.per_month';
  }

  select(planId: number): void {
    if (!this.isRenewing()) this.selectedPlanId.set(planId);
  }

  onPaid(): void {
    this.renewed.set(true);
    this.gate.clear();
    setTimeout(() => window.location.reload(), 1200);
  }

  renew(): void {
    const plan = this.selectedPlan();
    if (!plan || this.isRenewing()) return;

    if (this.online().enabled) {
      this.paying.set(true);
      return;
    }

    this.errorMessage.set(null);
    this.isRenewing.set(true);

    this.profileService.subscribeToPlan(plan.id).subscribe({
      next: () => {
        this.isRenewing.set(false);
        this.renewed.set(true);
        this.gate.clear();
        // La session est conservée : on recharge simplement les données de la clinique.
        setTimeout(() => window.location.reload(), 1200);
      },
      error: (err) => {
        this.isRenewing.set(false);
        this.errorMessage.set(err.error?.message ?? this.transloco.translate('shell.expired.renew_failed'));
      },
    });
  }
}
