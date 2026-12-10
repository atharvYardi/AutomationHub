import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';

import { AppNotification } from '../models/core.models';
import { MockDataService } from './mock-data.service';
import { readJson, writeJson } from './storage';

const KEY = 'ah.notifications.read';

@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly loadedAt = Date.now();
  private readonly seed = toSignal(inject(MockDataService).getNotifications(), { initialValue: [] });
  private readonly readIds = signal<string[]>(readJson<string[]>(KEY, []));

  readonly items = computed<AppNotification[]>(() => {
    const read = new Set(this.readIds());
    return this.seed().map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      message: n.message,
      toolId: n.toolId,
      at: new Date(this.loadedAt - n.minutesAgo * 60_000),
      read: n.read || read.has(n.id),
    }));
  });

  readonly unreadCount = computed(() => this.items().filter((n) => !n.read).length);

  constructor() {
    effect(() => writeJson(KEY, this.readIds()));
  }

  markRead(id: string): void {
    this.readIds.update((ids) => (ids.includes(id) ? ids : [...ids, id]));
  }

  markAllRead(): void {
    this.readIds.set(this.items().map((n) => n.id));
  }
}
