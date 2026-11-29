import { Component, inject, signal, OnInit, HostListener, computed } from '@angular/core';
import { persistSignal, persistControl } from '../../../../core/utils/view-state.util';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormControl } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { AnimalService } from '../../services/animal.service';
import { AnimalSpeciesService } from '../../services/animal-species.service';
import { AnimalFormModalComponent } from './components/animal-form-modal.component';
import type { Animal, AnimalSpecies } from '../../models';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';
import { animalDisplayName } from '../../utils/animal-display.util';
import { RefLabelPipe } from '../../../../core/pipes';

@Component({
  selector: 'app-animals-list',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink, TranslocoPipe, RefLabelPipe, AnimalFormModalComponent],
  templateUrl: './animals-list.component.html',
})
export class AnimalsListComponent implements OnInit {
  private animalService = inject(AnimalService);
  private speciesService = inject(AnimalSpeciesService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  animals = signal<Animal[]>([]);
  species = signal<AnimalSpecies[]>([]);
  selectedSpecies = persistSignal('animals.species', signal<string>('all'));
  isLoading = signal(true);
  searchControl = persistControl('animals.search', new FormControl('', { nonNullable: true }));
  showFormModal = signal(false);
  editingAnimal = signal<Animal | null>(null);
  openMenuId = signal<number | null>(null);

  totalCount = computed(() => this.animals().length);
  activeCount = computed(() => this.animals().filter(a => a.status === 'active').length);

  filteredAnimals = computed(() => {
    const list = this.animals();
    const spec = this.selectedSpecies();
    if (spec === 'all') return list;
    return list.filter(a => (a.species_name || '').toLowerCase() === spec.toLowerCase());
  });

  ngOnInit(): void {
    this.loadSpecies();
    this.loadAnimals();
    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => this.loadAnimals());
  }

  loadSpecies(): void {
    this.speciesService.getAll().subscribe({
      next: res => this.species.set(res.data),
      error: () => this.species.set([]),
    });
  }

  setSpeciesFilter(name: string): void {
    this.selectedSpecies.set(name);
  }

  getSpeciesEmoji(speciesName?: string | null): string {
    if (!speciesName) return '🐾';
    const s = speciesName.toLowerCase();
    if (s.includes('chien')) return '🐕';
    if (s.includes('chat')) return '🐈';
    if (s.includes('bovin') || s.includes('vache')) return '🐄';
    if (s.includes('ovin') || s.includes('mouton')) return '🐑';
    if (s.includes('caprin') || s.includes('chèvre')) return '🐐';
    if (s.includes('équin') || s.includes('cheval')) return '🐎';
    if (s.includes('âne')) return '🫏';
    if (s.includes('volaille') || s.includes('poule') || s.includes('coq')) return '🐓';
    if (s.includes('lapin')) return '🐇';
    if (s.includes('porc')) return '🐖';
    return '🐾';
  }

  statusLabel(status: string): string {
    const map: Record<string, string> = {
      active: 'clinic.common.status_active',
      deceased: 'clinic.common.status_deceased',
      transferred: 'clinic.common.status_transferred',
    };
    return map[status] ?? status;
  }

  statusClass(status: string): string {
    switch (status) {
      case 'active':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'deceased':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      case 'transferred':
        return 'bg-sky-100 text-sky-800 border-sky-200';
      default:
        return 'bg-gray-100 text-gray-600 border-gray-200';
    }
  }

  loadAnimals(): void {
    this.isLoading.set(true);
    this.animalService.getAll({ search: this.searchControl.value || undefined }).subscribe({
      next: (res) => {
        this.animals.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  @HostListener('document:click')
  closeMenu(): void {
    this.openMenuId.set(null);
  }

  toggleMenu(id: number, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.openMenuId.update((current) => (current === id ? null : id));
  }

  openCreate(): void {
    this.editingAnimal.set(null);
    this.showFormModal.set(true);
  }

  openEdit(a: Animal, event?: Event): void {
    event?.preventDefault();
    event?.stopPropagation();
    this.openMenuId.set(null);
    this.editingAnimal.set(a);
    this.showFormModal.set(true);
  }

  closeFormModal(): void {
    this.showFormModal.set(false);
    this.editingAnimal.set(null);
  }

  onAnimalSaved(animal: Animal): void {
    this.closeFormModal();
    const list = this.animals();
    const idx = list.findIndex((a) => a.id === animal.id);
    if (idx >= 0) {
      const next = [...list];
      next[idx] = animal;
      this.animals.set(next);
    } else {
      this.animals.set([animal, ...list]);
    }
  }

  async deleteAnimal(a: Animal, event: Event): Promise<void> {
    event.preventDefault();
    event.stopPropagation();
    this.openMenuId.set(null);
    const confirmed = await this.dialog.confirm(
      this.t.translate('clinic.animals.detail.delete_confirm', { name: animalDisplayName(a, this.t.translate.bind(this.t)) }),
      {
        title: this.t.translate('clinic.animals.detail.delete_confirm_title'),
        destructive: true,
        confirmText: this.t.translate('clinic.common.delete'),
      },
    );
    if (!confirmed) return;
    this.animalService.delete(a.id).subscribe({
      next: () => this.animals.set(this.animals().filter((x) => x.id !== a.id)),
    });
  }

  genderLabel(g: string): string {
    const map: Record<string, string> = {
      male: 'clinic.common.gender_male',
      female: 'clinic.common.gender_female',
      neutered_male: 'clinic.common.gender_neutered_male',
      spayed_female: 'clinic.common.gender_spayed_female',
      unknown: 'clinic.common.gender_unknown',
    };
    return map[g] ?? g;
  }

  displayName(a: Animal): string {
    return animalDisplayName(a, this.t.translate.bind(this.t));
  }
}
