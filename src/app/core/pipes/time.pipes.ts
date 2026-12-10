import { Pipe, PipeTransform, inject } from '@angular/core';

import { ClockService } from '../services/clock.service';

/**
 * "just now", "5 min ago", "3 h ago", "2 d ago", otherwise a short date.
 * Impure on purpose: it reads the clock's minute signal, so every "x min ago" on screen keeps itself up to date.
 */
@Pipe({ name: 'timeAgo', pure: false })
export class TimeAgoPipe implements PipeTransform {
  private readonly clock = inject(ClockService);

  transform(value: Date | string | null | undefined, emptyLabel = 'Never'): string {
    this.clock.minute(); // dependency only: re-evaluate once a minute
    if (!value) return emptyLabel;
    const date = typeof value === 'string' ? new Date(value) : value;
    const seconds = Math.round((Date.now() - date.getTime()) / 1000);

    if (seconds < 45) return 'just now';
    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} h ago`;
    const days = Math.round(hours / 24);
    if (days < 7) return `${days} d ago`;
    return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
  }
}

/** Seconds -> "58s", "1m 14s", "1h 05m". */
@Pipe({ name: 'duration' })
export class DurationPipe implements PipeTransform {
  transform(totalSeconds: number | null | undefined): string {
    if (!totalSeconds || totalSeconds < 0) return '—';
    const s = Math.round(totalSeconds);
    if (s < 60) return `${s}s`;
    const m = Math.floor(s / 60);
    if (m < 60) return `${m}m ${String(s % 60).padStart(2, '0')}s`;
    return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;
  }
}
