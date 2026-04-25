export type VolumePoint = { date: string; volume: number };
export type MuscleGroupCounts = Record<string, number>;
export type WeeklyEntry = {
  weekStart: string;
  workouts: number;
  volume: number;
  muscleGroupCounts: MuscleGroupCounts;
};

async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, { credentials: 'include', ...options });
  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error ?? `Request failed: ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export async function getVolumeSeries(signal?: AbortSignal): Promise<{ series: VolumePoint[] }> {
  return apiRequest('/api/stats/volume', { signal });
}

export async function getWeeklySummary(signal?: AbortSignal): Promise<{ weeks: WeeklyEntry[] }> {
  return apiRequest('/api/stats/weekly', { signal });
}
