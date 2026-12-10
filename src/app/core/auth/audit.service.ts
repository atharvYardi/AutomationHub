import { HttpClient } from '@angular/common/http';
import { ErrorHandler, Injectable, Injector, inject } from '@angular/core';

import { ActivityEntry, ActivityType } from '../models/core.models';
import { ActivityService } from '../services/activity.service';
import { AUTH_CONFIG } from './auth.config';

export interface AuditActor {
  name: string;
  id?: string | null;
}

/**
 * Security audit trail: sign-in / sign-out, tool access and launches, errors and permission failures.
 * Entries go to the Activity Log (this browser) and, when AUTH_CONFIG.api.baseUrl is set, are also POSTed
 * to `<baseUrl>/audit` for a tamper-resistant server-side copy (see docs/ENTRA_SETUP.md).
 */
@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly activity = inject(ActivityService);
  private readonly http = inject(HttpClient);

  login(detail: string, actor?: AuditActor): void {
    this.write('login', `Signed in${detail ? ` (${detail})` : ''}`, undefined, actor);
  }

  logout(reason: string): void {
    this.write('logout', `Signed out (${reason})`);
  }

  toolAccess(toolName: string, toolId: number): void {
    this.write('tool-access', `Accessed ${toolName}`, toolId);
  }

  toolLaunch(toolName: string, toolId: number): void {
    this.write('launch', `Opened ${toolName}`, toolId);
  }

  templateDownload(toolName: string, fileName: string, toolId?: number): void {
    this.write('system', `Downloaded ${fileName} (${toolName} template)`, toolId);
  }

  permissionDenied(message: string, actor?: AuditActor, toolId?: number): void {
    this.write('permission-denied', message, toolId, actor);
  }

  error(message: string, actor?: AuditActor): void {
    this.write('error', message.slice(0, 300), undefined, actor);
  }

  private write(type: ActivityType, message: string, toolId?: number, actor?: AuditActor): void {
    const entry = this.activity.log(type, message, toolId, actor);
    this.forward(entry);
  }

  private forward(entry: ActivityEntry): void {
    const base = AUTH_CONFIG.api.baseUrl;
    if (!base) return;
    this.http.post(`${base.replace(/\/$/, '')}/audit`, entry).subscribe({ error: () => undefined });
  }
}

/** Uncaught application errors end up in the audit log too (throttled so a render loop cannot flood it). */
@Injectable()
export class AuditErrorHandler implements ErrorHandler {
  private readonly injector = inject(Injector);
  private lastMessage = '';
  private lastAt = 0;

  handleError(error: unknown): void {
    console.error(error);
    try {
      const message = error instanceof Error ? error.message : String(error);
      const now = Date.now();
      if (message === this.lastMessage && now - this.lastAt < 5000) return;
      this.lastMessage = message;
      this.lastAt = now;
      this.injector.get(AuditService).error(`Unhandled error: ${message}`);
    } catch {
      /* auditing must never throw */
    }
  }
}
