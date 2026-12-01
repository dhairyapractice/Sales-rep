import { Logo } from '@/components/Logo';
import { acceptLink } from '@/lib/actions';
// A button press (not just opening the link) uses the token, so chat link previews cannot burn it.
export default async function Confirm({ searchParams }: { searchParams: Promise<{ token_hash?: string; type?: string }> }) {
  const q = await searchParams;
  return (
    <main className="center"><form action={acceptLink} className="card stack">
      <Logo width={190} /><h1>{q.type === 'invite' ? 'Welcome to SalesBoard' : 'Reset your password'}</h1>
      <input type="hidden" name="token_hash" value={q.token_hash ?? ''} />
      <input type="hidden" name="type" value={q.type ?? ''} />
      <button className="primary">Continue</button>
    </form></main>
  );
}
