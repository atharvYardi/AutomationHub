import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, delay, of } from 'rxjs';

import { NotificationSeed } from '../models/core.models';

/**
 * Serves the mock JSON in /public/mock with a short artificial latency so loading states are real.
 * Only the header notifications still come from here; Reports and the Activity Log use real recorded data
 * (see ActivityService). To go live, replace the URL below with your API endpoint.
 */
@Injectable({ providedIn: 'root' })
export class MockDataService {
  private readonly http = inject(HttpClient);

  getNotifications(): Observable<NotificationSeed[]> {
    return this.load<NotificationSeed[]>('notifications.json', []);
  }

  private load<T>(file: string, fallback: T): Observable<T> {
    return this.http.get<T>(`mock/${file}`).pipe(
      delay(300),
      catchError(() => of(fallback)),
    );
  }
}
