import { ActionForm } from '@/components/ActionForm';
import { Head } from '@/components/ui';
import { addMember, approve, newLink, saveSettings, setActive } from '@/lib/actions';
import { requireAdmin } from '@/lib/auth';
import { currentWeek, must } from '@/lib/data';
import { addDays, inr, weekLabel } from '@/lib/format';
import type { Entry, Member } from '@/lib/types';
import Link from 'next/link';

export default async function Admin() {
  const { supabase, me } = await requireAdmin();
  const current = await currentWeek();
  const members = must<Member[]>(await supabase.from('members').select('*').order('active', { ascending: false }).order('full_name'));
  const pending = must<Entry[]>(await supabase.from('weekly_entries').select('*').eq('revenue_approved', false).eq('status', 'submitted').gt('revenue', 0).order('week_start'));
  const recent = must<Entry[]>(await supabase.from('weekly_entries').select('*').in('week_start', [current, addDays(current, -7)]));
  const { lock_hours } = must<{ lock_hours: number }>(await supabase.from('settings').select('lock_hours').single());
  const sales = members.filter((m) => m.active && m.role === 'member');
  const name = (id: string) => members.find((m) => m.id === id)?.full_name ?? 'Unknown';
  return <>
    <Head title="Admin" />
    <div className="two">
      <section className="card"><h2>Add member</h2>
        <ActionForm action={addMember}><label>Full name<input name="full_name" maxLength={80} required /></label><label>Work email<input name="email" type="email" required /></label><button className="primary">Create invite link</button></ActionForm>
      </section>
      <section className="card"><h2>Not submitted</h2>
        {[addDays(current, -7), current].map((w) => {
          const missing = sales.filter((m) => !recent.some((e) => e.member_id === m.id && e.week_start === w && e.status === 'submitted'));
          return <p key={w}><b>{weekLabel(w)}:</b> {missing.length ? missing.map((m) => m.full_name).join(', ') : sales.length ? 'Everyone is in ✓' : 'No members yet'}</p>;
        })}
      </section>
    </div>
    <section className="card"><h2>Revenue to approve ({pending.length})</h2>
      {pending.map((e) => <div key={e.id} className="between line"><span><b>{name(e.member_id)}</b> · {weekLabel(e.week_start)} · {inr(e.revenue)}</span>
        <div className="row"><Link className="btn" href={`/my-week?week=${e.week_start}&member=${e.member_id}`}>View</Link>
          <form action={approve}><input type="hidden" name="id" value={e.id} /><input type="hidden" name="revenue" value={e.revenue} /><button className="primary">Approve</button></form></div></div>)}
      {!pending.length && <p>Nothing waiting.</p>}
    </section>
    <section className="card"><h2>Team</h2>
      {members.map((m) => <div key={m.id} className="between line">
        <span><b>{m.role === 'member' ? <Link href={`/members/${m.id}`}>{m.full_name}</Link> : m.full_name}</b><small>{m.email} · {m.role} · {m.active ? 'active' : 'deactivated'}</small></span>
        {m.id !== me.id && <div className="row">
          {m.active && <ActionForm action={newLink} className="inline"><input type="hidden" name="id" value={m.id} /><button>New password link</button></ActionForm>}
          <form action={setActive}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="active" value={String(!m.active)} /><button className={m.active ? 'danger' : ''}>{m.active ? 'Deactivate' : 'Reactivate'}</button></form>
        </div>}
      </div>)}
    </section>
    <section className="card"><h2>Week lock</h2>
      <ActionForm action={saveSettings}><label>Hours after Sunday midnight (11 = Monday 11:00 AM IST)<input name="lock_hours" type="number" min="0" max="167" defaultValue={lock_hours} required /></label><button>Save</button></ActionForm>
    </section>
  </>;
}
