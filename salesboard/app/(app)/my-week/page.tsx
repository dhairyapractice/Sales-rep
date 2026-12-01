import { Empty, Head, Stat } from '@/components/ui';
import { deleteDaily } from '@/lib/actions';
import { WeekForm } from '@/components/WeekForm';
import { requireMember } from '@/lib/auth';
import { board, currentWeek, must } from '@/lib/data';
import { addDays, day, inr, safeWeek, weekLabel } from '@/lib/format';
import { TAGS, type Daily, type Entry, type Member } from '@/lib/types';
import Link from 'next/link';

export default async function MyWeek({ searchParams }: { searchParams: Promise<{ week?: string; member?: string }> }) {
  const { supabase, me, isAdmin } = await requireMember();
  const q = await searchParams, current = await currentWeek(), week = safeWeek(q.week, current);
  const team = isAdmin ? must<Member[]>(await supabase.from('members').select('*').eq('role', 'member').eq('active', true).order('full_name')) : [me];
  const who = isAdmin ? team.find((m) => m.id === q.member) ?? team[0] : me;
  if (!who) return <><Head title="Weekly Entries" /><Empty><Link href="/admin">Add a sales member</Link> first.</Empty></>;
  const entry = must<Entry | null>(await supabase.from('weekly_entries').select('*').eq('member_id', who.id).eq('week_start', week).maybeSingle());
  const days = must<Daily[]>(await supabase.from('daily_entries').select('*').eq('member_id', who.id).gte('entry_date', week).lte('entry_date', addDays(week, 6)).order('entry_date').order('id'));
  const open = isAdmin || must<boolean>(await supabase.rpc('week_open', { w: week }));
  const rows = await board(week, week), i = rows.findIndex((x) => x.member_id === who.id), row = rows[i];
  const url = (w: string) => `/my-week?week=${w}${isAdmin ? `&member=${who.id}` : ''}`;
  return <>
    <Head title={isAdmin ? `Entry · ${who.full_name}` : 'My Week'} sub={`${weekLabel(week)} · ${entry ? entry.status : 'not started'}${open ? '' : ' · locked'}`}>
      <div className="row"><Link className="btn" href={url(addDays(week, -7))}>← Previous</Link>{week < current && <Link className="btn" href={url(addDays(week, 7))}>Next →</Link>}</div>
    </Head>
    {isAdmin && <div className="row">{team.map((m) => <Link key={m.id} className={`btn ${m.id === who.id ? 'primary' : ''}`} href={`/my-week?week=${week}&member=${m.id}`}>{m.full_name}</Link>)}</div>}
    {row && <div className="grid">
      <Stat label="Score" value={row.score} sub={row.tag ? TAGS[row.tag] : undefined} />
      <Stat label="Rank" value={`#${i + 1} of ${rows.length}`} />
      <Stat label="Closes to target" value={Math.max(row.t_closed - row.closed, 0)} />
      <Stat label="Revenue awaiting approval" value={Number(row.revenue_pending)} money />
    </div>}
    {days.length > 0 && <section className="card"><h2>Daily log ({days.length})</h2><div className="scroll"><table>
      <thead><tr><th>Date</th><th>Outreach</th><th>Booked</th><th>Showed</th><th>Closed</th><th>Denied</th><th>Revenue</th><th></th></tr></thead>
      <tbody>{days.map((d) => <tr key={d.id}><td>{day(d.entry_date)}</td><td>{d.outreach}</td><td>{d.booked}</td><td>{d.showed}</td><td>{d.closed}</td><td>{d.denied}</td><td>{inr(d.revenue)}</td>
        <td>{open && <form action={deleteDaily}><input type="hidden" name="id" value={d.id} /><button className="danger">Delete</button></form>}</td></tr>)}</tbody>
    </table></div></section>}
    <WeekForm key={`${who.id}-${week}-${days.map((d) => d.id).join(',')}`} entry={entry} week={week} memberId={who.id} open={open} fromDays={days.length > 0} />
  </>;
}
