import { Injectable, computed, effect, signal } from '@angular/core';

import { readJson, writeJson } from './storage';

export type ThemeMode = 'dark' | 'light';
export type CardView = 'cards' | 'tiles';

export interface AppSettings {
  theme: ThemeMode;
  sidebarCollapsed: boolean;
  view: CardView;
  showClock: boolean;
  notifications: boolean;
}

const KEY = 'ah.settings';
const DEFAULTS: AppSettings = {
  theme: 'light',
  sidebarCollapsed: false,
  view: 'cards',
  showClock: true,
  notifications: true,
};

/** User preferences, persisted to localStorage. Also applies the theme to <html>. */
@Injectable({ providedIn: 'root' })
export class SettingsService {
  private readonly state = signal<AppSettings>({ ...DEFAULTS, ...readJson<Partial<AppSettings>>(KEY, {}) });

  readonly theme = computed(() => this.state().theme);
  readonly isDark = computed(() => this.state().theme === 'dark');
  readonly sidebarCollapsed = computed(() => this.state().sidebarCollapsed);
  readonly view = computed(() => this.state().view);
  readonly showClock = computed(() => this.state().showClock);
  readonly notifications = computed(() => this.state().notifications);

  constructor() {
    effect(() => {
      const s = this.state();
      writeJson(KEY, s);
      const root = document.documentElement;
      root.setAttribute('data-theme', s.theme);
      root.setAttribute('data-bs-theme', s.theme);
    });
  }

  update(patch: Partial<AppSettings>): void {
    this.state.update((s) => ({ ...s, ...patch }));
  }

  toggleTheme(): void {
    this.update({ theme: this.isDark() ? 'light' : 'dark' });
  }

  toggleSidebar(): void {
    this.update({ sidebarCollapsed: !this.sidebarCollapsed() });
  }

  reset(): void {
    this.state.set({ ...DEFAULTS });
  }
}
