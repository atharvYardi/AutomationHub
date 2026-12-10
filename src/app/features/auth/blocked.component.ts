import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService } from '../../core/auth/auth.service';
import { BLOCK_MESSAGES } from '../../core/auth/auth.models';

/** Full-page notice for accounts that signed in but are not allowed in (wrong tenant, guest, no role ...). */
@Component({
  selector: 'app-blocked',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="wrap">
      <div class="card" role="alert">
        <div class="icon"><mat-icon>gpp_bad</mat-icon></div>
        <h1>{{ copy().title }}</h1>
        <p>{{ copy().message }}</p>
        @if (auth.signInDetail(); as detail) {
          <p class="detail">{{ detail }}</p>
        }
        <div class="actions">
          @if (auth.mode === 'entra') {
            <button mat-flat-button (click)="auth.logout()"><mat-icon>logout</mat-icon>Sign out and use another account</button>
            <button mat-stroked-button (click)="retry()"><mat-icon>refresh</mat-icon>Try again</button>
          }
        </div>
      </div>
    </main>
  `,
  styleUrl: './auth-pages.scss',
})
export class BlockedComponent {
  protected readonly auth = inject(AuthService);
  protected readonly copy = computed(() => BLOCK_MESSAGES[this.auth.blockReason() ?? 'sign-in-failed']);

  protected retry(): void {
    // A full reload re-runs the sign-in from a clean state.
    window.location.assign('/');
  }
}
