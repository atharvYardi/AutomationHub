import { Injectable, NgZone, inject } from '@angular/core';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';

import { AUTH_CONFIG } from './auth.config';
import { AuthService } from './auth.service';

const ACTIVITY_KEY = 'ah.auth.lastActivity';
const TICK_MS = 15_000;
const WRITE_THROTTLE_MS = 5_000;
const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'scroll', 'wheel', 'touchstart', 'click'] as const;

/**
 * Idle timeout + proactive silent token refresh.
 *  - Any user activity (in any tab) resets the idle clock, which is kept in localStorage.
 *  - A warning is shown shortly before the idle limit; "Stay signed in" resets it.
 *  - Tokens are refreshed silently on an interval; if that needs user interaction the session ends.
 */
@Injectable({ providedIn: 'root' })
export class SessionTimeoutService {
  private readonly auth = inject(AuthService);
  private readonly zone = inject(NgZone);
  private readonly snackBar = inject(MatSnackBar);

  private timer: ReturnType<typeof setInterval> | null = null;
  private lastWrite = 0;
  private lastRefresh = Date.now();
  private warning: MatSnackBarRef<TextOnlySnackBar> | null = null;

  private readonly onActivity = (): void => {
    const now = Date.now();
    if (now - this.lastWrite < WRITE_THROTTLE_MS) return;
    this.touch(now);
  };

  start(): void {
    if (this.timer) return;
    this.touch(Date.now());
    this.lastRefresh = Date.now();

    // Listeners and the timer run outside Angular so mouse movement does not trigger change detection.
    this.zone.runOutsideAngular(() => {
      for (const name of ACTIVITY_EVENTS) window.addEventListener(name, this.onActivity, { passive: true });
      this.timer = setInterval(() => this.tick(), TICK_MS);
    });
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    for (const name of ACTIVITY_EVENTS) window.removeEventListener(name, this.onActivity);
    this.warning?.dismiss();
    this.warning = null;
  }

  private touch(now: number): void {
    this.lastWrite = now;
    try {
      localStorage.setItem(ACTIVITY_KEY, String(now));
    } catch {
      /* storage unavailable: in-memory clock only */
    }
    if (this.warning) {
      const ref = this.warning;
      this.warning = null;
      this.zone.run(() => ref.dismiss());
    }
  }

  private lastActivity(): number {
    const stored = Number(localStorage.getItem(ACTIVITY_KEY));
    return Number.isFinite(stored) && stored > 0 ? Math.max(stored, this.lastWrite) : this.lastWrite;
  }

  private tick(): void {
    const { idleTimeoutMinutes, warnBeforeMinutes, refreshIntervalMinutes } = AUTH_CONFIG.session;
    const now = Date.now();
    const idleMs = now - this.lastActivity();
    const limitMs = idleTimeoutMinutes * 60_000;
    const warnAtMs = limitMs - warnBeforeMinutes * 60_000;

    if (idleMs >= limitMs) {
      this.zone.run(() => void this.auth.endSession('timeout'));
      return;
    }

    if (idleMs >= warnAtMs && !this.warning) {
      const remainingMs = limitMs - idleMs;
      this.zone.run(() => {
        const minutes = Math.max(1, Math.ceil(remainingMs / 60_000));
        this.warning = this.snackBar.open(
          `You will be signed out in ${minutes} minute${minutes === 1 ? '' : 's'} because of inactivity.`,
          'Stay signed in',
          { duration: remainingMs },
        );
        const ref = this.warning;
        ref.onAction().subscribe(() => this.touch(Date.now()));
        ref.afterDismissed().subscribe(() => {
          if (this.warning === ref) this.warning = null;
        });
      });
    }

    if (now - this.lastRefresh >= refreshIntervalMinutes * 60_000) {
      this.lastRefresh = now;
      this.auth.refreshSession().catch(() => this.zone.run(() => void this.auth.endSession('expired')));
    }
  }
}
