'use client';
import { animate, motion, MotionConfig, useReducedMotion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { inr } from '@/lib/format';
import { TAGS, type Row } from '@/lib/types';

export const Providers = ({ children }: { children: React.ReactNode }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;

export function Count({ value, money }: { value: number; money?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null), last = useRef(0), reduce = useReducedMotion();
  const show = (n: number) => (money ? inr(n) : Math.round(n).toLocaleString('en-IN'));
  useEffect(() => {
    const c = animate(last.current, value, { duration: reduce ? 0 : 0.8, ease: 'easeOut',
      onUpdate: (n) => { last.current = n; if (ref.current) ref.current.textContent = show(n); } });
    return () => c.stop();
  });
  return <span ref={ref}>{show(value)}</span>;
}

export function Bar({ label, value, percent }: { label: string; value: string; percent: number }) {
  return (
    <div className="bar">
      <div><span>{label}</span><span>{value}</span></div>
      <div className="meter"><motion.div initial={{ width: 0 }} animate={{ width: `${Math.min(percent, 100)}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} /></div>
    </div>
  );
}

export function Ranking({ rows, previous, linkAll, me }: { rows: Row[]; previous: string[]; linkAll: boolean; me: string }) {
  return (
    <ol className="ranking">
      {rows.map((r, i) => {
        const was = previous.indexOf(r.member_id), move = was < 0 ? 0 : was - i;
        return (
          <motion.li layout key={r.member_id} className={r.member_id === me ? 'me' : ''}
            initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05, layout: { type: 'spring', stiffness: 300, damping: 30 } }}>
            <b className="pos">#{i + 1}</b>
            <span className="who">
              {linkAll || r.member_id === me ? <Link href={`/members/${r.member_id}`}>{r.full_name}</Link> : r.full_name}
              <small>{inr(r.revenue)} · {r.closed} closed</small>
            </span>
            <span className="move" aria-label={move ? `${move > 0 ? 'up' : 'down'} ${Math.abs(move)}` : 'no change'}>{move > 0 ? `▲ ${move}` : move < 0 ? `▼ ${-move}` : '–'}</span>
            <span>{r.tag && <em className={`tag ${r.tag}`}>{TAGS[r.tag]}</em>}</span>
            <b className="score"><Count value={r.score} /></b>
          </motion.li>
        );
      })}
    </ol>
  );
}
