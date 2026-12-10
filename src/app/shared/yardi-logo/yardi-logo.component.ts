import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * White Yardi chevron mark (`public/yardi-header-mark.png`, full-resolution asset).
 * Intrinsic width/height match the PNG pixels; CSS only scales for the header row.
 */
@Component({
  selector: 'app-yardi-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <img
      class="yardi-logo"
      [src]="logoUrl"
      alt="Yardi"
      [width]="intrinsicWidth"
      [height]="intrinsicHeight"
      decoding="async"
    />
  `,
  styles: `
    :host {
      display: inline-flex;
      align-items: center;
      align-self: center;
      line-height: 0;
      flex-shrink: 0;
    }

    .yardi-logo {
      display: block;
      height: var(--yardi-logo-height, 38px);
      width: auto;
      object-fit: contain;
      object-position: center center;
    }
  `,
})
export class YardiLogoComponent {
  protected readonly logoUrl = 'yardi-header-mark.png';

  /** Native PNG size — browser uses this for sharp downscaling, not a resized file. */
  protected readonly intrinsicWidth = 177;
  protected readonly intrinsicHeight = 157;
}