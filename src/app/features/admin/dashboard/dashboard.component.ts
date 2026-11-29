import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe } from '@jsverse/transloco';
import { provideCharts, withDefaultRegisterables } from 'ng2-charts';
import { AuthService } from '../../auth/services/auth.service';
import { DashboardService } from '../services/dashboard.service';
import { StatCardComponent } from '../../../shared/components/stat-card/stat-card.component';
import { SuperAdminRevenueChartComponent } from './components/super-admin-revenue-chart.component';
import { SuperAdminBusinessesChartComponent } from './components/super-admin-businesses-chart.component';
import { FormatPricePipe } from '../../../core/pipes';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    TranslocoPipe,
    StatCardComponent,
    SuperAdminRevenueChartComponent,
    SuperAdminBusinessesChartComponent,
    FormatPricePipe,
  ],
  providers: [provideCharts(withDefaultRegisterables())],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent {
  authService = inject(AuthService);
  dashboardService = inject(DashboardService);

  user = this.authService.currentUser;
  stats = toSignal(this.dashboardService.getStats());

  readonly quickActions = [
    { labelKey: 'admin.layout.nav.businesses', route: '/super-admin/businesses' },
    { labelKey: 'admin.layout.nav.revenue', route: '/super-admin/revenue' },
    { labelKey: 'admin.layout.nav.settings', route: '/super-admin/settings' },
  ];

  greetingKey(): string {
    const hour = new Date().getHours();
    if (hour < 12) return 'admin.dashboard.greeting.morning';
    if (hour < 18) return 'admin.dashboard.greeting.afternoon';
    return 'admin.dashboard.greeting.evening';
  }
}
