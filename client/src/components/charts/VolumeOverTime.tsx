import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import type { VolumePoint } from '../../api/stats';

type Props = { data: VolumePoint[] };

const fmtTick = (s: string) => {
  // 'YYYY-MM-DD' → 'Apr 20'. Parse as UTC midnight to avoid off-by-one in negative-offset TZs.
  const d = new Date(s + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

export function VolumeOverTime({ data }: Props) {
  return (
    <div className="rounded-2xl bg-slate-900 p-4" data-testid="chart-volume">
      <h2 className="text-sm font-semibold text-slate-300 mb-2">Training volume (last 90 days)</h2>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={fmtTick} stroke="#64748b" fontSize={12} />
          <YAxis stroke="#64748b" fontSize={12} />
          <Tooltip
            cursor={{ stroke: '#475569' }}
            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
            labelFormatter={fmtTick}
          />
          <Line dataKey="volume" type="monotone" stroke="#3b82f6" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
