import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import type { ExercisePoint } from '../../api/stats';

type Props = { data: ExercisePoint[] };

// 'YYYY-MM-DD' → 'Apr 20'. Parse as UTC midnight to avoid off-by-one in negative-offset TZs.
const fmtTick = (s: string) => {
  const d = new Date(s + 'T00:00:00Z');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
};

// Three lines on one chart (maxWeight, maxReps, e1RM) share a Y axis.
// For typical strength sets these values are in a comparable magnitude range;
// this is an acceptable v1 choice for simplicity. If axes become confusing
// due to very high/low rep counts, split into two side-by-side charts in a later sprint.
export function ExercisePR({ data }: Props) {
  return (
    <div className="rounded-2xl bg-slate-900 p-4" data-testid="chart-exercise-pr">
      <h2 className="text-sm font-semibold text-slate-300 mb-2">Personal records</h2>
      <ResponsiveContainer width="100%" height={240}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" />
          <XAxis dataKey="date" tickFormatter={fmtTick} stroke="#64748b" fontSize={12} />
          <YAxis stroke="#64748b" fontSize={12} />
          <Tooltip
            cursor={{ stroke: '#475569' }}
            contentStyle={{
              backgroundColor: '#0f172a',
              border: '1px solid #334155',
              borderRadius: 8,
            }}
            labelFormatter={fmtTick}
          />
          <Legend />
          <Line
            dataKey="maxWeight"
            name="Max weight (kg)"
            type="monotone"
            stroke="#3b82f6"
            strokeWidth={2}
            dot={false}
          />
          <Line
            dataKey="maxReps"
            name="Max reps"
            type="monotone"
            stroke="#22c55e"
            strokeWidth={2}
            dot={false}
          />
          <Line
            dataKey="e1RM"
            name="e1RM (kg)"
            type="monotone"
            stroke="#f59e0b"
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
