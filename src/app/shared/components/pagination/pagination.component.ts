import { Component, input, output, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'app-pagination',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './pagination.component.html',
})
export class PaginationComponent {
  currentPage = input<number>(1);
  lastPage = input<number>(1);
  total = input<number>(0);
  perPage = input<number>(15);
  /** Libellé singulier de l'élément (déjà traduit par l'appelant) ; défaut : « élément ». */
  itemLabel = input<string | null>(null);
  filteredBy = input<string | null>(null);

  pageChange = output<number>();

  fromItem = computed(() => {
    if (this.total() <= 0) return 0;
    return (this.currentPage() - 1) * this.perPage() + 1;
  });

  toItem = computed(() => {
    return Math.min(this.currentPage() * this.perPage(), this.total());
  });

  pages = computed(() => {
    const totalPages = this.lastPage();
    const current = this.currentPage();
    const range: (number | string)[] = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) range.push(i);
    } else {
      range.push(1);
      if (current > 3) range.push('...');
      const start = Math.max(2, current - 1);
      const end = Math.min(totalPages - 1, current + 1);
      for (let i = start; i <= end; i++) range.push(i);
      if (current < totalPages - 2) range.push('...');
      range.push(totalPages);
    }
    return range;
  });

  onSelectPage(page: number | string): void {
    if (typeof page !== 'number') return;
    if (page >= 1 && page <= this.lastPage() && page !== this.currentPage()) {
      this.pageChange.emit(page);
    }
  }

  onPrev(): void {
    if (this.currentPage() > 1) {
      this.pageChange.emit(this.currentPage() - 1);
    }
  }

  onNext(): void {
    if (this.currentPage() < this.lastPage()) {
      this.pageChange.emit(this.currentPage() + 1);
    }
  }
}
