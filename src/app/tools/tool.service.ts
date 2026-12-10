import { Injectable, computed, effect, inject, signal } from '@angular/core';

import { AuditService } from '../core/auth/audit.service';
import { AuthService } from '../core/auth/auth.service';
import { ActivityEntry } from '../core/models/core.models';
import { ActivityService } from '../core/services/activity.service';
import { readJson, removeKey, writeJson } from '../core/services/storage';
import { UserService } from '../core/services/user.service';
import { ToolView } from './tool.model';
import { ToolLauncherService } from './tool-launcher.service';
import { TOOLS_CONFIG } from './tools.config';

const FAVORITES_KEY = 'ah.favorites';
const DEFAULT_FAVORITES = [1, 2, 4];

/**
 * Single source of truth for tools. Merges the static TOOLS_CONFIG registry with the user's favorites and the
 * real usage recorded in the Activity Log, and exposes everything as signals. No sample numbers: a tool nobody
 * has opened shows 0 launches and "Never".
 */
@Injectable({ providedIn: 'root' })
export class ToolService {
  private readonly launcher = inject(ToolLauncherService);
  private readonly activity = inject(ActivityService);
  private readonly auth = inject(AuthService);
  private readonly audit = inject(AuditService);
  private readonly profile = inject(UserService).profile;

  private readonly favoriteIds = signal<number[]>(readJson<number[]>(FAVORITES_KEY, DEFAULT_FAVORITES));

  /** Free-text search shared by the header search box, dashboard and catalog. */
  readonly search = signal('');
  readonly category = signal('All');

  /** Tools come from the in-memory registry, nothing is fetched: kept so the existing loading skeletons stay off. */
  readonly loading = computed(() => false);

  /**
   * The Activity Log entries the signed-in user is allowed to see, newest first: everybody's for Admins and
   * Managers, only their own for every other role. Live (updates the moment something is logged).
   */
  readonly visibleActivity = computed<ActivityEntry[]>(() => {
    const all = this.activity.entries();
    if (this.auth.canViewAllActivity()) return all;
    const me = this.profile().objectId;
    return me ? all.filter((e) => e.userId === me) : [];
  });

  /** Every tool with real numbers and user state. */
  readonly tools = computed<ToolView[]>(() => {
    const favorites = new Set(this.favoriteIds());
    const me = this.profile();
    const mine = (e: ActivityEntry) => (me.objectId ? e.userId === me.objectId : !e.userId && e.user === me.name);

    const usage = new Map<number, { launches: number; people: Set<string> }>();
    const lastOpenedByMe = new Map<number, number>();
    for (const e of this.visibleActivity()) {
      if (e.type !== 'launch' || e.toolId == null) continue;
      const agg = usage.get(e.toolId) ?? { launches: 0, people: new Set<string>() };
      agg.launches++;
      agg.people.add(e.userId ?? e.user);
      usage.set(e.toolId, agg);
      if (mine(e)) lastOpenedByMe.set(e.toolId, Math.max(lastOpenedByMe.get(e.toolId) ?? 0, Date.parse(e.at)));
    }

    // Role-based visibility: tools the signed-in user may not use are dropped here, so they vanish from every
    // list, filter and report (and getById() cannot find them).
    return TOOLS_CONFIG.filter((cfg) => this.auth.canAccessTool(cfg)).map((cfg) => {
      const used = usage.get(cfg.id);
      const last = lastOpenedByMe.get(cfg.id) ?? 0;
      return {
        ...cfg,
        launches: used?.launches ?? 0,
        users: used?.people.size ?? 0,
        lastUsed: last ? new Date(last) : null,
        isFavorite: favorites.has(cfg.id),
        launchable: cfg.status === 'active' || cfg.status === 'beta',
      } satisfies ToolView;
    });
  });

  readonly categories = computed(() => ['All', ...new Set(this.tools().map((t) => t.category))].sort((a, b) =>
    a === 'All' ? -1 : b === 'All' ? 1 : a.localeCompare(b),
  ));

  /** Predicate for the current search + category filters. */
  readonly matcher = computed(() => {
    const q = this.search().trim().toLowerCase();
    const cat = this.category();
    return (t: ToolView): boolean =>
      (cat === 'All' || t.category === cat) &&
      (!q ||
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        (t.tags ?? []).some((tag) => tag.toLowerCase().includes(q)));
  });

  readonly filtered = computed(() => this.tools().filter(this.matcher()));
  readonly favorites = computed(() => this.tools().filter((t) => t.isFavorite));
  readonly recent = computed(() =>
    this.tools()
      .filter((t) => t.lastUsed !== null)
      .sort((a, b) => b.lastUsed!.getTime() - a.lastUsed!.getTime()),
  );
  /** Favorites first, then the most opened launchable tools. */
  readonly quickAccess = computed(() =>
    this.tools()
      .filter((t) => t.launchable)
      .sort((a, b) => Number(b.isFavorite) - Number(a.isFavorite) || b.launches - a.launches)
      .slice(0, 6),
  );

  constructor() {
    removeKey('ah.recent'); // replaced by the Activity Log
    effect(() => writeJson(FAVORITES_KEY, this.favoriteIds()));
  }

  getById(id: number): ToolView | undefined {
    return this.tools().find((t) => t.id === id);
  }

  toggleFavorite(tool: ToolView): void {
    const adding = !tool.isFavorite;
    this.favoriteIds.update((ids) => (adding ? [...ids, tool.id] : ids.filter((id) => id !== tool.id)));
    this.activity.log('favorite', `${adding ? 'Added' : 'Removed'} ${tool.name} ${adding ? 'to' : 'from'} favorites`, tool.id);
  }

  /** Records the launch and opens the tool in a NEW browser tab (the dashboard stays where it is). */
  launch(tool: ToolView): void {
    if (!tool.launchable) return;
    this.track(tool);
    this.launcher.open(tool);
  }

  /** Records a launch in the Activity Log without opening anything: used by real `target="_blank"` links. */
  track(tool: ToolView): void {
    if (!tool.launchable) return;
    this.audit.toolLaunch(tool.name, tool.id);
  }

  /** The latest launches of one tool (what the signed-in user may see), newest first. */
  launchesFor(toolId: number): ActivityEntry[] {
    return this.visibleActivity().filter((e) => e.type === 'launch' && e.toolId === toolId);
  }

  clearFilters(): void {
    this.search.set('');
    this.category.set('All');
  }

  /** Resets favorites. (The Activity Log, which also holds recent launches, is cleared by the caller.) */
  resetUserData(): void {
    this.favoriteIds.set([...DEFAULT_FAVORITES]);
    removeKey(FAVORITES_KEY);
  }
}
