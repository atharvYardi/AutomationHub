import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';

import { HUB_APP_VERSION, HUB_RELEASE_LABEL } from '../../core/hub-version';
import { ActivityService } from '../../core/services/activity.service';
import { SettingsService } from '../../core/services/settings.service';
import { ToolService } from '../../tools/tool.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule, MatSlideToggleModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './settings.component.html',
  styleUrl: './settings.component.scss',
})
export class SettingsComponent {
  protected readonly hubVersion = HUB_APP_VERSION;
  protected readonly hubRelease = HUB_RELEASE_LABEL;
  protected readonly settings = inject(SettingsService);
  private readonly tools = inject(ToolService);
  private readonly activity = inject(ActivityService);
  private readonly snackBar = inject(MatSnackBar);

  protected resetPreferences(): void {
    this.settings.reset();
    this.snackBar.open('Preferences restored to defaults', 'OK', { duration: 3000 });
  }

  protected resetUserData(): void {
    if (!confirm('Reset favorites and delete the activity (including recent tools) recorded in this browser?')) return;
    this.tools.resetUserData();
    this.activity.clearLocal();
    this.snackBar.open('Your local data was reset', 'OK', { duration: 3000 });
  }
}