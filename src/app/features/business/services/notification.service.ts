import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { environment } from '../../../../environments/environment';
import type { AppNotification, NotificationsResponse } from '../models';

/** Notifications in-app de la clinique (médicaments, stock, abonnement, vaccins…). */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly http = inject(HttpClient);
  private apiUrl = `${environment.apiUrl}/business/notifications`;
  private scope: 'business' | 'super-admin' = 'business';

  notifications = signal<AppNotification[]>([]);
  unreadCount = signal(0);
  isLoading = signal(false);
  hasLoaded = signal(false);
  /** Panneau ouvert : le layout monte l'en-tête au-dessus de la bannière PWA et du bouton assistant. */
  panelOpen = signal(false);

  hasCritical = computed(() => this.notifications().some((n) => !n.is_read && n.severity === 'critical'));

  /** La cloche sert la clinique (par défaut) ou l'éditeur (super-admin) : même interface, autre source. */
  useScope(scope: 'business' | 'super-admin'): void {
    if (scope === this.scope) return;
    this.scope = scope;
    this.apiUrl = `${environment.apiUrl}/${scope}/notifications`;
    this.notifications.set([]);
    this.unreadCount.set(0);
    this.hasLoaded.set(false);
    this.isLoading.set(false);
  }

  refresh(): void {
    if (this.isLoading()) return;
    this.isLoading.set(true);
    this.http.get<NotificationsResponse>(this.apiUrl).subscribe({
      next: (res) => this.apply(res),
      error: () => this.isLoading.set(false),
    });
  }

  markAsRead(keys: string[]): void {
    if (!keys.length) return;
    // Mise à jour optimiste : l'interface réagit tout de suite, le serveur confirme ensuite.
    this.notifications.update((list) => list.map((n) => (keys.includes(n.key) ? { ...n, is_read: true } : n)));
    this.unreadCount.set(this.notifications().filter((n) => !n.is_read).length);

    this.http.post<NotificationsResponse>(`${this.apiUrl}/read`, { keys }).subscribe({
      next: (res) => this.apply(res),
      error: () => this.refresh(),
    });
  }

  markAllAsRead(): void {
    this.notifications.update((list) => list.map((n) => ({ ...n, is_read: true })));
    this.unreadCount.set(0);

    this.http.post<NotificationsResponse>(`${this.apiUrl}/read-all`, {}).subscribe({
      next: (res) => this.apply(res),
      error: () => this.refresh(),
    });
  }

  private apply(res: NotificationsResponse): void {
    this.notifications.set(res.data ?? []);
    this.unreadCount.set(res.unread_count ?? 0);
    this.isLoading.set(false);
    this.hasLoaded.set(true);
    this.syncAppBadge(this.unreadCount());
  }

  /** Pastille sur l'icône de la PWA installée (Chrome, Edge, Safari iOS 16.4+) : nombre de non lues. */
  private syncAppBadge(count: number): void {
    const nav = navigator as Navigator & {
      setAppBadge?: (n?: number) => Promise<void>;
      clearAppBadge?: () => Promise<void>;
    };
    try {
      const op = count > 0 ? nav.setAppBadge?.(count) : nav.clearAppBadge?.();
      void op?.catch(() => undefined);
    } catch {
      // API indisponible ou refusée : sans incidence
    }
  }
}
