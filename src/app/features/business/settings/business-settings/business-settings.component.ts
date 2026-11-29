import { Component, signal, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { ActivatedRoute, Router } from '@angular/router';
import { SETTINGS_TABS, SettingsTab } from './business-settings.constants';
import { GeneralSettingsComponent } from './components/general-settings.component';
import { RolesSettingsComponent } from './components/roles-settings.component';
import { BillingSettingsComponent } from './components/billing-settings.component';
import { SubscriptionSettingsComponent } from './components/subscription-settings.component';
import { PaymentMethodsSettingsComponent } from './components/payment-methods-settings.component';
import { CurrencySettingsComponent } from './components/currency-settings.component';
import { InvoicesSettingsComponent } from './components/invoices-settings.component';

@Component({
  selector: 'app-business-settings',
  standalone: true,
  imports: [CommonModule, TranslocoPipe, GeneralSettingsComponent, RolesSettingsComponent, BillingSettingsComponent, SubscriptionSettingsComponent, PaymentMethodsSettingsComponent, CurrencySettingsComponent, InvoicesSettingsComponent],
  templateUrl: './business-settings.component.html',
})
export class BusinessSettingsComponent implements OnInit {
  TABS = SETTINGS_TABS;

  /** Onglets avec leur icône (Heroicons, tracés SVG). */
  readonly tabList: ReadonlyArray<{ id: SettingsTab; labelKey: string; icon: string }> = [
    { id: SETTINGS_TABS.GENERAL, labelKey: 'ops.settings.tab_general', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z' },
    { id: SETTINGS_TABS.ROLES, labelKey: 'ops.settings.tab_roles', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z' },
    { id: SETTINGS_TABS.BILLING, labelKey: 'ops.settings.tab_billing', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z' },
    { id: SETTINGS_TABS.PAYMENTS, labelKey: 'ops.settings.tab_payments', icon: 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z' },
    { id: SETTINGS_TABS.CURRENCY, labelKey: 'ops.settings.tab_currency', icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    { id: SETTINGS_TABS.SUBSCRIPTION, labelKey: 'ops.settings.tab_subscription', icon: 'M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z' },
    { id: SETTINGS_TABS.INVOICES, labelKey: 'ops.settings.tab_invoices', icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  ];
  activeTab = signal<SettingsTab>(SETTINGS_TABS.GENERAL);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  ngOnInit(): void {
    // L'onglet est lu dans l'adresse (?tab=…) : un rechargement ou un retour arrière retrouve le bon onglet.
    this.route.queryParams.subscribe((params) => {
      const requested = params['tab'] as SettingsTab | undefined;
      if (requested && this.tabList.some((t) => t.id === requested)) {
        this.activeTab.set(requested);
      }
    });
  }

  setTab(tab: SettingsTab): void {
    this.activeTab.set(tab);
    void this.router.navigate([], { relativeTo: this.route, queryParams: { tab }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}




