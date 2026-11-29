import { Pipe, PipeTransform, inject } from '@angular/core';
import { CurrencyService } from '../services/currency.service';

/** Symbole de la devise de la clinique (CFA, €, MAD…), pour les libellés de champs : `{{ '' | currencySymbol }}`. */
@Pipe({ name: 'currencySymbol', standalone: true, pure: false })
export class CurrencySymbolPipe implements PipeTransform {
    private readonly currency = inject(CurrencyService);

    // L'argument est ignoré : il permet seulement d'écrire `'' | currencySymbol` dans un gabarit.
    transform(_value?: unknown): string {
        return this.currency.currency().symbol;
    }
}
