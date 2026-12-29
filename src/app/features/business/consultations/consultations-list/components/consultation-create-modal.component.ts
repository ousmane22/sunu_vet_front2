import { Component, inject, signal, OnInit, computed, OnDestroy, output, input, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, FormsModule, Validators, FormControl } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { LanguageService } from '../../../../../core/i18n/language.service';
import { Subject, debounceTime, distinctUntilChanged, takeUntil } from 'rxjs';
import { ConsultationService } from '../../../services/consultation.service';
import { ClientService } from '../../../services/client.service';
import { AnimalService } from '../../../services/animal.service';
import { AnimalSpeciesService } from '../../../services/animal-species.service';
import { ProductService } from '../../../services/product.service';
import { FormatPricePipe, RefLabelPipe } from '../../../../../core/pipes';
import type { Animal, AnimalDetail, Client, AnimalSpecies, Consultation, ConsultationMedication, Product } from '../../../models';
import { AiTextAssistBtnComponent } from '../../../shared/components/ai-text-assist-btn/ai-text-assist-btn.component';
import type { ConsultationAiContext, ConsultationAiField } from '../../../models/consultation-ai.types';
import { animalDisplayName } from '../../../utils/animal-display.util';

import { PaymentMethodRadiosComponent } from '../../../../../shared/components/payment-method-radios/payment-method-radios.component';

import { CurrencySymbolPipe } from '../../../../../core/pipes/currency-symbol.pipe';

@Component({
  selector: 'app-consultation-create-modal',
  standalone: true,
  imports: [CurrencySymbolPipe, PaymentMethodRadiosComponent, CommonModule, ReactiveFormsModule, FormsModule, FormatPricePipe, RefLabelPipe, AiTextAssistBtnComponent, TranslocoPipe],
  templateUrl: './consultation-create-modal.component.html',
})
export class ConsultationCreateModalComponent implements OnInit, OnDestroy {
  /** Contrôle du mode de paiement, partagé avec le composant de choix. */
  get paymentMethodControl(): FormControl<any> {
    return this.form.get('payment_method') as FormControl<any>;
  }

  private consultationService = inject(ConsultationService);
  private clientService       = inject(ClientService);
  private animalService       = inject(AnimalService);
  private animalSpeciesService = inject(AnimalSpeciesService);
  private productService      = inject(ProductService);
  private fb       = inject(FormBuilder);
  private destroy$ = new Subject<void>();
  private t = inject(TranslocoService);
  private i18n = inject(LanguageService);

  /** Null = création / objet = édition (nom distinct de l’output pour le typage strict du template). */
  editingConsultation = input<Consultation | null>(null);
  /** Pré-remplissage direct depuis une fiche animal */
  presetAnimal = input<Animal | AnimalDetail | null>(null);

  close = output<void>();
  /** Consultation créée ou modifiée. */
  saved = output<Consultation>();

  isEditMode = computed(() => !!this.editingConsultation());
  modalTitle = computed(() => {
    this.i18n.lang();
    return this.isEditMode()
      ? this.t.translate('clinic.consultations.form.title_edit', { id: this.editingConsultation()!.id })
      : this.t.translate('clinic.consultations.form.title_new');
  });

  isSubmitting  = signal(false);
  errorMessage  = signal<string | null>(null);
  animalSpecies = signal<AnimalSpecies[]>([]);
  availableProducts = signal<Product[]>([]);
  medications = signal<ConsultationMedication[]>([]);

  clientSearchResults = signal<Client[]>([]);
  selectedClient      = signal<Client | null>(null);
  clientAnimals       = signal<Animal[]>([]);
  animalsLoading      = signal(false);
  showClientDropdown  = signal(false);
  showCreateClient    = signal(false);
  isCreatingClient    = signal(false);
  createClientError   = signal<string | null>(null);
  aiNotice            = signal<{ type: 'success' | 'error'; text: string } | null>(null);

  form = this.fb.group({
    client_search:     [''],
    total_amount:      [0 as number, [Validators.required, Validators.min(0)]],
    amount_paid:       [0 as number, [Validators.required, Validators.min(0)]],
    payment_method:    ['cash' as string, Validators.required],
    animal_id:         [null as number | null],
    animal_species:    ['' as string],
    animal_weight_kg:  [null as number | null],
    temperature_c:     [null as number | null],
    reason_visit:      ['' as string],
    clinical_exam:     ['' as string],
    diagnosis:         ['' as string],
    treatment_notes:   ['' as string],
  });

  createClientForm = this.fb.group({
    name:  ['', [Validators.required, Validators.minLength(2)]],
    phone: [''],
    email: ['', [Validators.email]],
  });

  private totalAmountSignal = toSignal(this.form.get('total_amount')!.valueChanges, { initialValue: 0 });
  private amountPaidSignal  = toSignal(this.form.get('amount_paid')!.valueChanges,  { initialValue: 0 });
  private animalIdSignal    = toSignal(this.form.get('animal_id')!.valueChanges, { initialValue: null as number | null });

  netAmount  = computed(() => Number(this.totalAmountSignal() ?? 0));
  amountPaid = computed(() => Number(this.amountPaidSignal() ?? 0));
  amountDue  = computed(() => Math.max(0, this.netAmount() - this.amountPaid()));
  isPartial  = computed(() => this.amountDue() > 0);
  useManualSpecies = computed(() => !this.animalIdSignal());

  aiContext = computed<ConsultationAiContext>(() => {
    const v = this.form.getRawValue();
    return {
      animal_species: v.animal_species || undefined,
      reason_visit: v.reason_visit || undefined,
      clinical_exam: v.clinical_exam || undefined,
      diagnosis: v.diagnosis || undefined,
      treatment_notes: v.treatment_notes || undefined,
    };
  });

  /** Mode édition : avertit si le nouveau montant corrige vers le bas un paiement existant */
  correctionWarning = computed(() => {
    const c = this.editingConsultation();
    if (!c || !this.isEditMode()) return null;
    const newTotal = Number(this.totalAmountSignal() ?? 0);
    if (newTotal < c.net_amount && c.amount_paid > 0) {
      return {
        newTotal,
        alreadyPaid: c.amount_paid,
        diff: c.amount_paid - newTotal,
      };
    }
    return null;
  });

  constructor() {
    // Quand on passe en mode édition, pré-remplir le formulaire
    effect(() => {
      const c = this.editingConsultation();
      if (!c) return;
      this.form.patchValue({
        total_amount:     c.total_amount,
        payment_method:   (c.payment_method as string) ?? 'cash',
        animal_id:        c.animal_id ?? null,
        animal_species:   c.animal_species ?? '',
        animal_weight_kg: c.animal_weight_kg ?? null,
        temperature_c:    c.temperature_c ?? null,
        reason_visit:     c.reason_visit ?? '',
        clinical_exam:    c.clinical_exam ?? '',
        diagnosis:        c.diagnosis ?? '',
        treatment_notes:  c.treatment_notes ?? '',
      });
      if (c.medications?.length) {
        this.medications.set(c.medications.map(m => ({ ...m })));
      } else {
        this.medications.set([]);
      }
      if (c.client) {
        this.selectedClient.set(c.client as unknown as Client);
        this.form.get('client_search')!.setValue(c.client.name, { emitEvent: false });
        this.loadClientAnimals(c.client.id);
      }
    });

    // Quand un animal est pré-fourni (depuis la fiche dossier clinique)
    effect(() => {
      const preset = this.presetAnimal();
      if (!preset || this.editingConsultation()) return;

      const client = (preset as any).client as Client | undefined;
      if (client) {
        this.selectedClient.set(client);
        this.form.get('client_search')!.setValue(client.name, { emitEvent: false });
        this.loadClientAnimals(client.id);
      }

      const speciesName = (preset as any).species_name || (preset as any).animal_species?.name || '';
      this.form.patchValue({
        animal_id: preset.id,
        animal_species: speciesName,
        animal_weight_kg: preset.weight_kg ?? null,
      });
    });
  }

  ngOnInit(): void {
    this.animalSpeciesService.getAll().subscribe(res => this.animalSpecies.set(res.data));
    this.productService.getAllForDropdown().subscribe({
      next: res => this.availableProducts.set(res.data ?? []),
      error: () => this.availableProducts.set([]),
    });
    this.form.get('client_search')!.valueChanges.pipe(
      debounceTime(300),
      distinctUntilChanged(),
      takeUntil(this.destroy$)
    ).subscribe(q => {
      if (q && q.length >= 2) this.searchClients(q);
      else {
        this.clientSearchResults.set([]);
        this.showClientDropdown.set(false);
      }
    });
    this.form.get('animal_id')!.valueChanges.pipe(takeUntil(this.destroy$)).subscribe(id => {
      if (!id) return;
      const animal = this.clientAnimals().find(a => a.id === Number(id));
      if (animal?.species_name) {
        this.form.patchValue({ animal_species: animal.species_name }, { emitEvent: false });
      }
      if (animal?.weight_kg != null && this.form.get('animal_weight_kg')!.value == null) {
        this.form.patchValue({ animal_weight_kg: animal.weight_kg }, { emitEvent: false });
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private searchClients(query: string): void {
    this.clientService.getAll(query).subscribe({
      next:  res => { this.clientSearchResults.set(res.data); this.showClientDropdown.set(res.data.length > 0); },
      error: ()  => this.clientSearchResults.set([]),
    });
  }

  private loadClientAnimals(clientId: number): void {
    this.animalsLoading.set(true);
    this.animalService.getForClient(clientId).subscribe({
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

  selectClient(client: Client): void {
    this.selectedClient.set(client);
    this.form.get('client_search')!.setValue(client.name, { emitEvent: false });
    this.showClientDropdown.set(false);
    this.showCreateClient.set(false);
    this.form.patchValue({ animal_id: null, animal_species: '' });
    this.loadClientAnimals(client.id);
  }

  clearClient(): void {
    this.selectedClient.set(null);
    this.form.get('client_search')!.setValue('', { emitEvent: false });
    this.clientSearchResults.set([]);
    this.clientAnimals.set([]);
    this.showCreateClient.set(false);
    this.form.patchValue({ animal_id: null, animal_species: '' });
  }

  setExactAmount(): void {
    this.form.patchValue({ amount_paid: Number(this.form.get('total_amount')?.value ?? 0) });
  }

  applyAiText(field: ConsultationAiField, text: string): void {
    this.form.patchValue({ [field]: text });
    this.aiNotice.set({ type: 'success', text: this.t.translate('clinic.consultations.form.ai_suggestion') });
  }

  onAiFailed(message: string): void {
    this.aiNotice.set({ type: 'error', text: message });
  }

  displayAnimalName(a: Animal): string {
    return animalDisplayName(a, this.t.translate.bind(this.t));
  }

  openCreateClient(): void {
    this.createClientForm.reset();
    this.createClientForm.patchValue({ name: this.form.get('client_search')!.value ?? '' });
    this.createClientError.set(null);
    this.showCreateClient.set(true);
    this.showClientDropdown.set(false);
  }

  cancelCreateClient(): void {
    this.showCreateClient.set(false);
    this.createClientForm.reset();
    this.createClientError.set(null);
  }

  saveNewClient(): void {
    if (this.createClientForm.invalid || this.isCreatingClient()) return;
    this.isCreatingClient.set(true);
    this.createClientError.set(null);
    const val = this.createClientForm.value;
    this.clientService.create({ name: val.name ?? '', phone: val.phone || undefined, email: val.email || undefined }).subscribe({
      next:  res => { this.selectClient(res.data); this.isCreatingClient.set(false); this.showCreateClient.set(false); this.createClientForm.reset(); },
      error: err => { this.createClientError.set(err.error?.message ?? err.error?.errors?.name?.[0] ?? this.t.translate('clinic.common.error_creation')); this.isCreatingClient.set(false); },
    });
  }

  submit(): void {
    this.errorMessage.set(null);
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }

    if (this.isEditMode()) {
      this.submitEdit();
    } else {
      this.submitCreate();
    }
  }

  addMedication(): void {
    this.medications.update(list => [
      ...list,
      {
        product_id: null,
        medication_name: '',
        quantity: 1,
        unit: '',
        dosage: '',
        route: '',
        frequency: '',
        duration: '',
        unit_price: 0,
        notes: '',
      },
    ]);
  }

  removeMedication(index: number): void {
    this.medications.update(list => list.filter((_, i) => i !== index));
  }

  onMedicationProductSelect(index: number, rawProductId: string | number | null): void {
    const productId = rawProductId ? Number(rawProductId) : null;
    const product = productId ? this.availableProducts().find(p => p.id === productId) : undefined;
    this.medications.update(list => list.map((item, i) => {
      if (i !== index) return item;
      if (!product) {
        return { ...item, product_id: null };
      }
      return {
        ...item,
        product_id: product.id,
        medication_name: product.name,
        unit: product.unit || item.unit || '',
        unit_price: Number(product.selling_price ?? 0),
      };
    }));
  }

  updateMedicationField<K extends keyof ConsultationMedication>(
    index: number,
    field: K,
    value: ConsultationMedication[K]
  ): void {
    this.medications.update(list => list.map((item, i) => (i === index ? { ...item, [field]: value } : item)));
  }

  private buildMedicationsPayload(): Record<string, unknown>[] {
    return this.medications()
      .filter(m => (m.medication_name ?? '').trim().length > 0 || m.product_id)
      .map(m => ({
        product_id: m.product_id ?? null,
        medication_name: (m.medication_name ?? '').trim(),
        quantity: Number(m.quantity) > 0 ? Number(m.quantity) : 1,
        unit: (m.unit ?? '').trim() || null,
        dosage: (m.dosage ?? '').trim() || null,
        route: (m.route ?? '').trim() || null,
        frequency: (m.frequency ?? '').trim() || null,
        duration: (m.duration ?? '').trim() || null,
        unit_price: Number(m.unit_price) >= 0 ? Number(m.unit_price) : 0,
        notes: (m.notes ?? '').trim() || null,
      }));
  }

  private buildMedicalPayload(v: ReturnType<typeof this.form.getRawValue>): Record<string, unknown> {
    return {
      animal_id:        v.animal_id ?? undefined,
      animal_species:   v.animal_species || undefined,
      animal_weight_kg: v.animal_weight_kg ?? undefined,
      temperature_c:    v.temperature_c ?? undefined,
      reason_visit:     v.reason_visit || undefined,
      clinical_exam:    v.clinical_exam || undefined,
      diagnosis:        v.diagnosis || undefined,
      treatment_notes:  v.treatment_notes || undefined,
      medications:      this.buildMedicationsPayload(),
    };
  }

  private submitCreate(): void {
    if (this.amountDue() > 0 && !this.selectedClient()) {
      this.errorMessage.set(this.t.translate('clinic.consultations.form.client_required_credit'));
      return;
    }
    const v = this.form.getRawValue();
    this.isSubmitting.set(true);
    this.consultationService.create({
      client_id:      this.selectedClient()?.id ?? undefined,
      total_amount:   Number(v.total_amount),
      amount_paid:    Number(v.amount_paid),
      payment_method: v.payment_method,
      ...this.buildMedicalPayload(v),
    }).subscribe({
      next:  (res) => { this.isSubmitting.set(false); this.saved.emit(res.data); },
      error: err => { this.isSubmitting.set(false); this.errorMessage.set(err.error?.message ?? this.t.translate('clinic.common.error_save')); },
    });
  }

  private submitEdit(): void {
    const c = this.editingConsultation()!;
    const v = this.form.getRawValue();
    const payload: Record<string, unknown> = {
      animal_id:        v.animal_id ?? null,
      animal_species:   v.animal_species || null,
      animal_weight_kg: v.animal_weight_kg ?? null,
      temperature_c:    v.temperature_c ?? null,
      reason_visit:     v.reason_visit || null,
      clinical_exam:    v.clinical_exam || null,
      diagnosis:        v.diagnosis || null,
      treatment_notes:  v.treatment_notes || null,
      medications:      this.buildMedicationsPayload(),
    };
    if (Number(v.total_amount) !== c.total_amount)   payload['total_amount']   = Number(v.total_amount);
    if (v.payment_method       !== c.payment_method) payload['payment_method'] = v.payment_method;
    if (this.selectedClient()?.id !== c.client?.id)  payload['client_id']      = this.selectedClient()?.id ?? null;

    this.isSubmitting.set(true);
    this.consultationService.update(c.id, payload).subscribe({
      next:  res => { this.isSubmitting.set(false); this.saved.emit(res.data); },
      error: err => { this.isSubmitting.set(false); this.errorMessage.set(err.error?.message ?? this.t.translate('clinic.consultations.form.update_error')); },
    });
  }
}
