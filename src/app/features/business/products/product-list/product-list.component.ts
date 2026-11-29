import { Component, inject, signal, computed, OnInit, viewChild } from '@angular/core';
import { persistSignal, persistControl } from '../../../../core/utils/view-state.util';
import { CommonModule } from '@angular/common';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { getActiveLocale } from '../../../../core/i18n/language.service';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { debounceTime, distinctUntilChanged } from 'rxjs';
import { ProductService } from '../../services/product.service';
import { AuthService } from '../../../auth/services/auth.service';
import { BusinessStrategyService } from '../../../../core/services/business-strategy.service';
import { FormatPricePipe, RefLabelPipe } from '../../../../core/pipes';
import type { Product, ProductStats } from '../../models';
import { ProductFormComponent, type ProductFormResult } from '../product-form/product-form.component';
import { StockAdjustmentModalComponent } from '../stock-adjustment-modal/stock-adjustment-modal.component';
import { AddFromCatalogueModalComponent } from '../add-from-catalogue-modal/add-from-catalogue-modal.component';
import { SunuDialogService } from '../../../../shared/services/sunu-dialog.service';

@Component({
  selector: 'app-product-list',
  standalone: true,
  imports: [CommonModule, TranslocoPipe, ReactiveFormsModule, FormatPricePipe, RefLabelPipe, ProductFormComponent, StockAdjustmentModalComponent, AddFromCatalogueModalComponent],
  templateUrl: './product-list.component.html',
})
export class ProductListComponent implements OnInit {
  private service = inject(ProductService);
  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private route = inject(ActivatedRoute);
  strategyService = inject(BusinessStrategyService);
  private dialog = inject(SunuDialogService);
  private t = inject(TranslocoService);

  can(perm: string): boolean {
    return this.authService.hasPermission(perm);
  }

  getCategoryName(product: Product): string {
    if (!product.category) return '—';
    if (typeof product.category === 'object') {
      return (product.category as any).name || '—';
    }
    return product.category;
  }

  products = signal<Product[]>([]);
  stats = signal<ProductStats | null>(null);
  isLoading = signal(true);
  currentPage = persistSignal('products.page', signal(1));
  lastPage = signal(1);
  total = signal(0);
  
  // États pour les modals
  showModal = signal(false);
  showAdjustmentModal = signal(false);
  showHistoryModal = signal(false);
  selectedProduct = signal<Product | undefined>(undefined);

  catalogueModal = viewChild(AddFromCatalogueModalComponent);
  searchControl = persistControl('products.search', this.fb.control(''));
  lowStockFilter = persistSignal('products.lowStock', signal(false));
  /** expired | expiring_soon | '' = aucun filtre */
  expiryFilter = persistSignal('products.expiry', signal<'expired' | 'expiring_soon' | ''>(''));

  hasActiveFilters = computed(() => {
    return !!(this.searchControl.value && this.searchControl.value.trim().length > 0) ||
      this.lowStockFilter() ||
      !!this.expiryFilter();
  });

  ngOnInit(): void {
    this.loadStats();

    // Liens depuis les notifications : /business/products?expiry=expired | expiring_soon, ?low_stock=1
    const initial = this.route.snapshot.queryParams;
    // Un lien de notification remplace les filtres mémorisés
    if (initial['expiry'] || initial['low_stock']) {
      this.expiryFilter.set('');
      this.lowStockFilter.set(false);
      this.currentPage.set(1);
    }
    if (initial['expiry'] === 'expired' || initial['expiry'] === 'expiring_soon') {
      this.expiryFilter.set(initial['expiry']);
    }
    if (initial['low_stock'] === '1') {
      this.lowStockFilter.set(true);
    }

    this.loadProducts();

    this.searchControl.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe(() => {
        this.currentPage.set(1);
        this.loadProducts();
      });

    this.route.queryParams.subscribe(params => {
      if (params['openCatalogue'] === 'true') {
        setTimeout(() => {
          this.openCatalogueModal();
        }, 300);
      }
    });
  }

  loadStats(): void {
    this.service.getStats().subscribe({
      next: (res) => this.stats.set(res.data),
    });
  }

  loadProducts(): void {
    this.isLoading.set(true);
    const expiry = this.expiryFilter();
    this.service
      .getAll({
        page: this.currentPage(),
        search: this.searchControl.value ?? '',
        low_stock: this.lowStockFilter(),
        expiry_filter: expiry || undefined,
        expiry_days: 30,
        sort_by: 'created_at',
        sort_order: 'desc',
      })
      .subscribe({
        next: (res) => {
          const list = Array.isArray(res?.data) ? res.data : [];
          this.products.set(list);
          const m = res?.meta;
          if (m) {
            this.lastPage.set(m.last_page);
            this.total.set(m.total);
          } else {
            this.lastPage.set(1);
            this.total.set(list.length);
          }
          this.isLoading.set(false);
        },
        error: () => this.isLoading.set(false),
      });
  }

  toggleLowStock(): void {
    this.lowStockFilter.update((v) => !v);
    this.currentPage.set(1);
    this.loadProducts();
  }

  setExpiryFilter(value: 'expired' | 'expiring_soon' | ''): void {
    this.expiryFilter.set(value);
    this.currentPage.set(1);
    this.loadProducts();
  }

  /** Statut expiration pour affichage alerte : expired | expiring_soon | null */
  getExpiryStatus(expiryDate?: string): 'expired' | 'expiring_soon' | null {
    if (!expiryDate) return null;
    const d = new Date(expiryDate);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    d.setHours(0, 0, 0, 0);
    if (d.getTime() <= today.getTime()) return 'expired';
    const in30 = new Date(today);
    in30.setDate(in30.getDate() + 30);
    if (d.getTime() <= in30.getTime()) return 'expiring_soon';
    return null;
  }

  formatExpiryDate(date?: string): string {
    if (!date) return '—';
    return new Date(date).toLocaleDateString(getActiveLocale(), { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  changePage(page: number): void {
    if (page >= 1 && page <= this.lastPage()) {
      this.currentPage.set(page);
      this.loadProducts();
    }
  }

  openCreateModal(): void {
    this.selectedProduct.set(undefined);
    this.showModal.set(true);
  }

  openCatalogueModal(): void {
    const modal = this.catalogueModal();
    if (modal) {
      modal.open((refresh) => {
        if (refresh) {
          this.loadProducts();
          this.loadStats();
        }
      });
    }
  }

  openEditModal(product: Product): void {
    this.selectedProduct.set(product);
    this.showModal.set(true);
  }

  closeModal(result: ProductFormResult): void {
    this.showModal.set(false);

    if (!result) {
      // Annulation — rien à faire
      this.selectedProduct.set(undefined);
      return;
    }

    const isEdit = !!this.selectedProduct();
    this.selectedProduct.set(undefined);

    if (isEdit) {
      // Mise à jour en place, zéro appel réseau
      this.products.update((list) =>
        list.map((p) => (p.id === result.id ? result : p))
      );
    } else {
      if (this.currentPage() === 1) {
        this.products.update((list) => [result, ...list]);
        this.total.update((t) => t + 1);
      } else {
        this.currentPage.set(1);
        this.loadProducts();
      }
    }

    // Stats (valeur en stock, etc.) doivent être recalculées côté serveur
    this.loadStats();
  }

  openAdjustmentModal(product: Product): void {
    this.selectedProduct.set(product);
    this.showAdjustmentModal.set(true);
  }

  closeAdjustmentModal(): void {
    this.showAdjustmentModal.set(false);
    this.selectedProduct.set(undefined);
  }

  onAdjustmentSaved(): void {
    this.loadProducts();
    this.loadStats();
  }

  openHistoryModal(product: Product): void {
    this.selectedProduct.set(product);
    this.showHistoryModal.set(true);
  }

  closeHistoryModal(): void {
    this.showHistoryModal.set(false);
    this.selectedProduct.set(undefined);
  }

  async deleteProduct(product: Product): Promise<void> {
    const confirmed = await this.dialog.confirm(this.t.translate('stock.products.list.delete_confirm', { name: product.name }), {
      title: this.t.translate('stock.products.list.delete_title'),
      destructive: true,
      confirmText: this.t.translate('stock.products.list.delete'),
    });
    if (!confirmed) return;

    this.service.delete(product.id).subscribe({
      next: () => {
        this.loadProducts();
        this.loadStats();
      },
      error: async () => {
        await this.dialog.alert(this.t.translate('stock.products.list.delete_error'), { type: 'danger', title: this.t.translate('stock.products.list.error_title') });
      },
    });
  }

  toggleStatus(product: Product): void {
    this.service.toggleStatus(product.id).subscribe({
      next: (res) => {
        this.products.update((list) =>
          list.map((m) => (m.id === product.id ? res.data : m))
        );
      },
    });
  }
}




