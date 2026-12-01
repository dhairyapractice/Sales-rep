import { ActionForm } from '@/components/ActionForm';
import { Bar } from '@/components/Motion';
import { Empty, Filters, Head, type Q } from '@/components/ui';
import { saveTargets } from '@/lib/actions';
import { requireMember } from '@/lib/auth';
import { board, currentWeek } from '@/lib/data';
import { inr, pct, range } from '@/lib/format';
import { TAGS } from '@/lib/types';

export default async function Targets({ searchParams }: Q) {
  const { isAdmin } = await requireMember();
  const r = range(await searchParams, await currentWeek());
  const all = await board(r.from, r.to);
  const { me } = await requireMember();
  // Pre-fill the form with this week's targets (those of the first member).
  const now = isAdmin ? (await board(await currentWeek(), await currentWeek()))[0] : undefined;
  // Members see their own targets; the admin sees everyone's.
  const rows = isAdmin ? all : all.filter((x) => x.member_id === me.id);
  return <>
    <Head title="Target Board" sub={r.label}><Filters base="/targets" r={r} /></Head>
    {isAdmin && <section className="card"><h2>Set weekly targets (from this week onwards)</h2>
      <ActionForm action={saveTargets}>
        <label>Apply to<select name="member_id"><option value="all">All sales members</option>{all.map((x) => <option key={x.member_id} value={x.member_id}>{x.full_name}</option>)}</select></label>
        <div className="grid" key={JSON.stringify(now)}>
          {([['outreach', 'Outreach', 200], ['booked', 'Booked', 20], ['showed', 'Showed up', 14], ['closed', 'Closed', 5], ['revenue', 'Revenue (₹)', 200000]] as const).map(([k, l, d]) =>
            <label key={k}>{l}<input name={k} type="number" min="0" defaultValue={now?.[`t_${k}`] ?? d} required /></label>)}
        </div>
        <button className="primary">Save targets</button>
      </ActionForm></section>}
    {!rows.length ? <Empty>No sales members yet.</Empty> : <div className="two">{rows.map((x) => <section key={x.member_id} className="card">
      <div className="between"><h2>{x.full_name}</h2>{x.tag && <em className={`tag ${x.tag}`}>{TAGS[x.tag]}</em>}</div>
      {([['Outreach', x.outreach, x.t_outreach], ['Booked', x.booked, x.t_booked], ['Showed up', x.showed, x.t_showed], ['Closed', x.closed, x.t_closed], ['Revenue', x.revenue, x.t_revenue]] as const).map(([l, a, t]) => {
        const f = (n: number) => (l === 'Revenue' ? inr(n) : n);
        return <Bar key={l} label={l} value={`${f(a)} / ${f(t)} · ${t > 0 ? pct(a, t) : 100}%`} percent={t > 0 ? pct(a, t) : 100} />;
      })}
      <p>{x.closed >= x.t_closed && Number(x.revenue) >= Number(x.t_revenue) ? 'Closing and revenue targets met 🎉'
        : `To go: ${Math.max(x.t_closed - x.closed, 0)} close(s) and ${inr(Math.max(x.t_revenue - x.revenue, 0))}`}</p>
    </section>)}</div>}
  </>;
}
