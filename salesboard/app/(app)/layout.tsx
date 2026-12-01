import { Nav } from '@/components/Nav';
import { signOut } from '@/lib/actions';
import { DailyDialog } from '@/components/DailyDialog';
import { Logo } from '@/components/Logo';
import { requireMember } from '@/lib/auth';
import { must } from '@/lib/data';
import Link from 'next/link';
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, me, isAdmin } = await requireMember();
  const team = isAdmin ? must<{ id: string; full_name: string }[]>(await supabase.from('members').select('id, full_name').eq('role', 'member').eq('active', true).order('full_name')) : [{ id: me.id, full_name: me.full_name }];
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return (
    <div className="shell">
      <nav>
        <div className="brand"><Logo width={156} /></div>
        <Nav admin={isAdmin} />
        <div className="account"><small>{me.full_name} · {isAdmin ? 'Admin' : 'Member'}</small>
          <Link href="/set-password">Change password</Link>
          <form action={signOut}><button>Sign out</button></form>
        </div>
      </nav>
      <main>{children}</main>
      <DailyDialog team={team} today={today} isAdmin={isAdmin} />
    </div>
  );
}
