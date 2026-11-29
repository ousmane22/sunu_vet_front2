import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslocoPipe } from '@jsverse/transloco';
import { AppUpdateService } from '../../../core/services/app-update.service';

@Component({
  selector: 'app-update-banner',
  standalone: true,
  imports: [CommonModule, TranslocoPipe],
  templateUrl: './app-update-banner.component.html',
})
export class AppUpdateBannerComponent {
  readonly updateService = inject(AppUpdateService);
}
