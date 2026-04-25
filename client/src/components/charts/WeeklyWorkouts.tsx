import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import type { WeeklyEntry } from '../../api/stats';

type Props = { data: WeeklyEntry[] };

export function WeeklyWorkouts({ data }: Props) {
  return (
    <div className="rounded-2xl bg-slate-900 p-4" data-testid="chart-weekly">
      <h2 className="text-sm font-semibold text-slate-300 mb-2">Workouts per week</h2>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
          <XAxis dataKey="weekStart" stroke="#64748b" fontSize={12} />
          <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} />
          <Tooltip
            cursor={{ fill: '#1e293b' }}
            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
          />
          <Bar dataKey="workouts" fill="#22c55e" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
