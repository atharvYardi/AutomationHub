import { Injectable, NgZone, computed, inject, signal } from '@angular/core';

import { ActivityEntry, ActivityType } from '../models/core.models';
import { readJson, removeKey, writeJson } from './storage';
import { UserService } from './user.service';

const KEY = 'ah.activity';
const MAX_ENTRIES = 5000;

/** Entry types only a connected tool can report. Older builds recorded simulated ones here: they are dropped. */
const SIMULATED_TYPES: ActivityType[] = ['run-success', 'run-failed'];

/**
 * The audit trail. Every entry is something that really happened (sign-in, tool opened, favorite changed,
 * template downloaded, error ...). There is no sample history.
 *
 * Live: a new entry shows up immediately on every screen, and entries written in another browser tab of the
 * hub (for example a tool opened in its own tab) arrive through the browser's `storage` event.
 * Persistence is the browser's localStorage. To keep one shared copy for all users, set AUTH_CONFIG.api.baseUrl:
 * AuditService then also POSTs every entry to `<baseUrl>/audit`.
 */
@Injectable({ providedIn: 'root' })
export class ActivityService {
  private readonly user = inject(UserService);
  private readonly zone = inject(NgZone);

  private readonly stored = signal<ActivityEntry[]>(this.readStored());

  /** Newest first. */
  readonly entries = computed<ActivityEntry[]>(() => [...this.stored()].sort((a, b) => b.at.localeCompare(a.at)));

  constructor() {
    removeKey('ah.runs'); // simulated run history from earlier builds
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (event) => {
        if (event.key === KEY || event.key === null) this.zone.run(() => this.stored.set(this.readStored()));
      });
    }
  }

  /**
   * Appends an entry. `actor` overrides the current user, for events that happen before / without a session
   * (failed sign-in, blocked account). Written to storage immediately so entries logged right before a
   * redirect (sign-out) are not lost, and merged with what other tabs wrote meanwhile.
   */
  log(type: ActivityType, message: string, toolId?: number, actor?: { name: string; id?: string | null }): ActivityEntry {
    const profile = this.user.profile();
    const entry: ActivityEntry = {
      // randomUUID() only exists in secure contexts (https / localhost); fall back for plain-http intranet hosting.
      id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
      type,
      message,
      toolId,
      user: actor?.name ?? profile.name,
      userId: (actor ? actor.id : profile.objectId) ?? undefined,
      at: new Date().toISOString(),
    };
    const next = [entry, ...this.readStored()].slice(0, MAX_ENTRIES);
    writeJson(KEY, next);
    this.stored.set(next);
    return entry;
  }

  /** Removes the entries of one person (the "Clear mine" button). */
  clearFor(owner: { objectId: string | null; name: string }): void {
    const mine = (e: ActivityEntry) => (owner.objectId ? e.userId === owner.objectId : !e.userId && e.user === owner.name);
    const next = this.readStored().filter((e) => !mine(e));
    writeJson(KEY, next);
    this.stored.set(next);
  }

  /** Removes everything recorded in this browser. */
  clearLocal(): void {
    removeKey(KEY);
    this.stored.set([]);
  }

  private readStored(): ActivityEntry[] {
    const list = readJson<ActivityEntry[]>(KEY, []);
    return Array.isArray(list) ? list.filter((e) => e && !SIMULATED_TYPES.includes(e.type)) : [];
  }
}
