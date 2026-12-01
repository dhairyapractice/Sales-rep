import 'server-only';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { db } from './supabase';
import type { Member } from './types';

export const requireMember = cache(async () => {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const { data } = await supabase.from('members').select('*').eq('id', user.id).maybeSingle();
  if (!data || !data.active) redirect('/login?error=' + encodeURIComponent('Your account is not active. Ask your admin.'));
  return { supabase, me: data as Member, isAdmin: data.role === 'admin' };
});

export async function requireAdmin() {
  const ctx = await requireMember();
  if (!ctx.isAdmin) redirect('/leaderboard');
  return ctx;
}
