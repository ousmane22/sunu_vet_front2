import { Pipe, PipeTransform, inject } from '@angular/core';
import { CurrencyService } from '../services/currency.service';
import { formatPrice as formatPriceUtil } from '../utils/format.util';

/**
 * Montant dans la devise de la clinique. Non pur : le résultat dépend de la devise active, qui est
 * chargée après l'affichage initial (le coût est négligeable : un simple format de nombre).
 */
@Pipe({ name: 'formatPrice', standalone: true, pure: false })
export class FormatPricePipe implements PipeTransform {
    private readonly currency = inject(CurrencyService);

    transform(value: number | null | undefined): string {
        this.currency.currency(); // lecture du signal : le pipe suit les changements de devise
        return formatPriceUtil(value);
    }
}
