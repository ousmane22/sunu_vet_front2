import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';

interface Feature {
  key: string;
  color: string;
  ring: string;
  icon: 'vaccination' | 'consultation' | 'stock' | 'pos' | 'clients' | 'reports';
}

@Component({
  selector: 'app-features',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './features.component.html',
  styleUrl: './features.component.scss',
})
export class FeaturesComponent {
  features: Feature[] = [
    {
      icon: 'vaccination',
      key: 'vaccination',
      color: 'bg-teal-100 text-teal-700',
      ring: 'ring-teal-100 group-hover:ring-teal-200',
    },
    {
      icon: 'consultation',
      key: 'consultation',
      color: 'bg-primary-100 text-primary-600',
      ring: 'ring-primary-100 group-hover:ring-primary-200',
    },
    {
      icon: 'stock',
      key: 'stock',
      color: 'bg-green-100 text-green-600',
      ring: 'ring-green-100 group-hover:ring-green-200',
    },
    {
      icon: 'pos',
      key: 'pos',
      color: 'bg-purple-100 text-purple-600',
      ring: 'ring-purple-100 group-hover:ring-purple-200',
    },
    {
      icon: 'clients',
      key: 'clients',
      color: 'bg-pink-100 text-pink-600',
      ring: 'ring-pink-100 group-hover:ring-pink-200',
    },
    {
      icon: 'reports',
      key: 'reports',
      color: 'bg-orange-100 text-orange-600',
      ring: 'ring-orange-100 group-hover:ring-orange-200',
    },
  ];

  delayClass(index: number): string {
    if (index === 0) return '';
    if (index <= 5) return `reveal-delay-${index}`;
    return 'reveal-delay-5';
  }
}
