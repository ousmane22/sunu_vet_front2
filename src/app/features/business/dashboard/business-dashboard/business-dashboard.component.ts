import { Component, inject, signal, computed, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { RouterModule } from '@angular/router';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { AuthService } from '../../../auth/services/auth.service';
import { BusinessDashboardService } from '../../services/business-dashboard.service';
import { BusinessProfileService } from '../../services/business-profile.service';
import { BusinessStrategyService } from '../../../../core/services/business-strategy.service';
import { StatCardComponent } from '../../../../shared/components/stat-card/stat-card.component';
import { FormatPricePipe } from '../../../../core/pipes';
import { DashboardRevenueChartComponent } from './dashboard-revenue-chart.component';
import { QUICK_STAT_CONFIG, type QuickStatItemConfig } from './quick-stat.config';
import type { BusinessDashboardStats, BusinessProfile } from '../../models';

@Component({
  selector: 'app-business-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterModule,
    StatCardComponent,
    FormatPricePipe,
    TranslocoPipe,
    DashboardRevenueChartComponent,
  ],
  providers: [provideCharts(withDefaultRegisterables())],
  templateUrl: './business-dashboard.component.html',
})
export class BusinessDashboardComponent implements OnInit {
  private readonly rawQuickStatConfig = QUICK_STAT_CONFIG;
  authService = inject(AuthService);
  dashboardService = inject(BusinessDashboardService);
  profileService = inject(BusinessProfileService);
  strategyService = inject(BusinessStrategyService);

  user = this.authService.currentUser;
  stats = signal<BusinessDashboardStats | null>(null);
  profile = signal<BusinessProfile | null>(null);
  isLoading = signal(true);

  quickStatConfig = computed(() => {
    const isVet = this.strategyService.isVet();
    const productLabel = this.strategyService.getLabel('products');

    return this.rawQuickStatConfig
      .filter(item => isVet || item.key !== 'today_consultations')
      .map((item): QuickStatItemConfig & { productLabel?: string; suffixText?: string } => {
        if (item.key === 'low_stock_items') {
          return {
            ...item,
            productLabel,
            suffixText: productLabel.toLowerCase(),
            theme: 'danger' as const,
          };
        }
        return item;
      });
  });

  daysRemaining = computed(() => {
    const p = this.profile();
    if (!p) return -1;
    const sub = p.active_subscription;
    if (sub && sub.days_remaining != null && sub.is_expired !== true) return sub.days_remaining;
    if (p.trial_days_remaining != null) return p.trial_days_remaining;
    return -1;
  });

  showSubscriptionAlert = computed(() => {
    const d = this.daysRemaining();
    return d >= 0 && d <= 5;
  });

  ngOnInit() {
    this.loadStats();
    this.loadProfile();
  }

  loadStats() {
    this.isLoading.set(true);
    this.dashboardService.getStats().subscribe({
      next: (response) => {
        this.stats.set(response.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  loadProfile() {
    this.profileService.getProfile(true).subscribe({
      next: (res) => this.profile.set(res.data),
    });
  }

  getGreetingKey(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'ops.dashboard.greeting_morning';
    if (hour < 18) return 'ops.dashboard.greeting_afternoon';
    return 'ops.dashboard.greeting_evening';
  }

  getSubscriptionEndKey(): string {
    return this.profile()?.is_on_trial ? 'ops.dashboard.end_trial' : 'ops.dashboard.end_subscription';
  }

  quickActions = computed(() => {
    const actions = [
      { labelKey: 'ops.dashboard.action_pos', route: ['/business/pos'] },
      { labelKey: 'ops.dashboard.action_cash', route: ['/business/cash-registers'] },
    ];
    if (this.strategyService.isVet()) {
      actions.push({ labelKey: 'ops.dashboard.action_consultation', route: ['/business/consultations'] });
    }
    actions.push({ labelKey: 'ops.dashboard.action_sales', route: ['/business/sales'] });
    return actions;
  });
}
