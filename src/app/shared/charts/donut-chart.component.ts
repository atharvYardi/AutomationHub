import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

export interface DonutSlice {
  label: string;
  value: number;
  color: string;
}

/** Dependency-free donut chart with legend, rendered as SVG. */
@Component({
  selector: 'app-donut-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="donut">
      <svg viewBox="0 0 160 160" role="img" aria-label="Distribution">
        <circle cx="80" cy="80" [attr.r]="r" class="track" />
        @for (a of arcs(); track a.label; let i = $index) {
          <circle
            cx="80" cy="80" [attr.r]="r" class="arc" [class.dim]="active() !== -1 && active() !== i"
            [attr.stroke]="a.color" [attr.stroke-dasharray]="a.dash" [attr.stroke-dashoffset]="a.offset"
            transform="rotate(-90 80 80)"
            (mouseenter)="active.set(i)" (mouseleave)="active.set(-1)" />
        }
        <text x="80" y="78" text-anchor="middle" class="big">{{ centerValue() }}</text>
        <text x="80" y="96" text-anchor="middle" class="small">{{ centerLabel() }}</text>
      </svg>
      <ul>
        @for (s of slices(); track s.label; let i = $index) {
          <li [class.on]="active() === i" (mouseenter)="active.set(i)" (mouseleave)="active.set(-1)">
            <i [style.background]="s.color"></i>
            <span class="name">{{ s.label }}</span>
            <span class="num">{{ s.value }}</span>
          </li>
        }
      </ul>
    </div>
  `,
  styles: `
    .donut { display: flex; align-items: center; gap: 20px; flex-wrap: wrap; }
    svg { width: 160px; height: 160px; flex: 0 0 160px; margin: 0 auto; }
    .track { fill: none; stroke: var(--ah-border); stroke-width: 18; }
    .arc { fill: none; stroke-width: 18; transition: opacity 0.2s, stroke-width 0.2s; cursor: pointer; }
    .arc.dim { opacity: 0.35; }
    .big { fill: var(--ah-text); font-size: 24px; font-weight: 700; }
    .small { fill: var(--ah-muted); font-size: 10px; }
    ul { list-style: none; margin: 0; padding: 0; flex: 1; min-width: 160px; display: grid; gap: 4px; }
    li { display: flex; align-items: center; gap: 8px; padding: 4px 8px; font-size: 13px; border-radius: 8px; transition: background 0.2s; }
    li.on { background: color-mix(in srgb, var(--ah-accent) 12%, transparent); }
    i { width: 10px; height: 10px; border-radius: 3px; flex: 0 0 10px; }
    .name { flex: 1; color: var(--ah-text); }
    .num { color: var(--ah-muted); font-variant-numeric: tabular-nums; }
  `,
})
export class DonutChartComponent {
  readonly slices = input.required<DonutSlice[]>();
  readonly centerLabel = input('total');

  protected readonly r = 62;
  protected readonly active = signal(-1);

  private readonly total = computed(() => this.slices().reduce((a, s) => a + s.value, 0));

  protected readonly centerValue = computed(() => {
    const i = this.active();
    return i === -1 ? this.total() : this.slices()[i]?.value ?? this.total();
  });

  protected readonly arcs = computed(() => {
    const c = 2 * Math.PI * this.r;
    const total = this.total() || 1;
    let consumed = 0;
    return this.slices().map((s) => {
      const len = (s.value / total) * c;
      const arc = { label: s.label, color: s.color, dash: `${Math.max(0, len - 2)} ${c - Math.max(0, len - 2)}`, offset: -consumed };
      consumed += len;
      return arc;
    });
  });
}
