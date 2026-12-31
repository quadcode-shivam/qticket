'use client';
/** Charts drawn from real rows: Evil Charts (Recharts) for donut and bars, plain CSS for the funnel and progress. */
import { EvilAreaChart } from '@/vendor/evilcharts/registry/charts/recharts-area-chart';
import { EvilRadialChart } from '@/vendor/evilcharts/registry/charts/recharts-radial-chart';
import { EvilBarChart } from '@/vendor/evilcharts/registry/charts/recharts-bar-chart';
import { EvilPieChart } from '@/vendor/evilcharts/registry/charts/recharts-pie-chart';
import type { ChartConfig } from '@/vendor/evilcharts/registry/ui/recharts-chart';
export type Point = { label: string; value: number };
const shades = ['#ef3a5d', '#171719', '#f59e0b', '#22c55e', '#3b82f6', '#8b5cf6', '#94a3b8'];
type Format = (n: number) => string;
const plain: Format = (n) => String(n);
const Empty = () => <p className="muted">No data yet. It appears after the first booking.</p>;

/** Donut (Evil Charts) with a legend that shows the values. */
export function Donut({ data, format = plain }: { data: Point[]; format?: Format }) {
  const total = data.reduce((n, d) => n + d.value, 0);
  if (!total) return <Empty />;
  const config: ChartConfig = Object.fromEntries(data.map((d, i) => [d.label, { label: d.label, colors: { light: [shades[i % shades.length]] } }]));
  return (
    <div className="donut">
      <div className="evil pie" role="img" aria-label={data.map((d) => `${d.label} ${format(d.value)}`).join(', ')}>
        <EvilPieChart className="aspect-square h-full w-full" data={data.filter((d) => d.value)} dataKey="value" nameKey="label" config={config}>
          <EvilPieChart.Tooltip />
          <EvilPieChart.Pie innerRadius="62%" outerRadius="95%" paddingAngle={3} cornerRadius={6} isClickable />
        </EvilPieChart>
      </div>
      <ul>{data.map((d, i) => <li key={d.label}><i style={{ background: shades[i % shades.length] }} />{d.label}<strong>{format(d.value)} · {Math.round((d.value / total) * 100)}%</strong></li>)}</ul>
    </div>
  );
}

/** Triangle (funnel) chart: each step is as wide as its share of the first one. */
export function Funnel({ steps }: { steps: Point[] }) {
  const top = steps[0]?.value ?? 0;
  if (!top) return <Empty />;
  return (
    <div className="funnel">
      {steps.map((s, i) => {
        const width = Math.max(14, (s.value / top) * 100), next = Math.max(10, ((steps[i + 1]?.value ?? s.value * 0.4) / top) * 100);
        const inset = (w: number) => (100 - w) / 2;
        return (
          <div key={s.label}>
            <div className="slice" style={{ background: shades[i % shades.length], clipPath: `polygon(${inset(width)}% 0, ${100 - inset(width)}% 0, ${100 - inset(Math.min(width, next))}% 100%, ${inset(Math.min(width, next))}% 100%)` }} />
            <span>{s.label}: <strong>{s.value}</strong> ({Math.round((s.value / top) * 100)}%)</span>
          </div>
        );
      })}
    </div>
  );
}

/** Bar chart (Evil Charts). */
export function Columns({ data, format = plain, name = 'Net sales' }: { data: Point[]; format?: Format; name?: string }) {
  if (!data.some((d) => d.value > 0)) return <Empty />;
  // the chart is in rupees when the numbers are money
  const rupees = format(100).includes('₹');
  const rows = data.map((d) => ({ label: d.label, value: rupees ? d.value / 100 : d.value }));
  return (
    <div className="evil bars">
      <EvilBarChart className="h-full w-full" data={rows} config={{ value: { label: rupees ? `${name} (₹)` : name, colors: { light: ['#ff7a93', '#ef3a5d', '#b8163a'] } } }}>
        <EvilBarChart.Grid />
        <EvilBarChart.XAxis dataKey="label" />
        <EvilBarChart.Tooltip />
        <EvilBarChart.Bar dataKey="value" variant="gradient" radius={8} />
      </EvilBarChart>
    </div>
  );
}

/** Progress bars: how full each event is. */
export function Progress({ data }: { data: { label: string; done: number; total: number }[] }) {
  if (!data.length) return <Empty />;
  return (
    <div className="col">
      {data.map((d) => {
        const pct = d.total ? (d.done / d.total) * 100 : 0;
        return (
          <div key={d.label}>
            <div className="kv"><span>{d.label}</span><strong>{d.done} / {d.total}</strong></div>
            <div className="bar" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label={d.label}><div style={{ width: `${pct}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

/** Area chart of money per day. */
export function Trend({ data }: { data: { day: string; rupees: number }[] }) {
  return (
    <div className="evil area">
      <EvilAreaChart className="h-full w-full" data={data} config={{ rupees: { label: 'Received (₹)', colors: { light: ['#ff7a93', '#ef3a5d'] } } }}>
        <EvilAreaChart.Grid />
        <EvilAreaChart.XAxis dataKey="day" />
        <EvilAreaChart.Tooltip />
        <EvilAreaChart.Area dataKey="rupees" variant="gradient" strokeVariant="solid" />
      </EvilAreaChart>
    </div>
  );
}

/** Radial bars: one ring per label. */
export function Rings({ data }: { data: Point[] }) {
  if (!data.some((d) => d.value > 0)) return <Empty />;
  const config: ChartConfig = Object.fromEntries(data.map((d, i) => [d.label, { label: d.label, colors: { light: [shades[i % shades.length]] } }]));
  return (
    <div className="donut">
      <div className="evil pie" role="img" aria-label={data.map((d) => `${d.label} ${d.value}`).join(', ')}>
        <EvilRadialChart className="aspect-square h-full w-full" data={data} nameKey="label" config={config} innerRadius="30%" outerRadius="100%">
          <EvilRadialChart.Tooltip />
          <EvilRadialChart.RadialBar dataKey="value" />
        </EvilRadialChart>
      </div>
      <ul>{data.map((d, i) => <li key={d.label}><i style={{ background: shades[i % shades.length] }} />{d.label}<strong>{d.value}</strong></li>)}</ul>
    </div>
  );
}
