import { cx, type Tone } from './tones';

const bars: Record<Tone, { solid: string; light: string }> = {
  neutral: { solid: 'bg-ink-muted', light: 'bg-line' },
  brand: { solid: 'bg-brand-600', light: 'bg-brand-200' },
  success: { solid: 'bg-success-600', light: 'bg-success-200' },
  warning: { solid: 'bg-warning-600', light: 'bg-warning-200' },
  danger: { solid: 'bg-danger-600', light: 'bg-danger-200' },
  info: { solid: 'bg-info-600', light: 'bg-info-200' },
};

export function ColumnChart({
  values,
  labels,
  tone = 'brand',
  height = 96,
  showValues,
  normalize,
  scaleMax,
  unit = '',
  ariaLabel,
}: {
  values: number[];
  labels: string[];
  tone?: Tone;
  height?: number;
  showValues?: boolean;
  normalize?: boolean;
  scaleMax?: number;
  unit?: string;
  ariaLabel: string;
}) {
  const max = Math.max(...values);
  const min = Math.min(...values);
  const heightOf = (value: number) => (scaleMax !== undefined ? (value / (scaleMax || 1)) * 100 : normalize ? ((value - min) / (max - min || 1)) * 100 : value);

  return (
    <div role="img" aria-label={`${ariaLabel}: ${values.map((value, index) => `${labels[index]} ${value}${unit}`).join(', ')}`}>
      {showValues && (
        <div aria-hidden="true" className="mb-1 flex gap-1.5">
          {values.map((value, index) => (
            <span key={labels[index]} className="flex-1 text-center text-micro tabular-nums text-ink-muted">
              {value}
              {unit}
            </span>
          ))}
        </div>
      )}
      <div aria-hidden="true" className="flex items-end gap-1.5" style={{ height }}>
        {values.map((value, index) => (
          <div
            key={labels[index]}
            className={cx('flex-1 rounded-t', index === values.length - 1 ? bars[tone].solid : bars[tone].light)}
            style={{ height: `${heightOf(value)}%`, minHeight: 4 }}
          />
        ))}
      </div>
      <div aria-hidden="true" className="mt-1.5 flex gap-1.5">
        {labels.map(label => (
          <span key={label} className="flex-1 text-center text-micro text-ink-muted">
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export type RadarSeries = { label: string; values: number[]; reference?: boolean };

// Spider chart: one axis per label, values on a 0-max scale. The reference series is drawn dashed behind the main one.
export function RadarChart({ axes, series, max = 100, ariaLabel }: { axes: string[]; series: RadarSeries[]; max?: number; ariaLabel: string }) {
  const size = 400;
  const center = size / 2;
  const radius = 120;
  const angleOf = (index: number) => (Math.PI * 2 * index) / axes.length - Math.PI / 2;
  const point = (index: number, value: number, extra = 0) => {
    const reach = (radius * Math.min(value, max)) / max + extra;
    return [center + reach * Math.cos(angleOf(index)), center + reach * Math.sin(angleOf(index))];
  };
  const polygon = (values: number[]) => values.map((value, index) => point(index, value).map(coordinate => coordinate.toFixed(1)).join(',')).join(' ');
  const ordered = [...series].sort((a, b) => Number(!!b.reference) - Number(!!a.reference));

  return (
    <svg viewBox={`0 0 ${size} ${size}`} role="img" aria-label={`${ariaLabel}: ${series.map(item => `${item.label} ${axes.map((axis, index) => `${axis} ${item.values[index]}`).join(', ')}`).join('; ')}`} className="mx-auto w-full max-w-md">
      {[0.25, 0.5, 0.75, 1].map(ring => <polygon key={ring} points={polygon(axes.map(() => max * ring))} className="fill-none stroke-line" />)}
      {axes.map((axis, index) => {
        const [x, y] = point(index, max);
        return <line key={axis} x1={center} y1={center} x2={x} y2={y} className="stroke-line" />;
      })}
      {ordered.map(item => (
        <polygon
          key={item.label}
          points={polygon(item.values)}
          strokeWidth={item.reference ? 1.5 : 2}
          strokeDasharray={item.reference ? '4 3' : undefined}
          className={item.reference ? 'fill-none stroke-ink-muted' : 'fill-brand-600/20 stroke-brand-600'}
        />
      ))}
      {series.filter(item => !item.reference).flatMap(item => item.values.map((value, index) => {
        const [x, y] = point(index, value);
        return <circle key={`${item.label}-${axes[index]}`} cx={x} cy={y} r={3.5} className="fill-brand-600" />;
      }))}
      {axes.map((axis, index) => {
        const [x, y] = point(index, max, 14);
        const cos = Math.cos(angleOf(index));
        return <text key={axis} x={x} y={y} textAnchor={cos > 0.3 ? 'start' : cos < -0.3 ? 'end' : 'middle'} dominantBaseline="middle" className="fill-ink-soft text-micro">{axis}</text>;
      })}
    </svg>
  );
}
