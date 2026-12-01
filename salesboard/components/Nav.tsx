'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';

export function Nav({ admin }: { admin: boolean }) {
  const path = usePathname();
  const items = [['/dashboard', 'Dashboard'], ['/my-week', admin ? 'Weekly Entries' : 'My Week'], ['/leaderboard', 'Leaderboard'],
    ['/targets', 'Target Board'], ['/pipeline', 'Pipeline'], ...(admin ? [['/admin', 'Admin']] : [])];
  return <>{items.map(([href, label]) => {
    const on = path.startsWith(href);
    return <Link key={href} href={href} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
      {on && <motion.i layoutId="nav" transition={{ type: 'spring', stiffness: 400, damping: 34 }} />}<span>{label}</span>
    </Link>;
  })}</>;
}
