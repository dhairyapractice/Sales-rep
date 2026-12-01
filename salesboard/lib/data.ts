import 'server-only';
import { requireMember } from './auth';
import type { Row } from './types';

export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}
export async function currentWeek() {
  const { supabase } = await requireMember();
  return must<string>(await supabase.rpc('current_week'));
}
export async function board(from: string, to: string) {
  const { supabase } = await requireMember();
  return must<Row[]>(await supabase.rpc('leaderboard', { from_week: from, to_week: to }));
}
