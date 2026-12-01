import { ActionForm } from '@/components/ActionForm';
import { LeadForm } from '@/components/LeadForm';
import { Empty, Head } from '@/components/ui';
import { requireMember } from '@/lib/auth';
import { must } from '@/lib/data';
import { day, inr } from '@/lib/format';
import type { Lead, Member } from '@/lib/types';
import Link from 'next/link';

export default async function Pipeline({ searchParams }: { searchParams: Promise<{ member?: string }> }) {
  const { supabase, me, isAdmin } = await requireMember();
  const q = await searchParams;
  const team = isAdmin ? must<Member[]>(await supabase.from('members').select('*').eq('role', 'member').eq('active', true).order('full_name')) : [me];
  const who = isAdmin ? team.find((m) => m.id === q.member) ?? team[0] : me;
  if (!who) return <><Head title="Pipeline" /><Empty><Link href="/admin">Add a sales member</Link> first.</Empty></>;
  const leads = must<Lead[]>(await supabase.from('leads').select('*').eq('member_id', who.id).order('next_date', { nullsFirst: false }).order('updated_at', { ascending: false }));
  return <>
    <Head title={`Pipeline · ${who.full_name}`} sub="Soonest follow-up first" />
    {isAdmin && <div className="row">{team.map((m) => <Link key={m.id} className={`btn ${m.id === who.id ? 'primary' : ''}`} href={`/pipeline?member=${m.id}`}>{m.full_name}</Link>)}</div>}
    <details className="card"><summary><b>+ Add lead</b></summary><LeadForm key={`new-${leads.length}`} memberId={who.id} /></details>
    <div className="columns">{([['pipeline', 'In pipeline'], ['closed', 'Closed'], ['denied', 'Denied']] as const).map(([stage, label]) => {
      const list = leads.filter((l) => l.stage === stage);
      return <section key={stage} className="card"><h2>{label} ({list.length})</h2><small>{inr(list.reduce((s, l) => s + Number(l.value), 0))}</small>
        {list.map((l) => <details key={`${l.id}-${l.stage}`} className="lead">
          <summary><b>{l.name}</b> · {inr(l.value)}<small>{l.stage === 'denied' ? `Reason: ${l.deny_reason}` : [l.next_action, l.next_date && day(l.next_date)].filter(Boolean).join(', ')}</small></summary>
          <LeadForm memberId={who.id} lead={l} />
        </details>)}
        {!list.length && <p>Nothing here.</p>}
      </section>;
    })}</div>
  </>;
}
