import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LandingActionsService } from '../../services/landing-actions.service';
import { LandingDashboardPreviewComponent } from './landing-dashboard-preview.component';

@Component({
  selector: 'app-project-preview',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslocoPipe, LandingDashboardPreviewComponent],
  templateUrl: './project-preview.component.html',
})
export class ProjectPreviewComponent {
  actions = inject(LandingActionsService);
}
