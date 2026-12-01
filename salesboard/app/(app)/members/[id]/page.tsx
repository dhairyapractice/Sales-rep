import { ActionForm } from '@/components/ActionForm';
import { Bar } from '@/components/Motion';
import { Head, Stat } from '@/components/ui';
import { addNote } from '@/lib/actions';
import { requireMember } from '@/lib/auth';
import { board, currentWeek, must } from '@/lib/data';
import { addDays, pct, weekLabel } from '@/lib/format';
import { REASONS, TAGS, type Entry, type Row } from '@/lib/types';
import { notFound } from 'next/navigation';

export default async function MemberProfile({ params }: { params: Promise<{ id: string }> }) {
  const { supabase, me, isAdmin } = await requireMember();
  const { id } = await params;
  if (!isAdmin && id !== me.id) notFound();
  const current = await currentWeek();
  const weeks = [3, 2, 1, 0].map((n) => addDays(current, -7 * n));
  const boards = await Promise.all(weeks.map((w) => board(w, w)));
  const month = await board(weeks[0], current);
  const row = month.find((x) => x.member_id === id);
  if (!row) notFound();
  const entries = must<Entry[]>(await supabase.from('weekly_entries').select('*').eq('member_id', id).gte('week_start', weeks[0]));
  const notes = isAdmin ? must<{ id: number; body: string; created_at: string }[]>(await supabase.from('notes').select('*').eq('member_id', id).order('created_at', { ascending: false })) : [];
  const team = (k: keyof Row) => month.reduce((s, x) => s + Number(x[k]), 0);
  const rate = (l: string, a: 'booked' | 'showed' | 'closed', b: 'outreach' | 'booked' | 'showed') =>
    <Stat label={l} value={`${pct(row[a], row[b])}%`} sub={`Team ${pct(team(a), team(b))}%`} />;
  const reasons = REASONS.map((r) => [r, entries.reduce((s, e) => s + (e.reasons[r] ?? 0), 0)] as const).filter((x) => x[1]);
  const total = reasons.reduce((s, x) => s + x[1], 0);
  return <>
    <Head title={row.full_name} sub="Last 4 weeks" />
    <div className="grid">
      <Stat label="4-week score" value={row.score} sub={row.tag ? TAGS[row.tag] : undefined} />
      {rate('Booking rate', 'booked', 'outreach')}{rate('Show rate', 'showed', 'booked')}{rate('Close rate', 'closed', 'showed')}
    </div>
    <div className="two">
      <section className="card"><h2>Weekly score</h2>{weeks.map((w, i) => { const s = boards[i].find((x) => x.member_id === id)?.score ?? 0; return <Bar key={w} label={weekLabel(w)} value={String(s)} percent={s} />; })}</section>
      <section className="card"><h2>Denial reasons</h2>{total ? reasons.map(([n, c]) => <Bar key={n} label={n} value={String(c)} percent={pct(c, total)} />) : <p>None recorded.</p>}</section>
    </div>
    {isAdmin && <section className="card"><h2>Private coaching notes</h2>
      <ActionForm key={notes.length} action={addNote}><input type="hidden" name="member_id" value={id} /><label>New note<textarea name="body" rows={3} maxLength={2000} required /></label><button className="primary">Save note</button></ActionForm>
      {notes.map((n) => <p key={n.id} className="note"><small>{new Date(n.created_at).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</small>{n.body}</p>)}
    </section>}
  </>;
}
