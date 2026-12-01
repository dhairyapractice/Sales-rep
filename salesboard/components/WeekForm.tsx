'use client';
import { useState } from 'react';
import { saveWeek } from '@/lib/actions';
import { REASONS, type Entry } from '@/lib/types';
import { ActionForm } from './ActionForm';

const FIELDS = [['outreach', 'Total outreach'], ['booked', 'Meets booked'], ['showed', 'Meets showed up'], ['pipeline', 'In pipeline'],
  ['closed', 'Meets closed'], ['denied', 'Meets denied'], ['revenue', 'Net revenue (₹)']] as const;

export function WeekForm({ entry, week, memberId, open, fromDays }: { entry: Entry | null; week: string; memberId: string; open: boolean; fromDays: boolean }) {
  const [v, setV] = useState<Record<string, string>>(() => Object.fromEntries([
    ...FIELDS.map(([k]) => [k, String(entry?.[k] ?? 0)]),
    ...REASONS.map((r) => [`reason:${r}`, String(entry?.reasons?.[r] ?? 0)]),
  ]));
  const [comment, setComment] = useState(entry?.comment ?? '');
  const n = (k: string) => Number(v[k]) || 0;
  const assigned = REASONS.reduce((s, r) => s + n(`reason:${r}`), 0);
  const problem = assigned !== n('denied') ? `Reasons must add up to ${n('denied')} denied meets.`
    : n('reason:Other') > 0 && !comment.trim() ? 'Add a comment for "Other".' : '';
  const input = (k: string, label: string) => (
    <label key={k}>{label}
      <input name={k} type="number" inputMode="numeric" min="0" step={k === 'revenue' ? '0.01' : '1'} required value={v[k]}
        readOnly={fromDays && k !== 'pipeline'}
        onFocus={(e) => e.target.select()} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
    </label>
  );
  return (
    <ActionForm action={saveWeek}>
      <input type="hidden" name="week" value={week} />
      <input type="hidden" name="member_id" value={memberId} />
      <fieldset disabled={!open} className="stack">
        {fromDays && <div className="msg ok">Totals come from the daily entries below. Only “In pipeline” is typed in here.</div>}
        <section className="card"><h2>Numbers</h2><div className="grid">{FIELDS.map(([k, l]) => input(k, l))}</div></section>
        <section className="card">
          <h2>Reasons for denied meets</h2>
          <p className={assigned === n('denied') ? 'good' : 'bad'}>{assigned} of {n('denied')} assigned</p>
          <div className="grid">{REASONS.map((r) => input(`reason:${r}`, r))}</div>
          <label>Comment (required for Other)<textarea name="comment" rows={2} maxLength={1000} readOnly={fromDays} value={comment} onChange={(e) => setComment(e.target.value)} /></label>
        </section>
        {open && <div className="row">
          <button className="primary" name="intent" value="submit" disabled={!!problem}>Submit week</button>
          <button name="intent" value="draft">Save draft</button>
          {problem && <span className="bad">{problem}</span>}
        </div>}
      </fieldset>
    </ActionForm>
  );
}
