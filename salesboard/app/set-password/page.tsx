import { Logo } from '@/components/Logo';
import { ActionForm } from '@/components/ActionForm';
import { setPassword } from '@/lib/actions';
import { requireMember } from '@/lib/auth';
export default async function SetPassword() {
  const { me } = await requireMember();
  return (
    <main className="center"><div className="card stack">
      <div className="stack"><Logo width={190} /><h1>Set your password</h1><small>{me.email}</small></div>
      <ActionForm action={setPassword}>
        <label>New password<input name="password" type="password" autoComplete="new-password" minLength={8} required /></label>
        <label>Repeat password<input name="confirm" type="password" autoComplete="new-password" minLength={8} required /></label>
        <button className="primary">Save and continue</button>
      </ActionForm>
    </div></main>
  );
}
