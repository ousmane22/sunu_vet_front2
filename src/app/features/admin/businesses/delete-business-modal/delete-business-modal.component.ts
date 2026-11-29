import { Component, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { BusinessService } from '../../services/business.service';
import type { Business } from '../../models';

/** Confirmation de suppression d'une entreprise : le nom exact doit être retapé. */
@Component({
  selector: 'app-delete-business-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslocoPipe],
  templateUrl: './delete-business-modal.component.html',
})
export class DeleteBusinessModalComponent {
  private readonly businessService = inject(BusinessService);
  private readonly t = inject(TranslocoService);

  business = input.required<Business>();
  deleted = output<void>();
  cancelled = output<void>();

  typedName = signal('');
  isDeleting = signal(false);
  errorMessage = signal<string | null>(null);

  readonly nameMatches = computed(
    () => this.typedName().trim().toLowerCase() === (this.business().name ?? '').trim().toLowerCase(),
  );

  confirm(): void {
    if (!this.nameMatches() || this.isDeleting()) return;

    this.errorMessage.set(null);
    this.isDeleting.set(true);

    this.businessService.deleteBusiness(this.business().id, this.typedName()).subscribe({
      next: () => {
        this.isDeleting.set(false);
        this.deleted.emit();
      },
      error: (err) => {
        this.isDeleting.set(false);
        this.errorMessage.set(
          err?.error?.errors?.confirm_name?.[0] ?? err?.error?.message ?? this.t.translate('admin.delete_business.error'),
        );
      },
    });
  }

  cancel(): void {
    if (!this.isDeleting()) this.cancelled.emit();
  }
}
