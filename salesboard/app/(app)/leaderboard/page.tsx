import { Ranking } from '@/components/Motion';
import { Empty, Filters, Head, Stat, type Q } from '@/components/ui';
import { requireMember } from '@/lib/auth';
import { board, currentWeek } from '@/lib/data';
import { inr, pct, range } from '@/lib/format';
import type { Row } from '@/lib/types';

export default async function Leaderboard({ searchParams }: Q) {
  const { me, isAdmin } = await requireMember();
  const r = range(await searchParams, await currentWeek());
  const [rows, prev] = await Promise.all([board(r.from, r.to), board(r.prevFrom, r.prevTo)]);
  const had = prev.some((x) => x.score > 0);
  const best = (label: string, a: keyof Row, b: keyof Row) => {
    const top = rows.filter((x) => Number(x[b]) > 0).sort((x, y) => Number(y[a]) / Number(y[b]) - Number(x[a]) / Number(x[b]))[0];
    return <Stat label={label} value={top?.full_name ?? '–'} sub={top ? `${pct(Number(top[a]), Number(top[b]))}%` : 'No data yet'} />;
  };
  const gain = had ? rows.map((x) => ({ name: x.full_name, up: x.score - (prev.find((p) => p.member_id === x.member_id)?.score ?? x.score) })).sort((a, b) => b.up - a.up)[0] : null;
  return <>
    <Head title="Leaderboard" sub={r.label}><Filters base="/leaderboard" r={r} /></Head>
    {!rows.length ? <Empty>No sales members yet.</Empty> : <>
      <div className="grid">{rows.slice(0, 3).map((x, i) => <Stat key={x.member_id} label={`${['🥇', '🥈', '🥉'][i]} ${x.full_name}`} value={x.score} sub={inr(x.revenue)} />)}</div>
      <Ranking rows={rows} previous={had ? prev.map((x) => x.member_id) : []} linkAll={isAdmin} me={me.id} />
      <div className="grid">
        <Stat label="Most improved" value={gain && gain.up > 0 ? gain.name : '–'} sub={gain && gain.up > 0 ? `+${gain.up} points` : 'Compared with the previous period'} />
        {best('Best show rate', 'showed', 'booked')}
        {best('Best close rate', 'closed', 'showed')}
      </div>
      <small>Score: revenue 40, closed 25, showed 15, booked 10, outreach 10, each capped at target. Only approved revenue counts.</small>
    </>}
  </>;
}
