import { redirect } from 'next/navigation';
import { requireMember } from '@/lib/auth';
export default async function Home() { const { isAdmin } = await requireMember(); redirect(isAdmin ? '/dashboard' : '/my-week'); }
