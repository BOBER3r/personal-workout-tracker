import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';
import type { WeeklyEntry } from '../../api/stats';

type Props = { week?: WeeklyEntry };

export function MuscleGroupBars({ week }: Props) {
  const rows = Object.entries(week?.muscleGroupCounts ?? {})
    .map(([muscle, count]) => ({ muscle, count }))
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);

  return (
    <div className="rounded-2xl bg-slate-900 p-4" data-testid="chart-muscle">
      <h2 className="text-sm font-semibold text-slate-300 mb-2">This week by muscle group</h2>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={rows} layout="vertical" margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
          <XAxis type="number" allowDecimals={false} stroke="#64748b" fontSize={12} />
          <YAxis type="category" dataKey="muscle" stroke="#64748b" fontSize={12} width={70} />
          <Tooltip
            cursor={{ fill: '#1e293b' }}
            contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #334155', borderRadius: 8 }}
          />
          <Bar dataKey="count" fill="#a855f7" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
