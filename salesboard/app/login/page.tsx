import { Logo } from '@/components/Logo';
import { ActionForm } from '@/components/ActionForm';
import { signIn } from '@/lib/actions';
export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  // Only show messages this app sends, so a crafted link cannot display arbitrary text.
  const known = ['Your account is not active. Ask your admin.', 'That link has expired or was already used. Ask your admin for a new one.'];
  return (
    <main className="center"><div className="card stack">
      <div className="stack"><Logo width={190} /><small>Sales team sign in</small></div>
      {error && known.includes(error) && <div className="msg error">{error}</div>}
      <ActionForm action={signIn}>
        <label>Work email<input name="email" type="email" autoComplete="username" required /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary">Sign in</button>
      </ActionForm>
      <small>Forgot your password? Ask your admin for a new link.</small>
    </div></main>
  );
}
