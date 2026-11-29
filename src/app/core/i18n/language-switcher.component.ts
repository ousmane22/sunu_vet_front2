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
          class="inline-flex items-center gap-1.5 px-2 py-1 rounded-md uppercase transition-colors"
          [class]="i18n.lang() === l
            ? (tone() === 'dark' ? 'bg-white text-black' : 'bg-white text-black shadow-sm')
            : (tone() === 'dark' ? 'text-white hover:bg-white/10' : 'text-black hover:bg-white/60')">
          @if (l === 'fr') {
            <!-- France : bleu, blanc, rouge -->
            <svg viewBox="0 0 30 20" class="w-5 h-[13px] rounded-[2px] ring-1 ring-black/15 shrink-0" aria-hidden="true">
              <rect width="10" height="20" fill="#0055A4" /><rect x="10" width="10" height="20" fill="#FFFFFF" /><rect x="20" width="10" height="20" fill="#EF4135" />
            </svg>
          } @else {
            <!-- Royaume-Uni : Union Jack -->
            <svg viewBox="0 0 60 30" class="w-5 h-[13px] rounded-[2px] ring-1 ring-black/15 shrink-0" aria-hidden="true">
              <clipPath id="sv-uk-clip"><rect width="60" height="30" /></clipPath>
              <g clip-path="url(#sv-uk-clip)">
                <rect width="60" height="30" fill="#012169" />
                <path d="M0,0 L60,30 M60,0 L0,30" stroke="#FFFFFF" stroke-width="6" />
                <path d="M0,0 L60,30 M60,0 L0,30" stroke="#C8102E" stroke-width="2" />
                <path d="M30,0 V30 M0,15 H60" stroke="#FFFFFF" stroke-width="10" />
                <path d="M30,0 V30 M0,15 H60" stroke="#C8102E" stroke-width="6" />
              </g>
            </svg>
          }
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
