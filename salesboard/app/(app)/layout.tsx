import { Nav } from '@/components/Nav';
import { signOut } from '@/lib/actions';
import { requireMember } from '@/lib/auth';
import Link from 'next/link';
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { me, isAdmin } = await requireMember();
  return (
    <div className="shell">
      <nav>
        <div className="brand">SalesBoard</div>
        <Nav admin={isAdmin} />
        <div className="account"><small>{me.full_name} · {isAdmin ? 'Admin' : 'Member'}</small>
          <Link href="/set-password">Change password</Link>
          <form action={signOut}><button>Sign out</button></form>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
