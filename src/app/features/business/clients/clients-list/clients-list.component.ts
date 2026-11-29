import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { persistSignal, persistControl } from '../../../../core/utils/view-state.util';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { FormatPricePipe } from '../../../../core/pipes';
import { ClientService } from '../../services/client.service';
import { AddPaymentModalComponent, type AddPaymentPayload } from '../../../../shared/components/add-payment-modal/add-payment-modal.component';
import { ClientFormModalComponent } from './components/client-form-modal.component';
import { ClientDetailSlideComponent } from '../client-detail-slide/client-detail-slide.component';
import type { Client, ClientStats } from '../../models';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';
import { PaginationComponent } from '../../../../shared/components';

@Component({
  selector: 'app-clients-list',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormatPricePipe,
    AddPaymentModalComponent,
    ClientFormModalComponent,
    ClientDetailSlideComponent,
    PaginationComponent,
    TranslocoPipe,
  ],
  templateUrl: './clients-list.component.html',
})
export class ClientsListComponent implements OnInit {
  private clientService = inject(ClientService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  clients = signal<Client[]>([]);
  isLoading = signal(true);
  searchControl = persistControl('clients.search', new FormControl('', { nonNullable: true }));

  // Pagination (15 items per page from backend)
  currentPage = persistSignal('clients.page', signal(1));
  lastPage = signal(1);
  total = signal(0);
  perPage = signal(15);

  // 4 Statistiques globales
  stats = signal<ClientStats | null>(null);

  showFormModal = signal(false);
  editingClient = signal<Client | null>(null);

  clientForPayment = signal<Client | null>(null);
  isSubmittingPayment = signal(false);

  detailsClientId = signal<number | null>(null);

  hasDebt(amount: number | null | undefined): boolean {
    return Math.round(Number(amount) || 0) > 0;
  }

  ngOnInit(): void {
    this.loadClients(this.currentPage());
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage.set(1);
        this.loadClients(1);
      });
  }

  loadClients(page: number = this.currentPage()): void {
    this.isLoading.set(true);
    this.currentPage.set(page);
    this.clientService.getAll(this.searchControl.value || undefined, page, 15).subscribe({
      next: (res) => {
        this.clients.set(res.data);
        if (res.meta) {
          this.currentPage.set(res.meta.current_page);
          this.lastPage.set(res.meta.last_page);
          this.total.set(res.meta.total);
          this.perPage.set(res.meta.per_page);
        } else {
          this.total.set(res.data.length);
        }
        if (res.stats) {
          this.stats.set(res.stats);
        }
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  changePage(page: number): void {
    if (page < 1 || page > this.lastPage() || page === this.currentPage()) return;
    this.loadClients(page);
  }

  openCreate(): void {
    this.editingClient.set(null);
    this.showFormModal.set(true);
  }

  openEdit(c: Client): void {
    this.editingClient.set(c);
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
    this.editingClient.set(null);
  }

  onClientSaved(client: Client): void {
    this.closeFormModal();
    this.loadClients();

    // Rafraîchir le slide si ouvert sur ce client
    if (this.detailsClientId() === client.id) {
      this.detailsClientId.set(null);
      queueMicrotask(() => this.detailsClientId.set(client.id));
    }
  }

  async deleteClient(c: Client): Promise<void> {
    const confirmed = await this.dialog.confirm(this.t.translate('clinic.clients.delete_confirm', { name: c.name }), {
      title: this.t.translate('ops.clients.delete_title'),
      destructive: true,
      confirmText: this.t.translate('common.delete'),
    });
    if (!confirmed) return;

    this.clientService.delete(c.id).subscribe({
      next: () => {
        this.loadClients();
        if (this.detailsClientId() === c.id) this.closeDetails();
      },
      error: async (err) => {
        await this.dialog.alert(err.error?.message ?? this.t.translate('ops.clients.delete_error'), {
          type: 'danger',
          title: this.t.translate('ops.clients.error_title'),
        });
      },
    });
  }

  openDetails(c: Client): void {
    this.detailsClientId.set(c.id);
  }

  closeDetails(): void {
    this.detailsClientId.set(null);
  }

  onClientUpdatedFromSlide(client: Client): void {
    this.loadClients();
  }

  onClientDeletedFromSlide(id: number): void {
    this.closeDetails();
    this.loadClients();
  }

  onEditFromSlide(client: Client): void {
    this.openEdit(client);
  }

  openPaymentModal(c: Client): void {
    if (!this.hasDebt(c.balance_due)) return;
    this.clientForPayment.set(c);
  }

  closePaymentModal(): void {
    this.clientForPayment.set(null);
  }

  onPaymentSubmit(payload: AddPaymentPayload): void {
    const client = this.clientForPayment();
    if (!client || this.isSubmittingPayment()) return;
    this.isSubmittingPayment.set(true);
    this.clientService.addPayment(client.id, {
      amount: payload.amount,
      payment_method: payload.payment_method,
      note: payload.note,
    }).subscribe({
      next: () => {
        this.isSubmittingPayment.set(false);
        this.closePaymentModal();
        this.loadClients();
      },
      error: async (err) => {
        await this.dialog.alert(err.error?.message ?? this.t.translate('ops.clients.payment_error'), {
          type: 'danger',
          title: this.t.translate('ops.clients.error_title'),
        });
        this.isSubmittingPayment.set(false);
      },
    });
  }
}
