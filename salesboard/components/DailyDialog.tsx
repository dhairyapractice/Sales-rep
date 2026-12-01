'use client';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { saveDaily } from '@/lib/actions';
import { REASONS } from '@/lib/types';
import { ActionForm } from './ActionForm';

const FIELDS = [['outreach', 'Outreach'], ['booked', 'Meets booked'], ['showed', 'Meets showed up'], ['closed', 'Meets closed'], ['denied', 'Meets denied'], ['revenue', 'Net revenue (₹)']] as const;

function Form({ team, today, isAdmin, done }: { team: { id: string; full_name: string }[]; today: string; isAdmin: boolean; done: () => void }) {
  const [v, setV] = useState<Record<string, string>>({});
  const [comment, setComment] = useState('');
  const n = (k: string) => Number(v[k]) || 0;
  const assigned = REASONS.reduce((s, r) => s + n(`reason:${r}`), 0);
  const problem = assigned !== n('denied') ? `Reasons must add up to ${n('denied')} denied meets.` : n('reason:Other') > 0 && !comment.trim() ? 'Add a comment for "Other".' : '';
  const input = (k: string, l: string) => (
    <label key={k}>{l}<input name={k} type="number" inputMode="numeric" min="0" step={k === 'revenue' ? '0.01' : '1'} placeholder="0"
      value={v[k] ?? ''} onChange={(e) => setV({ ...v, [k]: e.target.value })} /></label>
  );
  return (
    <ActionForm action={saveDaily} onDone={done}>
      <div className="grid">
        {isAdmin && <label>Member<select name="member_id" required>{team.map((m) => <option key={m.id} value={m.id}>{m.full_name}</option>)}</select></label>}
        <label>Date<input type="date" name="date" defaultValue={today} max={today} required /></label>
      </div>
      <div className="grid">{FIELDS.map(([k, l]) => input(k, l))}</div>
      {n('denied') > 0 && <>
        <p className={assigned === n('denied') ? 'good' : 'bad'}>Why were they denied? {assigned} of {n('denied')} assigned</p>
        <div className="grid">{REASONS.map((r) => input(`reason:${r}`, r))}</div>
      </>}
      <label>Comment (optional)<textarea name="comment" rows={2} maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
      <button className="primary" disabled={!!problem}>Add to this week</button>
      {problem && <span className="bad">{problem}</span>}
    </ActionForm>
  );
}

export function DailyDialog({ team, today, isAdmin }: { team: { id: string; full_name: string }[]; today: string; isAdmin: boolean }) {
  const [show, setShow] = useState(false), [n, setN] = useState(0), ref = useRef<HTMLDialogElement>(null);
  const close = () => { ref.current?.close(); setShow(false); setN((x) => x + 1); };
  const open = () => { setShow(true); ref.current?.showModal(); };
  return <>
    <motion.button className="fab primary" onClick={open} aria-label="Add daily entry" whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
      initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.4 }}>
      <span aria-hidden="true">+</span><b>Daily entry</b>
    </motion.button>
    <dialog ref={ref} className="modal" onClose={() => setShow(false)} onClick={(e) => { if (e.target === ref.current) close(); }}>
      <AnimatePresence>{show && (
        <motion.div className="sheet" initial={{ opacity: 0, y: 24, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 28 }}>
          <div className="between"><div><h2>Add daily entry</h2><small>Adds into this week's totals automatically</small></div><button type="button" onClick={close} aria-label="Close">✕</button></div>
          {team.length ? <Form key={n} team={team} today={today} isAdmin={isAdmin} done={close} /> : <p>Add a sales member first.</p>}
        </motion.div>)}
      </AnimatePresence>
    </dialog>
  </>;
}
