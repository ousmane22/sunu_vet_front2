import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

export type LegalPageSlug = 'faq' | 'privacy' | 'terms';

interface LegalSection {
  /** Clé de la section : landing.legal.<slug>.sections.<key>.{title,p_<n>} */
  key: string;
  /** Numéros des paragraphes (p_1, p_2…). */
  paragraphs: number[];
}

interface LegalPageContent {
  slug: LegalPageSlug;
  sections: LegalSection[];
}

const LEGAL_CONTENT: Record<LegalPageSlug, LegalPageContent> = {
  faq: {
    slug: 'faq',
    sections: [
      { key: 'start', paragraphs: [1, 2] },
      { key: 'trial', paragraphs: [1] },
      { key: 'users', paragraphs: [1] },
      { key: 'security', paragraphs: [1] },
      { key: 'support', paragraphs: [1] },
    ],
  },
  privacy: {
    slug: 'privacy',
    sections: [
      { key: 'collected', paragraphs: [1] },
      { key: 'usage', paragraphs: [1] },
      { key: 'retention', paragraphs: [1] },
      { key: 'rights', paragraphs: [1] },
    ],
  },
  terms: {
    slug: 'terms',
    sections: [
      { key: 'purpose', paragraphs: [1] },
      { key: 'account', paragraphs: [1] },
      { key: 'liability', paragraphs: [1] },
      { key: 'termination', paragraphs: [1] },
    ],
  },
};

@Component({
  selector: 'app-legal-page',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslocoPipe],
  templateUrl: './legal-page.component.html',
})
export class LegalPageComponent {
  private route = inject(ActivatedRoute);

  content: LegalPageContent;

  constructor() {
    const slug = (this.route.snapshot.data['legalSlug'] ?? 'faq') as LegalPageSlug;
    this.content = LEGAL_CONTENT[slug] ?? LEGAL_CONTENT.faq;
  }
}
