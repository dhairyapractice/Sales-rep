export type Member = { id: string; full_name: string; email: string; role: 'admin' | 'member'; active: boolean };
export type Row = {
  member_id: string; full_name: string;
  outreach: number; booked: number; showed: number; pipeline: number; closed: number; denied: number;
  revenue: number; revenue_pending: number;
  t_outreach: number; t_booked: number; t_showed: number; t_closed: number; t_revenue: number;
  submitted: number; weeks: number; score: number; tag: 'top' | 'track' | 'push' | 'support' | null;
};
export type Entry = {
  id: number; member_id: string; week_start: string;
  outreach: number; booked: number; showed: number; pipeline: number; closed: number; denied: number;
  revenue: number; reasons: Record<string, number>; comment: string;
  status: 'draft' | 'submitted'; revenue_approved: boolean;
};
export type Lead = {
  id: number; member_id: string; name: string; value: number; stage: 'pipeline' | 'closed' | 'denied';
  next_action: string; next_date: string | null; deny_reason: string | null; deny_note: string;
};
export const REASONS = ['Price', 'Timing', 'No need', 'Chose competitor', 'No response', 'Other'] as const;
export const TAGS = { top: '🔥 Top Performer', track: '✅ On Track', push: '⚡ Needs a Push', support: '🎯 Needs Support' } as const;
export type Daily = {
  id: number; member_id: string; entry_date: string;
  outreach: number; booked: number; showed: number; closed: number; denied: number;
  revenue: number; reasons: Record<string, number>; comment: string;
};
