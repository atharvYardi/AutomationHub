import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';

import { AuthService } from '../../core/auth/auth.service';
import { ActivityEntry } from '../../core/models/core.models';
import { TimeAgoPipe } from '../../core/pipes/time.pipes';
import { ClockService } from '../../core/services/clock.service';
import { BarChartComponent, BarDatum } from '../../shared/charts/bar-chart.component';
import { DonutChartComponent, DonutSlice } from '../../shared/charts/donut-chart.component';
import { KpiCardComponent } from '../../shared/kpi-card/kpi-card.component';
import { StatusChipComponent } from '../../shared/status-chip/status-chip.component';
import { ToolView } from '../../tools/tool.model';
import { ToolLauncherService } from '../../tools/tool-launcher.service';
import { ToolService } from '../../tools/tool.service';

const PALETTE = ['#3b82f6', '#8b5cf6', '#22c55e', '#f59e0b', '#ec4899', '#06b6d4', '#ef4444', '#84cc16'];
const DAY_MS = 86_400_000;
/** Entries that count as a problem in the "Issues" numbers. */
const ISSUE_TYPES = new Set(['error', 'permission-denied', 'run-failed']);

type SortKey = 'name' | 'category' | 'status' | 'launches' | 'users' | 'lastOpened';

interface ToolRow {
  tool: ToolView;
  launches: number;
  users: number;
  lastOpened: Date | null;
}

/**
 * Reports. Everything here is counted from the Activity Log, i.e. from what really happened in the hub:
 * tool launches, sign-ins, errors and denied access. Nothing is sample data, and the page updates live as new
 * activity is recorded (also from other browser tabs). Admins and Managers see everybody's activity, every
 * other role sees their own.
 */
@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [
    DecimalPipe,
    MatChipsModule,
    MatIconModule,
    MatSortModule,
    MatTableModule,
    MatTooltipModule,
    BarChartComponent,
    DonutChartComponent,
    KpiCardComponent,
    StatusChipComponent,
    TimeAgoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reports.component.html',
  styleUrl: './reports.component.scss',
})
export class ReportsComponent {
  protected readonly tools = inject(ToolService);
  protected readonly launcher = inject(ToolLauncherService);
  private readonly auth = inject(AuthService);
  private readonly clock = inject(ClockService);

  protected readonly ranges = [7, 14, 30] as const;
  protected readonly range = signal<number>(14);
  protected readonly sort = signal<Sort>({ active: 'launches', direction: 'desc' });
  protected readonly columns: string[] = ['name', 'category', 'status', 'launches', 'users', 'lastOpened'];

  protected readonly scopedToMe = computed(() => !this.auth.canViewAllActivity());

  /** First moment of the selected window (midnight, `range` days back including today). */
  private readonly since = computed(() => {
    this.clock.minute(); // moves the window on at midnight without a reload
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.getTime() - (this.range() - 1) * DAY_MS;
  });

  /** Activity inside the selected window. */
  private readonly entries = computed<ActivityEntry[]>(() => {
    const since = this.since();
    return this.tools.visibleActivity().filter((e) => Date.parse(e.at) >= since);
  });

  private readonly launches = computed(() => this.entries().filter((e) => e.type === 'launch'));

  /** One bar per day: launches, and issues (errors / denied access) on top. */
  protected readonly series = computed<BarDatum[]>(() => {
    const perDay = new Map<string, { launches: number; issues: number }>();
    for (const e of this.entries()) {
      const isLaunch = e.type === 'launch';
      if (!isLaunch && !ISSUE_TYPES.has(e.type)) continue;
      const key = new Date(e.at).toDateString();
      const agg = perDay.get(key) ?? { launches: 0, issues: 0 };
      if (isLaunch) agg.launches++;
      else agg.issues++;
      perDay.set(key, agg);
    }
    const days = this.range();
    return Array.from({ length: days }, (_, i) => {
      const date = new Date(this.since() + i * DAY_MS);
      const agg = perDay.get(date.toDateString());
      return {
        label: date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
        success: agg?.launches ?? 0,
        failed: agg?.issues ?? 0,
      };
    });
  });

  protected readonly totals = computed(() => {
    const launches = this.launches();
    const people = new Set<string>();
    for (const e of this.entries()) {
      if ((e.type === 'launch' || e.type === 'login') && e.user !== 'Unknown user') people.add(e.userId ?? e.user);
    }
    return {
      launches: launches.length,
      people: people.size,
      toolsUsed: new Set(launches.map((e) => e.toolId)).size,
      issues: this.entries().filter((e) => ISSUE_TYPES.has(e.type)).length,
      events: this.entries().length,
    };
  });

  protected readonly byCategory = computed<DonutSlice[]>(() => {
    const category = new Map(this.tools.tools().map((t) => [t.id, t.category]));
    const counts = new Map<string, number>();
    for (const e of this.launches()) {
      const c = e.toolId != null ? category.get(e.toolId) : undefined;
      if (c) counts.set(c, (counts.get(c) ?? 0) + 1);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([label, value], i) => ({ label, value, color: PALETTE[i % PALETTE.length] }));
  });

  private readonly toolRows = computed<ToolRow[]>(() => {
    const perTool = new Map<number, { launches: number; people: Set<string>; last: number }>();
    for (const e of this.launches()) {
      if (e.toolId == null) continue;
      const agg = perTool.get(e.toolId) ?? { launches: 0, people: new Set<string>(), last: 0 };
      agg.launches++;
      agg.people.add(e.userId ?? e.user);
      agg.last = Math.max(agg.last, Date.parse(e.at));
      perTool.set(e.toolId, agg);
    }
    return this.tools.tools().map((tool) => {
      const agg = perTool.get(tool.id);
      return { tool, launches: agg?.launches ?? 0, users: agg?.people.size ?? 0, lastOpened: agg?.last ? new Date(agg.last) : null };
    });
  });

  protected readonly rows = computed(() => {
    const { active, direction } = this.sort();
    const data = [...this.toolRows()];
    if (!direction) return data;
    const dir = direction === 'asc' ? 1 : -1;
    return data.sort((a, b) => {
      const va = this.sortValue(a, active as SortKey);
      const vb = this.sortValue(b, active as SortKey);
      return (va < vb ? -1 : va > vb ? 1 : 0) * dir;
    });
  });

  private sortValue(r: ToolRow, key: SortKey): string | number {
    switch (key) {
      case 'name':
        return r.tool.name.toLowerCase();
      case 'category':
        return r.tool.category.toLowerCase();
      case 'status':
        return r.tool.status;
      case 'lastOpened':
        return r.lastOpened?.getTime() ?? 0;
      default:
        return r[key];
    }
  }
}
