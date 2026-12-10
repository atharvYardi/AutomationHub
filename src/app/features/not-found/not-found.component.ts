import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, MatButtonModule, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ah-page">
      <app-empty-state icon="explore_off" title="Page not found" message="The page you are looking for does not exist or was moved.">
        <a mat-flat-button routerLink="/dashboard">Back to dashboard</a>
      </app-empty-state>
    </section>
  `,
})
export class NotFoundComponent {}
