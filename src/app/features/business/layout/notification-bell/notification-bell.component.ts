import { Component, DestroyRef, ElementRef, HostListener, OnInit, computed, inject, input, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { NotificationService } from '../../services/notification.service';
import type { AppNotification, NotificationSeverity } from '../../models';

const REFRESH_INTERVAL_MS = 2 * 60 * 1000;

const SEVERITY_STYLES: Record<NotificationSeverity, { dot: string; icon: string }> = {
  critical: { dot: 'bg-red-500', icon: 'bg-red-50 text-red-600' },
  warning: { dot: 'bg-amber-500', icon: 'bg-amber-50 text-amber-600' },
  info: { dot: 'bg-sky-500', icon: 'bg-sky-50 text-sky-600' },
};

@Component({
  selector: 'app-notification-bell',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './notification-bell.component.html',
})
export class NotificationBellComponent implements OnInit {
  readonly notifs = inject(NotificationService);
  /** « super-admin » : notifications de l'éditeur (paiements reçus, abonnements expirés). */
  scope = input<'business' | 'super-admin'>('business');
  private readonly router = inject(Router);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly destroyRef = inject(DestroyRef);

  isOpen = this.notifs.panelOpen;

  badge = computed(() => {
    const n = this.notifs.unreadCount();
    return n > 9 ? '9+' : String(n);
  });

  ngOnInit(): void {
    this.notifs.useScope(this.scope());
    this.notifs.refresh();
    this.destroyRef.onDestroy(() => this.isOpen.set(false));

    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') this.notifs.refresh();
    }, REFRESH_INTERVAL_MS);
    this.destroyRef.onDestroy(() => window.clearInterval(timer));
  }

  @HostListener('window:focus')
  onWindowFocus(): void {
    this.notifs.refresh();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.isOpen() && !this.host.nativeElement.contains(event.target as Node)) {
      this.isOpen.set(false);
    }
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.isOpen.set(false);
  }

  toggle(): void {
    const next = !this.isOpen();
    this.isOpen.set(next);
    if (next) this.notifs.refresh();
  }

  close(): void {
    this.isOpen.set(false);
  }

  open(n: AppNotification): void {
    if (!n.is_read) this.notifs.markAsRead([n.key]);
    this.isOpen.set(false);
    void this.router.navigate([n.link], { queryParams: n.query_params });
  }

  style(severity: NotificationSeverity): { dot: string; icon: string } {
    return SEVERITY_STYLES[severity];
  }

  /** Icône (chemin SVG Heroicons) selon le type de notification. */
  iconPath(type: AppNotification['type']): string {
    switch (type) {
      case 'expired':
      case 'expiring':
        return 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z';
      case 'out_of_stock':
      case 'low_stock':
        return 'M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4';
      case 'payment':
        return 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z';
      case 'subscription_expired':
        return 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z';
      case 'subscription_expiring':
      case 'subscription_ending':
        return 'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z';
      case 'cash_register_open':
        return 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z';
      case 'client_balances':
        return 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z';
      case 'vaccines_overdue':
      case 'vaccines_soon':
        return 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z';
    }
  }
}
