import { Component, computed, input } from '@angular/core';

/** Drapeaux dessinés en SVG (les émojis de drapeaux ne s'affichent pas sous Windows). */
@Component({
  selector: 'app-flag',
  standalone: true,
  template: `
    <svg viewBox="0 0 30 20" class="rounded-[3px] ring-1 ring-black/10 shrink-0" [style.width.px]="width()" [style.height.px]="(width() * 2) / 3" role="img" [attr.aria-label]="code()">
      @switch (code()) {
        @case ('SN') {
          <rect width="10" height="20" fill="#00853F" /><rect x="10" width="10" height="20" fill="#FDEF42" /><rect x="20" width="10" height="20" fill="#E31B23" />
          <polygon [attr.points]="star(15, 10.5, 4)" fill="#00853F" />
        }
        @case ('CI') {
          <rect width="10" height="20" fill="#F77F00" /><rect x="10" width="10" height="20" fill="#FFFFFF" /><rect x="20" width="10" height="20" fill="#009E60" />
        }
        @case ('ML') {
          <rect width="10" height="20" fill="#14B53A" /><rect x="10" width="10" height="20" fill="#FCD116" /><rect x="20" width="10" height="20" fill="#CE1126" />
        }
        @case ('BF') {
          <rect width="30" height="10" fill="#EF2B2D" /><rect y="10" width="30" height="10" fill="#009E49" />
          <polygon [attr.points]="star(15, 10.5, 4.5)" fill="#FCD116" />
        }
        @case ('BJ') {
          <rect width="12" height="20" fill="#008751" /><rect x="12" width="18" height="10" fill="#FCD116" /><rect x="12" y="10" width="18" height="10" fill="#E8112D" />
        }
        @case ('TG') {
          <rect width="30" height="20" fill="#006A4E" />
          <rect y="4" width="30" height="4" fill="#FFCE00" /><rect y="12" width="30" height="4" fill="#FFCE00" />
          <rect width="12" height="12" fill="#D21034" /><polygon [attr.points]="star(6, 6.4, 3.4)" fill="#FFFFFF" />
        }
        @case ('NE') {
          <rect width="30" height="7" fill="#E05206" /><rect y="7" width="30" height="6" fill="#FFFFFF" /><rect y="13" width="30" height="7" fill="#0DB02B" />
          <circle cx="15" cy="10" r="2.6" fill="#E05206" />
        }
        @case ('GW') {
          <rect width="10" height="20" fill="#CE1126" /><rect x="10" width="20" height="10" fill="#FCD116" /><rect x="10" y="10" width="20" height="10" fill="#009E49" />
          <polygon [attr.points]="star(5, 10.5, 3.2)" fill="#000000" />
        }
        @default { <rect width="30" height="20" fill="#CBD5E1" /> }
      }
    </svg>
  `,
})
export class FlagComponent {
  code = input.required<string>();
  width = input(24);

  star(cx: number, cy: number, r: number): string {
    const pts: string[] = [];
    for (let i = 0; i < 10; i++) {
      const rad = i % 2 === 0 ? r : r * 0.4;
      const a = (Math.PI / 5) * i - Math.PI / 2;
      pts.push(`${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`);
    }
    return pts.join(' ');
  }
}

/** Pastille aux couleurs de chaque mode de paiement (pictogrammes, pas les logos officiels). */
@Component({
  selector: 'app-payment-method-icon',
  standalone: true,
  template: `
    <svg viewBox="0 0 40 40" class="shrink-0" [style.width.px]="size()" [style.height.px]="size()" aria-hidden="true">
      @switch (code()) {
        @case ('WAVE') {
          <rect width="40" height="40" rx="10" fill="#1DC8FF" />
          <path d="M7 17c3-4 6-4 9 0s6 4 9 0 6-4 8 0M7 25c3-4 6-4 9 0s6 4 9 0 6-4 8 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" />
        }
        @case ('ORANGE_MONEY') {
          <rect width="40" height="40" rx="10" fill="#FF7900" />
          <text x="20" y="26" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="15" font-weight="800" fill="#fff">OM</text>
        }
        @case ('MTN_MOMO') {
          <rect width="40" height="40" rx="10" fill="#FFCC00" />
          <text x="20" y="25" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="800" fill="#000">MTN</text>
        }
        @case ('MOOV_MONEY') {
          <rect width="40" height="40" rx="10" fill="#0A5CA8" />
          <text x="20" y="26" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="19" font-weight="800" fill="#fff">M</text>
          <circle cx="31" cy="9" r="3" fill="#F7941D" />
        }
        @case ('T_MONEY') {
          <rect width="40" height="40" rx="10" fill="#009A44" />
          <text x="20" y="26" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="19" font-weight="800" fill="#fff">T</text>
        }
        @case ('CARD') {
          <rect width="40" height="40" rx="10" fill="#111827" />
          <rect x="7" y="11" width="26" height="18" rx="3" fill="none" stroke="#fff" stroke-width="2.2" />
          <rect x="7" y="16" width="26" height="4" fill="#fff" />
          <rect x="10" y="23.5" width="8" height="2.2" rx="1" fill="#fff" />
        }
        @default {
          <rect width="40" height="40" rx="10" fill="#64748B" />
          <text x="20" y="26" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="800" fill="#fff">{{ initials() }}</text>
        }
      }
    </svg>
  `,
})
export class PaymentMethodIconComponent {
  code = input.required<string>();
  size = input(36);
  initials = computed(() => this.code().slice(0, 2).toUpperCase());
}
