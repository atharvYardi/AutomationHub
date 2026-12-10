import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../core/auth/auth.service';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

/** Shown inside the app shell when a signed-in user opens something their role does not allow. */
@Component({
  selector: 'app-access-denied',
  standalone: true,
  imports: [RouterLink, MatButtonModule, EmptyStateComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ah-page">
      <app-empty-state
        icon="gpp_bad"
        title="You don't have access to this"
        [message]="'Your role (' + (auth.role() ?? 'none') + ') does not allow opening ' + (from() || 'this page') + '. Ask an administrator if you need access.'"
      >
        <a mat-flat-button routerLink="/dashboard">Back to dashboard</a>
      </app-empty-state>
    </section>
  `,
})
export class AccessDeniedComponent {
  protected readonly auth = inject(AuthService);
  /** Bound from the `?from=` query parameter (component input binding). */
  readonly from = input<string>('');
}
