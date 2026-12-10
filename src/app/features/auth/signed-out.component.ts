import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

import { AuthService, SignedOutReason } from '../../core/auth/auth.service';

const MESSAGES: Record<SignedOutReason, string> = {
  user: 'You have been signed out of Automation Hub.',
  timeout: 'You were signed out because of inactivity. Your work was not affected.',
  expired: 'Your session expired, so you were signed out for security.',
  'other-tab': 'You signed out in another browser tab.',
};

/**
 * Landing page after sign-out. It is deliberately public: sending the user straight back through sign-in would
 * log them in again immediately when the browser still holds the company Microsoft session.
 */
@Component({
  selector: 'app-signed-out',
  standalone: true,
  imports: [MatButtonModule, MatIconModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main class="wrap">
      <div class="card">
        <div class="icon ok"><mat-icon>logout</mat-icon></div>
        <h1>Signed out</h1>
        <p>{{ message }}</p>
        <div class="actions">
          <button mat-flat-button (click)="signIn()"><mat-icon>login</mat-icon>Sign in with Microsoft</button>
        </div>
      </div>
    </main>
  `,
  styleUrl: './auth-pages.scss',
})
export class SignedOutComponent {
  private readonly auth = inject(AuthService);
  protected readonly message = MESSAGES[this.auth.takeSignedOutReason()];

  protected signIn(): void {
    void this.auth.login('/dashboard');
  }
}
