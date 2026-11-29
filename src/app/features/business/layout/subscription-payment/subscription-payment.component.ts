import { getActiveLocale } from '../../../../core/utils/format.util';
import { Component, DestroyRef, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { Subscription, switchMap, timer } from 'rxjs';
import { CheckoutCountry, CheckoutMethods, SubscriptionCheckout, SubscriptionCheckoutService } from '../../services/subscription-checkout.service';
import { PhoneCountryInputComponent } from '../../../../shared/components/phone-country-input/phone-country-input.component';
import { FlagComponent, PaymentMethodIconComponent } from './payment-visuals.component';
import { formatAmountIn } from '../../../../core/utils/format.util';
import type { SubscriptionPlanProfile } from '../../models/business.model';

/**
 * Paiement d'un plan : choix du mode, numéro du payeur, puis suivi du statut jusqu'à confirmation.
 * L'abonnement n'est activé que par le serveur, une fois le paiement confirmé auprès de Paxity.
 */
@Component({
  selector: 'app-subscription-payment',
  standalone: true,
  imports: [CommonModule, FormsModule, FlagComponent, PaymentMethodIconComponent, PhoneCountryInputComponent, TranslocoPipe],
  template: `
    <div class="space-y-5">
      <div class="rounded-2xl bg-gray-50 border border-gray-200 p-4 flex items-center justify-between gap-3">
        <div>
          <p class="text-xs font-bold uppercase tracking-wider text-gray-500">{{ 'shell.payment.to_pay' | transloco }}</p>
          <p class="font-bold text-gray-900">{{ plan().name }}</p>
        </div>
        <p class="text-xl font-black text-gray-900 tabular-nums">{{ planPrice() }}</p>
      </div>
      @if (converted()) {
        <p class="-mt-2 text-sm text-gray-800 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
          {{ 'shell.payment.converted_before' | transloco }} <strong>{{ country()?.quote?.currency }}</strong>{{ 'shell.payment.converted_middle' | transloco }}
          {{ 'shell.payment.converted_debit' | transloco }} <strong>{{ payAmount() }}</strong> {{ 'shell.payment.converted_after' | transloco }}
        </p>
      }

      @if (loading()) {
        <p class="text-sm text-gray-700">{{ 'shell.payment.loading' | transloco }}</p>
      } @else if (!checkout()) {
        <div class="relative">
          <p id="pay-country-label" class="block text-sm font-semibold text-gray-900 mb-1">{{ 'shell.payment.step_country' | transloco }}</p>
          <button type="button" (click)="countryOpen.set(!countryOpen())" [disabled]="isStarting()"
            aria-haspopup="listbox" [attr.aria-expanded]="countryOpen()" aria-labelledby="pay-country-label"
            class="w-full flex items-center gap-3 rounded-xl border border-gray-300 bg-white px-4 py-3 text-left text-gray-900 hover:border-primary-400 focus:border-primary-600 focus:ring-1 focus:ring-primary-600">
            @if (country(); as c) {
              <app-flag [code]="c.code" [width]="28" />
              <span class="flex-1 font-semibold">{{ countryName(c) }}</span>
              <span class="text-sm text-gray-600 tabular-nums">{{ c.dial }}</span>
            }
            <svg class="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M19 9l-7 7-7-7"/></svg>
          </button>
          @if (countryOpen()) {
            <ul role="listbox" class="absolute z-10 mt-1 w-full max-h-64 overflow-auto rounded-xl border border-gray-200 bg-white shadow-xl py-1"
              (keydown.escape)="countryOpen.set(false)">
              @for (c of methods().countries; track c.code) {
                <li role="option" [attr.aria-selected]="c.code === countryCode()">
                  <button type="button" (click)="selectCountry(c.code); countryOpen.set(false)"
                    class="w-full flex items-center gap-3 px-4 py-2.5 text-left hover:bg-gray-50"
                    [class.bg-primary-50]="c.code === countryCode()">
                    <app-flag [code]="c.code" [width]="28" />
                    <span class="flex-1 font-medium text-gray-900">{{ countryName(c) }}</span>
                    <span class="text-sm text-gray-600 tabular-nums">{{ c.dial }}</span>
                  </button>
                </li>
              }
            </ul>
          }
        </div>

        <fieldset [disabled]="isStarting()">
          <legend class="text-sm font-semibold text-gray-900 mb-2">{{ 'shell.payment.step_method' | transloco }}</legend>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
            @for (m of country()?.methods ?? []; track m.code) {
              <button type="button" (click)="method.set(m.code)"
                class="flex items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left transition-colors"
                [class.border-primary-600]="method() === m.code" [class.bg-primary-50]="method() === m.code"
                [class.border-gray-200]="method() !== m.code" [class.hover:border-primary-300]="method() !== m.code">
                <app-payment-method-icon [code]="m.code" [size]="36" />
                <span class="flex-1 font-bold text-gray-900">{{ m.label }}</span>
                <span class="text-[11px] font-semibold text-gray-600 rounded-md bg-gray-100 px-1.5 py-0.5">{{ country()?.currency ?? plan().currency ?? 'XOF' }}</span>
              </button>
            }
          </div>
        </fieldset>

        <div>
          <p class="block text-sm font-semibold text-gray-900 mb-1">
            {{ (method() === 'CARD' ? 'shell.payment.step_phone_card' : 'shell.payment.step_phone_debit') | transloco }}
          </p>
          <app-phone-country-input [ngModel]="phone()" (ngModelChange)="phone.set($event)" (countryChange)="onPhoneCountry($event.dialCode)"
            [placeholder]="'shell.payment.phone_placeholder' | transloco"></app-phone-country-input>
          <p class="mt-1 text-xs text-gray-600">{{ 'shell.payment.phone_hint' | transloco }}</p>
        </div>

        @if (error()) {
          <p class="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700" role="alert">{{ error() }}</p>
        }

        <div class="flex flex-col-reverse sm:flex-row gap-3">
          <button type="button" (click)="cancelled.emit()" [disabled]="isStarting()"
            class="sm:flex-1 py-3 rounded-xl border border-gray-300 text-gray-900 font-semibold hover:bg-gray-50">{{ 'shell.payment.back' | transloco }}</button>
          <button type="button" (click)="start()" [disabled]="isStarting() || !method() || !phoneValid()"
            class="sm:flex-[2] py-3 rounded-xl bg-primary-600 hover:bg-primary-500 disabled:opacity-60 text-white font-bold">
            {{ isStarting() ? ('shell.payment.creating' | transloco) : ('shell.payment.pay' | transloco: { amount: payAmount() }) }}
          </button>
        </div>
      } @else {
        @switch (checkout()!.status) {
          @case ('paid') {
            <div class="text-center py-4" role="status">
              <div class="w-14 h-14 mx-auto mb-3 rounded-full bg-green-100 text-green-600 flex items-center justify-center text-2xl">✓</div>
              <p class="font-bold text-gray-900">{{ 'shell.payment.confirmed' | transloco }}</p>
              <p class="text-sm text-gray-600">{{ 'shell.payment.activated' | transloco }}</p>
            </div>
          }
          @case ('pending') {
            <div class="rounded-2xl border border-primary-200 bg-primary-50 p-4 space-y-3" role="status">
              <p class="font-bold text-primary-900 flex items-center gap-2">
                <svg class="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24" aria-hidden="true"><circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/><path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/></svg>
                {{ 'shell.payment.waiting' | transloco }}
              </p>
              <p class="text-sm font-semibold text-gray-900">{{ 'shell.payment.amount_to_pay' | transloco: { amount: checkoutAmount() } }}</p>
              @if (checkout()!.needs_review) {
                <p class="text-sm rounded-lg bg-amber-50 border border-amber-200 text-gray-900 px-3 py-2">
                  {{ 'shell.payment.needs_review' | transloco }}
                </p>
              }
              @if (checkout()!.instructions) {
                <p class="text-sm text-gray-900">{{ checkout()!.instructions }}</p>
              }
              @if (checkout()!.qr_code) {
                <div class="flex items-center gap-4">
                  <img [src]="'data:image/png;base64,' + checkout()!.qr_code" [attr.alt]="'shell.payment.qr_alt' | transloco" class="w-32 h-32 rounded-lg bg-white p-1 ring-1 ring-gray-200" />
                  <p class="text-xs text-gray-700">{{ 'shell.payment.qr_hint' | transloco }}</p>
                </div>
              }
              <div class="flex flex-wrap gap-2">
                @if (checkout()!.redirect_url) {
                  <a [href]="checkout()!.redirect_url" target="_blank" rel="noopener"
                    class="px-4 py-2 rounded-lg bg-primary-600 text-white font-semibold text-sm">{{ 'shell.payment.continue_secure' | transloco }}</a>
                }
                @if (checkout()!.deep_link) {
                  <a [href]="checkout()!.deep_link"
                    class="px-4 py-2 rounded-lg bg-primary-600 text-white font-semibold text-sm">{{ 'shell.payment.open_app' | transloco }}</a>
                }
              </div>
              <p class="text-xs text-gray-600">{{ 'shell.payment.auto_update' | transloco }}</p>
            </div>
            @if (error()) {
              <p class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-sm text-gray-900" role="alert">{{ error() }}</p>
            }
            <button type="button" (click)="reset()" class="w-full py-2.5 rounded-xl border border-gray-300 text-gray-900 font-semibold hover:bg-gray-50">{{ 'shell.payment.change_method' | transloco }}</button>
          }
          @default {
            <div class="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800" role="alert">
              {{ (checkout()!.status === 'expired' ? 'shell.payment.expired' : 'shell.payment.failed') | transloco }}
              {{ 'shell.payment.nothing_activated' | transloco }}
            </div>
            <button type="button" (click)="reset()" class="w-full py-3 rounded-xl bg-primary-600 text-white font-bold">{{ 'shell.payment.retry' | transloco }}</button>
          }
        }
      }
    </div>
  `,
})
export class SubscriptionPaymentComponent implements OnInit {
  private service = inject(SubscriptionCheckoutService);
  private t = inject(TranslocoService);
  private destroyRef = inject(DestroyRef);

  plan = input.required<SubscriptionPlanProfile>();
  paid = output<void>();
  cancelled = output<void>();

  /** Pays et modes de paiement pour CE plan (montant converti si la monnaie locale diffère). */
  /** Nom du pays dans la langue active (les noms renvoyés par l'API sont en français). */
  countryName(country: { code: string; name: string }): string {
    try {
      return new Intl.DisplayNames([getActiveLocale()], { type: 'region' }).of(country.code) ?? country.name;
    } catch {
      return country.name;
    }
  }

  methods = signal<CheckoutMethods>({ enabled: true, countries: [] });
  loading = signal(true);
  countryCode = signal<string>('');
  method = signal<string>('');
  phone = signal('');
  countryOpen = signal(false);
  planPrice = computed(() => formatAmountIn(this.plan().price, this.plan().currency));
  /** Montant réellement débité dans la devise du pays choisi. */
  payAmount = computed(() => {
    const q = this.country()?.quote;
    return q ? formatAmountIn(q.amount, q.currency) : this.planPrice();
  });
  /** Montant réellement demandé pour CE paiement (peut différer de l'aperçu si le taux a changé). */
  checkoutAmount = computed(() => {
    const c = this.checkout();
    return c ? formatAmountIn(c.amount, c.currency) : '';
  });
  private pollFailures = 0;
  converted = computed(() => !!this.country()?.quote?.converted);
  country = computed<CheckoutCountry | null>(() => this.methods().countries.find((c) => c.code === this.countryCode()) ?? null);
  isStarting = signal(false);
  error = signal<string | null>(null);
  checkout = signal<SubscriptionCheckout | null>(null);

  private poll?: Subscription;

  ngOnInit(): void {
    this.service.methods(this.plan().id).subscribe({
      next: (m) => {
        this.methods.set(m);
        this.loading.set(false);
        const list = m.countries;
        this.selectCountry((list.find((c) => c.code === 'SN') ?? list[0])?.code ?? '');
      },
      error: () => {
        this.loading.set(false);
        this.error.set(this.t.translate('shell.payment.err_methods'));
      },
    });
    this.destroyRef.onDestroy(() => this.poll?.unsubscribe());
  }

  /** Choisir le pays fixe les modes de paiement proposés et l'indicatif du numéro. */
  selectCountry(code: string): void {
    const previous = this.country();
    this.countryCode.set(code);
    const next = this.country();
    this.method.set(next?.methods[0]?.code ?? '');
    const typed = this.phone().replace(/[\s.-]/g, '');
    // On ne remplace le numéro que s'il est vide ou ne contient encore que l'indicatif précédent.
    if (!typed || typed === previous?.dial) this.phone.set(next?.dial ?? '');
  }

  /** Changer l'indicatif dans le champ téléphone aligne le pays de paiement quand il est pris en charge. */
  onPhoneCountry(dial: string): void {
    const match = this.methods().countries.find((c) => c.dial === dial);
    if (match && match.code !== this.countryCode()) {
      const typed = this.phone();
      this.selectCountry(match.code);
      this.phone.set(typed); // on garde ce que l'utilisateur a saisi
    }
  }

  phoneValid(): boolean {
    return /^\+\d{8,15}$/.test(this.phone().replace(/[\s.-]/g, ''));
  }

  start(): void {
    if (this.isStarting() || !this.phoneValid()) return;
    this.error.set(null);
    this.isStarting.set(true);
    this.service.start(this.plan().id, this.countryCode(), this.method(), this.phone().replace(/[\s.-]/g, '')).subscribe({
      next: (c) => {
        this.isStarting.set(false);
        this.checkout.set(c);
        this.watch(c);
      },
      error: (err) => {
        this.isStarting.set(false);
        const first = err.error?.errors ? Object.values<string[]>(err.error.errors)[0]?.[0] : null;
        this.error.set(first ?? err.error?.message ?? this.t.translate('shell.payment.err_create'));
      },
    });
  }

  reset(): void {
    this.poll?.unsubscribe();
    this.checkout.set(null);
    this.error.set(null);
  }

  /** Interroge notre API toutes les 4 s tant que le paiement est en attente. */
  private watch(c: SubscriptionCheckout): void {
    this.poll?.unsubscribe();
    if (c.status !== 'pending') return;
    this.pollFailures = 0;
    const giveUpAt = Date.now() + 25 * 60 * 1000; // au-delà de l'expiration, on cesse d'interroger
    this.poll = timer(4000, 4000)
      .pipe(switchMap(() => this.service.status(c.id)), takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (next) => {
          this.pollFailures = 0;
          this.checkout.set(next);
          if (next.status === 'pending' && Date.now() > giveUpAt) {
            this.poll?.unsubscribe();
            this.error.set(this.t.translate('shell.payment.err_no_confirmation'));
          }
          if (next.status !== 'pending') {
            this.poll?.unsubscribe();
            if (next.status === 'paid') this.paid.emit();
          }
        },
        error: () => {
          // Erreur passagère : on réessaie ; si elle persiste, on le dit au lieu de tourner sans fin.
          if (++this.pollFailures >= 5) {
            this.poll?.unsubscribe();
            this.error.set(this.t.translate('shell.payment.err_verify'));
          }
        },
      });
  }
}
