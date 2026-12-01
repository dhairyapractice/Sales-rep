'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin, requireMember } from './auth';
import { currentWeek } from './data';
import { safeWeek } from './format';
import { adminDb, db } from './supabase';
import { REASONS } from './types';

export type State = { ok?: string; error?: string; link?: string } | null;

const text = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
function num(f: FormData, k: string, whole = true) {
  const n = Number(text(f, k) || 0);
  if (!Number.isFinite(n) || n < 0 || (whole && !Number.isInteger(n))) throw new Error(`Enter a valid number for ${k}`);
  return n;
}
const friendly = (m: string) =>
  m.includes('future date') ? 'You cannot add an entry for a future date.'
  : m.includes('row-level security') ? 'You are not allowed to do that. The week may be locked.'
  : m.includes('denied_needs_reason') ? 'Choose a reason for the denied lead.'
  : m.includes('other_needs_note') ? 'Add a note when the reason is Other.' : m;
async function run(fn: () => Promise<State | void>): Promise<State> {
  try { const r = await fn(); revalidatePath('/', 'layout'); return r ?? { ok: 'Saved' }; }
  catch (e) {
    if (e && typeof e === 'object' && 'digest' in e) throw e; // let redirects through
    return { error: friendly(e instanceof Error ? e.message : 'Something went wrong') };
  }
}
const check = (r: { error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); };

export async function signIn(_: State, f: FormData): Promise<State> {
  const supabase = await db();
  const { error } = await supabase.auth.signInWithPassword({ email: text(f, 'email'), password: String(f.get('password') ?? '') });
  if (error) return { error: 'Wrong email or password.' };
  redirect('/');
}
export async function signOut() { const s = await db(); await s.auth.signOut(); redirect('/login'); }

export async function acceptLink(f: FormData) {
  const type = text(f, 'type') === 'invite' ? 'invite' : 'recovery';
  const supabase = await db();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: text(f, 'token_hash') });
  if (error) redirect('/login?error=' + encodeURIComponent('That link has expired or was already used. Ask your admin for a new one.'));
  redirect('/set-password');
}
export async function setPassword(_: State, f: FormData): Promise<State> {
  const p = String(f.get('password') ?? '');
  if (p.length < 8) return { error: 'Use at least 8 characters.' };
  if (p !== String(f.get('confirm') ?? '')) return { error: 'The passwords do not match.' };
  const { supabase } = await requireMember();
  const { error } = await supabase.auth.updateUser({ password: p });
  if (error) return { error: error.message };
  redirect('/');
}

export async function saveWeek(_: State, f: FormData) {
  return run(async () => {
    const { supabase, me, isAdmin } = await requireMember();
    const week = safeWeek(text(f, 'week'), await currentWeek());
    const member_id = isAdmin ? text(f, 'member_id') : me.id;
    const reasons: Record<string, number> = {};
    for (const r of REASONS) { const n = num(f, `reason:${r}`); if (n) reasons[r] = n; }
    const status = text(f, 'intent') === 'submit' ? 'submitted' : 'draft';
    check(await supabase.from('weekly_entries').upsert({
      member_id, week_start: week, outreach: num(f, 'outreach'), booked: num(f, 'booked'), showed: num(f, 'showed'),
      pipeline: num(f, 'pipeline'), closed: num(f, 'closed'), denied: num(f, 'denied'), revenue: num(f, 'revenue', false),
      reasons, comment: text(f, 'comment'), status,
    }, { onConflict: 'member_id,week_start' }));
    return { ok: status === 'submitted' ? 'Week submitted' : 'Draft saved' };
  });
}

export async function saveDaily(_: State, f: FormData) {
  return run(async () => {
    const { supabase, me, isAdmin } = await requireMember();
    const date = text(f, 'date');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Choose a date.');
    const reasons: Record<string, number> = {};
    for (const r of REASONS) { const n = num(f, `reason:${r}`); if (n) reasons[r] = n; }
    check(await supabase.from('daily_entries').insert({
      member_id: isAdmin ? text(f, 'member_id') : me.id, entry_date: date,
      outreach: num(f, 'outreach'), booked: num(f, 'booked'), showed: num(f, 'showed'), closed: num(f, 'closed'),
      denied: num(f, 'denied'), revenue: num(f, 'revenue', false), reasons, comment: text(f, 'comment'),
    }));
    return { ok: 'Added to the week' };
  });
}
export async function deleteDaily(f: FormData) {
  const { supabase } = await requireMember();
  check(await supabase.from('daily_entries').delete().eq('id', Number(text(f, 'id'))));
  revalidatePath('/', 'layout');
}

export async function saveLead(_: State, f: FormData) {
  return run(async () => {
    const { supabase, me, isAdmin } = await requireMember();
    const id = Number(text(f, 'id'));
    const stage = text(f, 'stage') || 'pipeline';
    const row = {
      name: text(f, 'name'), value: num(f, 'value', false), stage,
      next_action: text(f, 'next_action'), next_date: text(f, 'next_date') || null,
      deny_reason: stage === 'denied' ? text(f, 'deny_reason') || null : null,
      deny_note: stage === 'denied' ? text(f, 'deny_note') : '', updated_at: new Date().toISOString(),
    };
    if (!row.name) throw new Error('Enter a lead name.');
    if (id) check(await supabase.from('leads').update(row).eq('id', id).select('id').single());
    else check(await supabase.from('leads').insert({ ...row, member_id: isAdmin ? text(f, 'member_id') : me.id }));
    return { ok: id ? 'Lead updated' : 'Lead added' };
  });
}
export async function deleteLead(f: FormData) {
  const { supabase } = await requireMember();
  check(await supabase.from('leads').delete().eq('id', Number(text(f, 'id'))));
  revalidatePath('/pipeline');
}

export async function saveTargets(_: State, f: FormData) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const week_start = await currentWeek();
    let ids = [text(f, 'member_id')];
    if (ids[0] === 'all') {
      const r = await supabase.from('members').select('id').eq('role', 'member').eq('active', true); check(r);
      ids = r.data!.map((m) => m.id);
    }
    if (!ids.length) throw new Error('Add a sales member first.');
    const t = { outreach: num(f, 'outreach'), booked: num(f, 'booked'), showed: num(f, 'showed'), closed: num(f, 'closed'), revenue: num(f, 'revenue', false) };
    check(await supabase.from('targets').upsert(ids.map((member_id) => ({ member_id, week_start, ...t }))));
    return { ok: `Targets set from this week for ${ids.length} member(s)` };
  });
}

const linkFor = (hash: string, type: string) =>
  `${(process.env.SITE_URL ?? '').replace(/\/$/, '')}/auth/confirm?token_hash=${encodeURIComponent(hash)}&type=${type}`;

export async function addMember(_: State, f: FormData) {
  return run(async () => {
    await requireAdmin();
    const email = text(f, 'email').toLowerCase(), full_name = text(f, 'full_name');
    if (!email.includes('@') || !full_name) throw new Error('Enter a name and a valid email.');
    const admin = adminDb();
    const { data, error } = await admin.auth.admin.generateLink({ type: 'invite', email });
    if (error) throw new Error(error.message);
    const ins = await admin.from('members').insert({ id: data.user.id, full_name, email, role: 'member' });
    if (ins.error) { await admin.auth.admin.deleteUser(data.user.id); throw new Error(ins.error.message); }
    return { ok: `${full_name} added. Send them this one-time link:`, link: linkFor(data.properties.hashed_token, 'invite') };
  });
}
export async function newLink(_: State, f: FormData) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const r = await supabase.from('members').select('email').eq('id', text(f, 'id')).single(); check(r);
    const { data, error } = await adminDb().auth.admin.generateLink({ type: 'recovery', email: r.data!.email });
    if (error) throw new Error(error.message);
    return { ok: 'One-time password link:', link: linkFor(data.properties.hashed_token, 'recovery') };
  });
}
export async function setActive(f: FormData) {
  const { supabase, me } = await requireAdmin();
  const id = text(f, 'id');
  if (id === me.id) return;
  check(await supabase.from('members').update({ active: text(f, 'active') === 'true' }).eq('id', id));
  revalidatePath('/', 'layout');
}
export async function approve(f: FormData) {
  const { supabase } = await requireAdmin();
  // Matching on the amount shown stops approving a figure that changed after the page loaded.
  check(await supabase.from('weekly_entries').update({ revenue_approved: true })
    .eq('id', Number(text(f, 'id'))).eq('revenue', text(f, 'revenue')));
  revalidatePath('/', 'layout');
}
export async function saveSettings(_: State, f: FormData) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    check(await supabase.from('settings').update({ lock_hours: num(f, 'lock_hours') }).eq('id', 1));
  });
}
export async function addNote(_: State, f: FormData) {
  return run(async () => {
    const { supabase } = await requireAdmin();
    const body = text(f, 'body'); if (!body) throw new Error('Write a note first.');
    check(await supabase.from('notes').insert({ member_id: text(f, 'member_id'), body }));
    return { ok: 'Note saved' };
  });
}
