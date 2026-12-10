import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface BarDatum {
  label: string;
  success: number;
  failed: number;
}

/** Dependency-free stacked bar chart (success / failed) rendered as SVG. */
@Component({
  selector: 'app-bar-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="wrap">
      <svg [attr.viewBox]="'0 0 ' + width + ' ' + height" role="img" [attr.aria-label]="ariaLabel()">
        @for (t of ticks(); track t.value) {
          <line [attr.x1]="pad.l" [attr.x2]="width - pad.r" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
          <text [attr.x]="pad.l - 8" [attr.y]="t.y + 4" text-anchor="end" class="axis">{{ t.value }}</text>
        }
        @for (b of bars(); track b.label; let i = $index) {
          <g (mouseenter)="hover.set(i)" (mouseleave)="hover.set(-1)">
            <rect [attr.x]="b.x - 3" [attr.y]="pad.t" [attr.width]="b.w + 6" [attr.height]="height - pad.t - pad.b" class="hit" [class.on]="hover() === i" />
            <rect [attr.x]="b.x" [attr.y]="b.yFailed" [attr.width]="b.w" [attr.height]="b.hFailed" class="failed" rx="2" />
            <rect [attr.x]="b.x" [attr.y]="b.ySuccess" [attr.width]="b.w" [attr.height]="b.hSuccess" class="success" rx="2" />
            @if (b.showLabel) {
              <text [attr.x]="b.x + b.w / 2" [attr.y]="height - 8" text-anchor="middle" class="axis">{{ b.label }}</text>
            }
          </g>
        }
      </svg>
      @if (hovered(); as h) {
        <div class="tip">
          <strong>{{ h.label }}</strong>
          <span><i class="s"></i>{{ h.success }} {{ primaryLabel().toLowerCase() }}</span>
          <span><i class="f"></i>{{ h.failed }} {{ secondaryLabel().toLowerCase() }}</span>
        </div>
      }
      <div class="legend"><span><i class="s"></i>{{ primaryLabel() }}</span><span><i class="f"></i>{{ secondaryLabel() }}</span></div>
    </div>
  `,
  styles: `
    :host { display: block; }
    .wrap { position: relative; }
    svg { width: 100%; height: auto; display: block; }
    .grid { stroke: var(--ah-border); stroke-width: 1; }
    .axis { fill: var(--ah-muted); font-size: 11px; }
    .success { fill: #3b82f6; }
    .failed { fill: #ef4444; }
    .hit { fill: transparent; }
    .hit.on { fill: color-mix(in srgb, var(--ah-accent) 12%, transparent); }
    .tip {
      position: absolute; top: 4px; right: 4px; display: flex; flex-direction: column; gap: 2px;
      padding: 8px 12px; font-size: 12px; border-radius: 10px;
      background: var(--ah-surface-2); border: 1px solid var(--ah-border); box-shadow: var(--ah-shadow);
      pointer-events: none;
    }
    .legend { display: flex; gap: 16px; justify-content: center; margin-top: 6px; font-size: 12px; color: var(--ah-muted); }
    i { display: inline-block; width: 9px; height: 9px; border-radius: 3px; margin-right: 6px; }
    i.s { background: #3b82f6; }
    i.f { background: #ef4444; }
    .tip span { color: var(--ah-muted); }
  `,
})
export class BarChartComponent {
  readonly data = input.required<BarDatum[]>();
  /** Names of the two stacked series (default: succeeded / failed). */
  readonly primaryLabel = input('Succeeded');
  readonly secondaryLabel = input('Failed');
  readonly ariaLabel = input('Executions per day');

  protected readonly width = 720;
  protected readonly height = 260;
  protected readonly pad = { l: 36, r: 8, t: 10, b: 28 };
  protected readonly hover = signal(-1);

  private readonly max = computed(() => {
    const m = Math.max(1, ...this.data().map((d) => d.success + d.failed));
    return Math.ceil(m / 4) * 4; // multiple of 4 -> four whole-number grid steps, also for small real counts
  });

  protected readonly ticks = computed(() => {
    const max = this.max();
    const innerH = this.height - this.pad.t - this.pad.b;
    return [0, 0.25, 0.5, 0.75, 1].map((f) => ({ value: Math.round(max * f), y: this.pad.t + innerH - innerH * f }));
  });

  protected readonly bars = computed(() => {
    const data = this.data();
    const innerW = this.width - this.pad.l - this.pad.r;
    const innerH = this.height - this.pad.t - this.pad.b;
    const step = innerW / Math.max(1, data.length);
    const w = Math.max(4, Math.min(28, step * 0.62));
    const max = this.max();
    const every = Math.ceil(data.length / 10);

    return data.map((d, i) => {
      const hSuccess = (d.success / max) * innerH;
      const hFailed = (d.failed / max) * innerH;
      const ySuccess = this.pad.t + innerH - hSuccess;
      return {
        label: d.label,
        x: this.pad.l + i * step + (step - w) / 2,
        w,
        hSuccess,
        hFailed,
        ySuccess,
        yFailed: ySuccess - hFailed,
        showLabel: i % every === 0 || i === data.length - 1,
      };
    });
  });

  protected readonly hovered = computed(() => this.data()[this.hover()] ?? null);
}
