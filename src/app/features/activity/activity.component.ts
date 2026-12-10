import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTableModule } from '@angular/material/table';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/auth/auth.service';
import { ActivityEntry, ActivityType } from '../../core/models/core.models';
import { TimeAgoPipe } from '../../core/pipes/time.pipes';
import { ActivityService } from '../../core/services/activity.service';
import { UserService } from '../../core/services/user.service';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { ToolLauncherService } from '../../tools/tool-launcher.service';
import { ToolService } from '../../tools/tool.service';

type TypeFilter = 'all' | ActivityType;

const TYPE_META: Record<ActivityType, { label: string; icon: string }> = {
  launch: { label: 'Launch', icon: 'rocket_launch' },
  'run-success': { label: 'Success', icon: 'check_circle' },
  'run-failed': { label: 'Failed', icon: 'error' },
  favorite: { label: 'Favorite', icon: 'star' },
  system: { label: 'System', icon: 'settings' },
  login: { label: 'Sign-in', icon: 'login' },
  logout: { label: 'Sign-out', icon: 'logout' },
  'tool-access': { label: 'Tool access', icon: 'visibility' },
  'permission-denied': { label: 'Denied', icon: 'gpp_bad' },
  error: { label: 'Error', icon: 'bug_report' },
};

@Component({
  selector: 'app-activity',
  standalone: true,
  imports: [
    DatePipe,
    MatButtonModule,
    MatChipsModule,
    MatIconModule,
    MatPaginatorModule,
    MatTableModule,
    MatTooltipModule,
    EmptyStateComponent,
    TimeAgoPipe,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './activity.component.html',
  styleUrl: './activity.component.scss',
})
export class ActivityComponent {
  protected readonly activity = inject(ActivityService);
  protected readonly tools = inject(ToolService);
  protected readonly launcher = inject(ToolLauncherService);
  private readonly auth = inject(AuthService);
  private readonly profile = inject(UserService).profile;
  private readonly snackBar = inject(MatSnackBar);

  /** Filter chips. Run results are left out until a connected tool reports them. */
  protected readonly types = (Object.keys(TYPE_META) as ActivityType[])
    .filter((value) => value !== 'run-success' && value !== 'run-failed')
    .map((value) => ({ value, ...TYPE_META[value] }));
  protected readonly meta: Record<string, { label: string; icon: string }> = TYPE_META;
  protected readonly columns: string[] = ['at', 'type', 'message', 'tool', 'user'];
  protected readonly typeFilter = signal<TypeFilter>('all');
  protected readonly query = signal('');
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);

  /** Admins and managers audit everybody; every other role only sees what they did themselves. */
  protected readonly scopedToMe = computed(() => !this.auth.canViewAllActivity());

  private readonly visibleEntries = this.tools.visibleActivity;
  protected readonly visibleCount = computed(() => this.visibleEntries().length);

  protected readonly filtered = computed(() => {
    const type = this.typeFilter();
    const q = this.query().trim().toLowerCase();
    return this.visibleEntries()
      .filter((e) => (type === 'all' || e.type === type) && (!q || e.message.toLowerCase().includes(q) || e.user.toLowerCase().includes(q)));
  });

  protected readonly page = computed(() => {
    const start = this.pageIndex() * this.pageSize();
    return this.filtered().slice(start, start + this.pageSize());
  });

  protected toolFor(entry: ActivityEntry) {
    return entry.toolId ? this.tools.getById(entry.toolId) : undefined;
  }

  protected setType(value: TypeFilter | null): void {
    this.typeFilter.set(value ?? 'all');
    this.pageIndex.set(0);
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.pageIndex.set(0);
  }

  protected onPage(event: PageEvent): void {
    this.pageIndex.set(event.pageIndex);
    this.pageSize.set(event.pageSize);
  }

  protected exportCsv(): void {
    const rows = this.filtered();
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const lines = [
      'Time,Type,Activity,Tool,User',
      ...rows.map((e) => [e.at, TYPE_META[e.type].label, e.message, this.toolFor(e)?.name ?? '', e.user].map(esc).join(',')),
    ];
    const blob = new Blob(['\ufeff' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `automation-hub-activity-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    this.snackBar.open(`Exported ${rows.length} entries`, 'OK', { duration: 3000 });
  }

  protected clearMine(): void {
    if (confirm('Remove your own activity from the log?')) {
      const me = this.profile();
      this.activity.clearFor({ objectId: me.objectId, name: me.name });
      this.pageIndex.set(0);
    }
  }
}
