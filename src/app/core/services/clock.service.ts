import { Injectable, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { map, timer } from 'rxjs';

/** Current date/time as a signal, ticking every second. */
@Injectable({ providedIn: 'root' })
export class ClockService {
  readonly now = toSignal(timer(0, 1000).pipe(map(() => new Date())), { initialValue: new Date() });

  /**
   * Changes once a minute. Read it in a view or computed that shows relative times ("5 min ago") or
   * "last N days" windows, so it refreshes by itself without re-rendering every second.
   */
  readonly minute = computed(() => Math.floor(this.now().getTime() / 60_000));
}
