import { Component, inject, signal, OnInit } from '@angular/core';
import { persistSignal, persistControl } from '../../../../core/utils/view-state.util';
import { CommonModule } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { InventoryService } from '../../services/inventory.service';
import { AuthService } from '../../../auth/services/auth.service';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import type { InventorySession } from '../../models';

@Component({
  selector: 'app-inventory-list',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslocoPipe],
  templateUrl: './inventory-list.component.html',
})
export class InventoryListComponent implements OnInit {
  private inventoryService = inject(InventoryService);
  private router = inject(Router);
  authService = inject(AuthService);
  private t = inject(TranslocoService);

  readonly statusOptions = [
    { value: '', label: 'stock.inventory.filter_all' },
    { value: 'in_progress', label: 'stock.inventory.filter_in_progress' },
    { value: 'completed', label: 'stock.inventory.filter_completed' },
    { value: 'cancelled', label: 'stock.inventory.filter_cancelled' },
  ] as const;

  sessions = signal<InventorySession[]>([]);
  isLoading = signal(true);
  isStarting = signal(false);
  error = signal<string | null>(null);
  statusFilter = persistSignal('inventory.status', signal(''));
  currentPage = persistSignal('inventory.page', signal(1));
  lastPage = signal(1);
  total = signal(0);
  hasInProgress = signal(false);
  inProgressSessionId = signal<number | null>(null);

  ngOnInit(): void {
    this.load(this.currentPage());
  }

  load(page: number = 1): void {
    this.isLoading.set(true);
    this.error.set(null);
    const status = this.statusFilter() || undefined;
    this.inventoryService.list({ status, per_page: 15, page }).subscribe({
      next: (res) => {
        const list = Array.isArray(res?.data) ? res.data : [];
        this.sessions.set(list);
        const m = res?.meta;
        if (m) {
          this.currentPage.set(m.current_page);
          this.lastPage.set(m.last_page);
          this.total.set(m.total);
          this.hasInProgress.set(m.has_in_progress ?? list.some((s) => s.status === 'in_progress'));
          this.inProgressSessionId.set(m.in_progress_session_id ?? null);
        } else {
          this.currentPage.set(page);
          this.lastPage.set(1);
          this.total.set(list.length);
          this.hasInProgress.set(list.some((s) => s.status === 'in_progress'));
          this.inProgressSessionId.set(null);
        }
        this.isLoading.set(false);
      },
      error: (err) => {
        this.error.set(this.extractErrorMessage(err));
        this.isLoading.set(false);
      },
    });
  }

  start(): void {
    if (this.hasInProgress()) return;
    this.isStarting.set(true);
    this.error.set(null);
    this.inventoryService.start().subscribe({
      next: (res) => {
        this.isStarting.set(false);
        if (res.data?.id) {
          this.router.navigate(['/business/inventory', res.data.id]);
          return;
        }
        this.load(1);
      },
      error: (err) => {
        this.error.set(this.extractErrorMessage(err) ?? this.t.translate('stock.inventory.start_error'));
        this.isStarting.set(false);
        const message = String(err.error?.message ?? '');
        if (message.includes('déjà en cours') || message.includes('already in progress')) {
          this.statusFilter.set('');
          this.load(1);
        }
      },
    });
  }

  setStatusFilter(value: string): void {
    this.statusFilter.set(value);
    this.load(1);
  }

  formatSessionId(id: number): string {
    return `#${id.toString().padStart(5, '0')}`;
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      in_progress: 'stock.inventory.status_in_progress',
      completed: 'stock.inventory.status_completed',
      cancelled: 'stock.inventory.status_cancelled',
    };
    return map[status] ?? status;
  }

  statusClass(status: string): string {
    const map: Record<string, string> = {
      in_progress: 'bg-amber-100 text-amber-800',
      completed: 'bg-emerald-100 text-emerald-800',
      cancelled: 'bg-slate-100 text-slate-600',
    };
    return map[status] ?? 'bg-slate-100 text-slate-600';
  }

  can(perm: string): boolean {
    return this.authService.hasPermission(perm);
  }

  private extractErrorMessage(err: { error?: { message?: string; errors?: Record<string, string[]> } }): string {
    const errors = err.error?.errors;
    if (errors?.['status']?.[0]) return errors['status'][0];
    return err.error?.message ?? this.t.translate('stock.inventory.load_error');
  }
}
