import { Component, ElementRef, HostListener, computed, forwardRef, inject, input, signal, viewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { TranslocoPipe } from '@jsverse/transloco';
import { RestCountriesService, type PhoneCountry } from '../../../core/services/rest-countries.service';

/** Liste déroulante de pays avec recherche (accents ignorés, navigation au clavier). La valeur est le nom du pays. */
@Component({
  selector: 'app-country-select',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => CountrySelectComponent), multi: true }],
  template: `
    <div class="relative">
      <button #trigger type="button" (click)="toggle()" [disabled]="disabled()"
        class="w-full flex items-center justify-between gap-2 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-left text-gray-900 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 transition disabled:opacity-60"
        aria-haspopup="listbox" [attr.aria-expanded]="isOpen()">
        <span class="flex items-center gap-2 min-w-0">
          @if (selectedCountry(); as c) {
          <span class="text-lg leading-none" aria-hidden="true">{{ c.flag }}</span>
          <span class="truncate">{{ c.name }}</span>
          } @else if (value()) {
          <span class="truncate">{{ value() }}</span>
          } @else {
          <span class="text-gray-400">{{ placeholder() ?? ('shared.country_select.placeholder' | transloco) }}</span>
          }
        </span>
        <svg class="w-4 h-4 text-gray-500 shrink-0 transition-transform" [class.rotate-180]="isOpen()" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      @if (isOpen()) {
      <!-- Panneau en position fixe : il ne doit pas être rogné par une carte parente (overflow-hidden). -->
      <div class="fixed z-[100] rounded-xl border border-gray-200 bg-white shadow-xl overflow-hidden"
        [style.left.px]="panel().left" [style.width.px]="panel().width"
        [style.top.px]="panel().top" [style.bottom.px]="panel().bottom">
        <div class="p-2 border-b border-gray-100">
          <input #searchInput type="search" autocomplete="off" [placeholder]="'shared.country_select.search_placeholder' | transloco" [value]="query()"
            (input)="onQuery($any($event.target).value)" (keydown)="onKeydown($event)"
            class="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500"
            [attr.aria-label]="'shared.country_select.search_aria' | transloco" />
        </div>
        <ul class="max-h-60 overflow-y-auto py-1" role="listbox" [attr.aria-label]="'shared.country_select.list_aria' | transloco"
          [style.max-height.px]="panel().listMaxHeight">
          @for (c of filtered(); track c.code; let i = $index) {
          <li role="option" [attr.aria-selected]="c.name === value()">
            <button type="button" (click)="select(c)" (mouseenter)="activeIndex.set(i)"
              class="w-full flex items-center gap-3 px-3 py-2 text-left text-sm text-gray-900 transition-colors"
              [class.bg-primary-50]="i === activeIndex()" [class.font-semibold]="(c.rawName ?? c.name) === value()">
              <span class="text-lg leading-none" aria-hidden="true">{{ c.flag }}</span>
              <span class="flex-1 truncate">{{ c.name }}</span>
              @if ((c.rawName ?? c.name) === value()) {
              <svg class="w-4 h-4 text-primary-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7" /></svg>
              }
            </button>
          </li>
          } @empty {
          <li class="px-3 py-3 text-sm text-gray-700">{{ 'shared.country_select.empty' | transloco }}</li>
          }
        </ul>
      </div>
      }
    </div>
  `,
})
export class CountrySelectComponent implements ControlValueAccessor {
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly countries = signal<PhoneCountry[]>([]);
  private readonly searchInput = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  private readonly trigger = viewChild<ElementRef<HTMLButtonElement>>('trigger');

  /** Position du panneau (fixe) : sous le champ, ou au-dessus s'il manque de la place. */
  panel = signal<{ left: number; width: number; top: number | null; bottom: number | null; listMaxHeight: number }>({
    left: 0, width: 0, top: 0, bottom: null, listMaxHeight: 240,
  });
  private readonly closeOnScroll = (): void => this.close();

  placeholder = input<string | null>(null);

  value = signal('');
  disabled = signal(false);
  isOpen = signal(false);
  query = signal('');
  activeIndex = signal(0);

  selectedCountry = computed(() => this.countries().find((c) => c.rawName === this.value() || this.normalize(c.name) === this.normalize(this.value())) ?? null);

  filtered = computed(() => {
    const q = this.normalize(this.query());
    const list = this.countries();
    return q ? list.filter((c) => this.normalize(c.name).includes(q)) : list;
  });

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  constructor() {
    // Ordre alphabétique : avec la recherche, pas besoin de mettre un pays en tête.
    inject(RestCountriesService).getPhoneCountries('').subscribe((list) => this.countries.set(list));
  }

  toggle(): void {
    if (this.disabled()) return;
    if (this.isOpen()) {
      this.close();
      return;
    }
    this.query.set('');
    const index = this.filtered().findIndex((c) => c.rawName === this.value());
    this.activeIndex.set(Math.max(0, index));
    this.placePanel();
    this.isOpen.set(true);
    // Un défilement ou un redimensionnement referme le panneau (il ne suivrait plus le champ).
    window.addEventListener('scroll', this.closeOnScroll, true);
    window.addEventListener('resize', this.closeOnScroll);
    setTimeout(() => this.searchInput()?.nativeElement.focus(), 0);
  }

  onQuery(value: string): void {
    this.query.set(value);
    this.activeIndex.set(0);
  }

  onKeydown(event: KeyboardEvent): void {
    const last = this.filtered().length - 1;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.activeIndex.update((i) => Math.min(last, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.activeIndex.update((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const country = this.filtered()[this.activeIndex()];
      if (country) this.select(country);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }

  select(country: PhoneCountry): void {
    const saved = country.rawName ?? country.name;
    this.value.set(saved);
    this.onChange(saved);
    this.close();
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: Event): void {
    if (this.isOpen() && !this.host.nativeElement.contains(event.target as Node)) this.close();
  }

  private close(): void {
    this.isOpen.set(false);
    window.removeEventListener('scroll', this.closeOnScroll, true);
    window.removeEventListener('resize', this.closeOnScroll);
    this.onTouched();
  }

  private placePanel(): void {
    const rect = this.trigger()?.nativeElement.getBoundingClientRect();
    if (!rect) return;
    const searchBox = 56; // hauteur du champ de recherche + marges
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const openUp = below < 260 && above > below;
    const space = (openUp ? above : below) - searchBox;
    this.panel.set({
      left: rect.left,
      width: rect.width,
      top: openUp ? null : rect.bottom + 4,
      bottom: openUp ? window.innerHeight - rect.top + 4 : null,
      listMaxHeight: Math.max(120, Math.min(240, space)),
    });
  }

  private normalize(text: string): string {
    return (text ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  }

  // ControlValueAccessor
  writeValue(value: string | null): void {
    this.value.set(value ?? '');
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
  }
}
