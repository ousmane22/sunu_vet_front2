import { Component, inject, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from './language.service';

/** Sélecteur FR | EN. `tone="dark"` pour un fond sombre (hero, pied de page). */
@Component({
  selector: 'app-language-switcher',
  standalone: true,
  imports: [TranslocoPipe],
  template: `
    <div class="inline-flex rounded-lg p-0.5 text-xs font-bold" role="group" [attr.aria-label]="'shared.language.aria' | transloco"
      [class]="tone() === 'dark' ? 'bg-white/15' : 'bg-gray-100'">
      @for (l of i18n.langs; track l) {
        <button type="button" (click)="i18n.set(l)" [attr.aria-pressed]="i18n.lang() === l"
          class="px-2.5 py-1 rounded-md uppercase transition-colors"
          [class]="i18n.lang() === l
            ? (tone() === 'dark' ? 'bg-white text-black' : 'bg-white text-black shadow-sm')
            : (tone() === 'dark' ? 'text-white hover:bg-white/10' : 'text-black hover:bg-white/60')">
          {{ l }}
        </button>
      }
    </div>
  `,
})
export class LanguageSwitcherComponent {
  readonly i18n = inject(LanguageService);
  tone = input<'light' | 'dark'>('light');
}
