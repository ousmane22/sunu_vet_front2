import { Component, inject, input, output, signal, computed, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { DetailSlideOverComponent } from '../../../../shared/components/detail-slide-over/detail-slide-over.component';
import { FormatPricePipe, FormatDatePipe, RefLabelPipe } from '../../../../core/pipes';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ClientService } from '../../services/client.service';
import { AnimalService } from '../../services/animal.service';
import type { Animal, Client, ClientDetail } from '../../models';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';
import { animalDisplayName } from '../../utils/animal-display.util';

type TabId = 'ventes' | 'consultations' | 'clinique' | 'montant';

@Component({
  selector: 'app-client-detail-slide',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    DetailSlideOverComponent,
    FormatPricePipe,
    FormatDatePipe,
    RefLabelPipe,
    TranslocoPipe,
  ],
  templateUrl: './client-detail-slide.component.html',
})
export class ClientDetailSlideComponent {
  private clientService = inject(ClientService);
  private animalService = inject(AnimalService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  /** ID du client à afficher ; null = slide fermé. */
  clientId = input<number | null>(null);

  closed = output<void>();
  updated = output<Client>();
  deleted = output<number>();
  editRequested = output<Client>();
  payRequested = output<Client>();

  client = signal<ClientDetail | null>(null);
  isLoading = signal(false);
  activeTab = signal<TabId>('ventes');
  clientAnimals = signal<Animal[]>([]);
  animalsLoading = signal(false);

  sales = computed(() => this.client()?.sales ?? []);
  consultations = computed(() => this.client()?.consultations ?? []);
  totalGenerated = computed(() => this.client()?.total_generated ?? 0);

  constructor() {
    effect(() => {
      const id = this.clientId();
      if (id == null) {
        this.client.set(null);
        this.clientAnimals.set([]);
        this.activeTab.set('ventes');
        return;
      }
      this.loadClient(id);
    });
  }

  hasDebt(amount: number | null | undefined): boolean {
    return Math.round(Number(amount) || 0) > 0;
  }

  loadClient(id: number): void {
    this.isLoading.set(true);
    this.clientService.getOne(id).subscribe({
      next: (res) => {
        this.client.set(res.data);
        this.isLoading.set(false);
        this.loadClientAnimals();
      },
      error: () => {
        this.client.set(null);
        this.isLoading.set(false);
      },
    });
  }

  setTab(tab: TabId): void {
    this.activeTab.set(tab);
    if (tab === 'clinique') {
      this.loadClientAnimals();
    }
  }

  loadClientAnimals(): void {
    const c = this.client();
    if (!c) return;
    this.animalsLoading.set(true);
    this.animalService.getForClient(c.id).subscribe({
      next: (res) => {
        this.clientAnimals.set(res.data);
        this.animalsLoading.set(false);
      },
      error: () => {
        this.clientAnimals.set([]);
        this.animalsLoading.set(false);
      },
    });
  }

  close(): void {
    this.closed.emit();
  }

  requestEdit(): void {
    const c = this.client();
    if (!c) return;
    this.close();
    this.editRequested.emit(c);
  }

  requestPay(): void {
    const c = this.client();
    if (!c || !this.hasDebt(c.balance_due)) return;
    this.close();
    this.payRequested.emit(c);
  }

  async deleteClient(): Promise<void> {
    const c = this.client();
    if (!c) return;

    const confirmed = await this.dialog.confirm(this.t.translate('clinic.clients.delete_confirm', { name: c.name }), {
      title: this.t.translate('ops.clients.delete_title'),
      destructive: true,
      confirmText: this.t.translate('common.delete'),
    });
    if (!confirmed) return;

    this.clientService.delete(c.id).subscribe({
      next: () => {
        this.deleted.emit(c.id);
        this.close();
      },
      error: async (err) => {
        await this.dialog.alert(err.error?.message ?? this.t.translate('ops.clients.delete_error'), {
          type: 'danger',
          title: this.t.translate('ops.clients.error_title'),
        });
      },
    });
  }

  statusLabel(status: string): string {
    if (status === 'completed') return 'ops.clients.status_completed';
    if (status === 'partial') return 'ops.clients.status_partial';
    return 'ops.clients.status_cancelled';
  }

  statusClass(status: string): string {
    if (status === 'completed') return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    if (status === 'partial') return 'bg-amber-100 text-amber-900 border-amber-300';
    return 'bg-gray-100 text-black border-gray-300';
  }

  displayAnimalName(a: Animal): string {
    return animalDisplayName(a, this.t.translate.bind(this.t));
  }
}
