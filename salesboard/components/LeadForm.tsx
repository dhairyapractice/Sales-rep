'use client';
import { useState } from 'react';
import { deleteLead, saveLead } from '@/lib/actions';
import { REASONS, type Lead } from '@/lib/types';
import { ActionForm } from './ActionForm';

export function LeadForm({ memberId, lead }: { memberId: string; lead?: Lead }) {
  const [stage, setStage] = useState<string>(lead?.stage ?? 'pipeline');
  const [reason, setReason] = useState(lead?.deny_reason ?? '');
  return <div className="stack">
    <ActionForm action={saveLead}>
      <input type="hidden" name="id" value={lead?.id ?? ''} /><input type="hidden" name="member_id" value={memberId} />
      <div className="grid">
        <label>Lead name<input name="name" defaultValue={lead?.name} maxLength={120} required /></label>
        <label>Value (₹)<input name="value" type="number" min="0" step="0.01" defaultValue={lead?.value ?? 0} required /></label>
        <label>Stage<select name="stage" value={stage} onChange={(e) => setStage(e.target.value)}><option value="pipeline">In pipeline</option><option value="closed">Closed</option><option value="denied">Denied</option></select></label>
        <label>Next action<input name="next_action" defaultValue={lead?.next_action} maxLength={200} /></label>
        <label>Follow-up date<input name="next_date" type="date" defaultValue={lead?.next_date ?? ''} /></label>
        {stage === 'denied' && <>
          <label>Reason<select name="deny_reason" required value={reason} onChange={(e) => setReason(e.target.value)}><option value="">Select a reason</option>{REASONS.map((r) => <option key={r}>{r}</option>)}</select></label>
          <label>What did they say?<input name="deny_note" defaultValue={lead?.deny_note} required={reason === 'Other'} maxLength={500} /></label>
        </>}
      </div>
      <button className="primary">{lead ? 'Save lead' : 'Add lead'}</button>
    </ActionForm>
    {lead && <form action={deleteLead} onSubmit={(e) => { if (!confirm(`Delete ${lead.name}? This cannot be undone.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={lead.id} /><button className="danger">Delete lead</button></form>}
  </div>;
}
