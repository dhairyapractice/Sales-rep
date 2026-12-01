import { Bar } from '@/components/Motion';
import { Empty, Filters, Head, Stat, type Q } from '@/components/ui';
import { requireMember } from '@/lib/auth';
import { board, currentWeek, must } from '@/lib/data';
import { inr, pct, range } from '@/lib/format';
import { REASONS, type Entry, type Row } from '@/lib/types';
import Link from 'next/link';

export default async function Dashboard({ searchParams }: Q) {
  const { supabase, me, isAdmin } = await requireMember();
  const r = range(await searchParams, await currentWeek());
  const rows = await board(r.from, r.to);
  const entries = must<Entry[]>(await supabase.from('weekly_entries').select('*').gte('week_start', r.from).lte('week_start', r.to));
  const ids = new Set(rows.map((x) => x.member_id));
  const sum = (k: keyof Row) => rows.reduce((s, x) => s + Number(x[k]), 0);
  const reasons = REASONS.map((name) => [name, entries.filter((e) => ids.has(e.member_id)).reduce((s, e) => s + (e.reasons[name] ?? 0), 0)] as const).sort((a, b) => b[1] - a[1]);
  const reasonTotal = reasons.reduce((s, x) => s + x[1], 0);
  const cols = [['Outreach', 'outreach'], ['Booked', 'booked'], ['Showed', 'showed'], ['Pipeline', 'pipeline'], ['Closed', 'closed'], ['Denied', 'denied']] as const;
  return <>
    <Head title="Team Dashboard" sub={r.label}><Filters base="/dashboard" r={r} /></Head>
    {!rows.length ? <Empty>No sales members yet. {isAdmin && <Link href="/admin">Add your team</Link>}</Empty> : <>
      <div className="grid">
        <Stat label="Net revenue (approved)" value={sum('revenue')} money sub={`${pct(sum('revenue'), sum('t_revenue'))}% of target · ${inr(sum('revenue_pending'))} pending`} />
        {cols.map(([l, k]) => <Stat key={k} label={l} value={sum(k)} />)}
      </div>
      <div className="two">
        <section className="card"><h2>Team funnel</h2>
          <Bar label="Outreach" value={String(sum('outreach'))} percent={sum('outreach') ? 100 : 0} />
          <Bar label="Meets booked" value={`${sum('booked')} · ${pct(sum('booked'), sum('outreach'))}% of outreach`} percent={pct(sum('booked'), sum('outreach'))} />
          <Bar label="Showed up" value={`${sum('showed')} · ${pct(sum('showed'), sum('booked'))}% show rate`} percent={pct(sum('showed'), sum('outreach'))} />
          <Bar label="Closed" value={`${sum('closed')} · ${pct(sum('closed'), sum('showed'))}% close rate`} percent={pct(sum('closed'), sum('outreach'))} />
        </section>
        <section className="card"><h2>{isAdmin ? 'Why meets were denied' : 'Why your meets were denied'}</h2>
          {reasonTotal ? reasons.filter((x) => x[1]).map(([n, c]) => <Bar key={n} label={n} value={`${c} · ${pct(c, reasonTotal)}%`} percent={pct(c, reasonTotal)} />) : <p>No denial reasons recorded for this period.</p>}
        </section>
      </div>
      <section className="card"><h2>Member numbers</h2><div className="scroll"><table>
        <thead><tr><th>Member</th>{cols.map(([l]) => <th key={l}>{l}</th>)}<th>Revenue</th></tr></thead>
        <tbody>{[...rows].sort((a, b) => a.full_name.localeCompare(b.full_name)).map((x) => <tr key={x.member_id}>
          <td>{isAdmin || x.member_id === me.id ? <Link href={`/members/${x.member_id}`}>{x.full_name}</Link> : x.full_name}</td>
          {cols.map(([l, k]) => <td key={l}>{x[k]}</td>)}<td>{inr(x.revenue)}</td></tr>)}</tbody>
      </table></div></section>
    </>}
  </>;
}
