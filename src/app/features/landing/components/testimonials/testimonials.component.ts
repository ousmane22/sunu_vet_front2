import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';

interface Testimonial {
  name: string;
  key: string;
  initials: string;
}

@Component({
  selector: 'app-testimonials',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './testimonials.component.html',
  styleUrl: './testimonials.component.scss',
})
export class TestimonialsComponent {
  testimonials: Testimonial[] = [
    {
      name: 'Dr. Mansour Diallo',
      key: 't1',
      initials: 'MD',
    },
    {
      name: 'Dr. Fallou Hann',
      key: 't2',
      initials: 'FH',
    },
    {
      name: 'Touba Fall Vet',
      key: 't3',
      initials: 'TF',
    },
  ];
}
