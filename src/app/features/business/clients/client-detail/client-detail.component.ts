import { Component, inject, signal, OnInit, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormatPricePipe, FormatDatePipe, RefLabelPipe } from '../../../../core/pipes';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { ClientService } from '../../services/client.service';
import { AnimalService } from '../../services/animal.service';
import { AddPaymentModalComponent, type AddPaymentPayload } from '../../../../shared/components/add-payment-modal/add-payment-modal.component';
import { AnimalFormModalComponent } from '../../animals/animals-list/components/animal-form-modal.component';
import type { Animal, ClientDetail } from '../../models';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';
import { animalDisplayName } from '../../utils/animal-display.util';

type TabId = 'ventes' | 'consultations' | 'clinique' | 'montant';

@Component({
  selector: 'app-client-detail',
  standalone: true,
  imports: [
    CommonModule,
    RouterLink,
    ReactiveFormsModule,
    FormatPricePipe,
    FormatDatePipe,
    RefLabelPipe,
    AddPaymentModalComponent,
    AnimalFormModalComponent,
    TranslocoPipe,
  ],
  templateUrl: './client-detail.component.html',
})
export class ClientDetailComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private clientService = inject(ClientService);
  private animalService = inject(AnimalService);
  private fb = inject(FormBuilder);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  client = signal<ClientDetail | null>(null);
  isLoading = signal(true);
  activeTab = signal<TabId>('ventes');

  /** Modal édition */
  showEditModal = signal(false);
  form: FormGroup = this.fb.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    email: ['', [Validators.email]],
    address: [''],
    notes: [''],
  });
  isSubmitting = signal(false);
  formError = signal<string | null>(null);

  /** Modal paiement partiel */
  showPaymentModal = signal(false);
  isSubmittingPayment = signal(false);

  clientAnimals = signal<Animal[]>([]);
  animalsLoading = signal(false);
  showAnimalModal = signal(false);

  sales = computed(() => this.client()?.sales ?? []);
  payments = computed(() => this.client()?.payments ?? []);
  consultations = computed(() => this.client()?.consultations ?? []);
  totalGenerated = computed(() => this.client()?.total_generated ?? 0);

  /** True si le client a une dette (montant arrondi > 0). */
  hasDebt(amount: number | null | undefined): boolean {
    return Math.round(Number(amount) || 0) > 0;
  }

  displayAnimalName(a: Animal): string {
    return animalDisplayName(a, this.t.translate.bind(this.t));
  }

  statusLabel(status: string): string {
    if (status === 'completed') return 'ops.clients.status_completed';
    if (status === 'partial') return 'ops.clients.status_partial';
    return 'ops.clients.status_cancelled';
  }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) return;
    this.loadClient(+id);
  }

  loadClient(id: number): void {
    this.isLoading.set(true);
    this.clientService.getOne(id).subscribe({
      next: (res) => {
        this.client.set(res.data);
        this.isLoading.set(false);
        this.loadClientAnimals();
      },
      error: () => this.isLoading.set(false),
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
      error: () => this.animalsLoading.set(false),
    });
  }

  openAddAnimal(): void {
    this.showAnimalModal.set(true);
  }

  closeAnimalModal(): void {
    this.showAnimalModal.set(false);
  }

  onAnimalSaved(animal: Animal): void {
    this.closeAnimalModal();
    this.clientAnimals.update((list) => {
      const idx = list.findIndex((a) => a.id === animal.id);
      if (idx >= 0) {
        const next = [...list];
        next[idx] = animal;
        return next;
      }
      return [animal, ...list];
    });
  }

  openEdit(): void {
    const c = this.client();
    if (!c) return;
    this.form.patchValue({
      name: c.name,
      phone: c.phone ?? '',
      email: c.email ?? '',
      address: c.address ?? '',
      notes: c.notes ?? '',
    });
    this.formError.set(null);
    this.showEditModal.set(true);
  }

  closeEditModal(): void {
    this.showEditModal.set(false);
    this.formError.set(null);
  }

  submitEdit(): void {
    this.formError.set(null);
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const c = this.client();
    if (!c) return;
    this.isSubmitting.set(true);
    this.clientService.update(c.id, this.form.getRawValue()).subscribe({
      next: (res) => {
        this.client.update((prev) => (prev ? { ...prev, ...res.data } : null));
        this.isSubmitting.set(false);
        this.closeEditModal();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.formError.set(err.error?.message ?? this.t.translate('ops.clients.update_error'));
      },
    });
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
      next: () => this.router.navigate(['/business/clients']),
      error: async (err) => {
        await this.dialog.alert(err.error?.message ?? this.t.translate('ops.clients.delete_error'), {
          type: 'danger',
          title: this.t.translate('ops.clients.error_title'),
        });
      },
    });
  }

  openPaymentModal(): void {
    const c = this.client();
    if (c && this.hasDebt(c.balance_due)) this.showPaymentModal.set(true);
  }

  closePaymentModal(): void {
    this.showPaymentModal.set(false);
  }

  onPaymentSubmit(payload: AddPaymentPayload): void {
    const c = this.client();
    if (!c || this.isSubmittingPayment()) return;
    this.isSubmittingPayment.set(true);
    this.clientService.addPayment(c.id, {
      amount: payload.amount,
      payment_method: payload.payment_method,
      note: payload.note,
    }).subscribe({
      next: () => {
        this.isSubmittingPayment.set(false);
        this.closePaymentModal();
        this.loadClient(c.id);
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
