'use client';
import { useActionState, useState, startTransition } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { State } from '@/lib/actions';

export function ActionForm({ action, children, className = 'stack' }: {
  action: (s: State, f: FormData) => Promise<State>; children: React.ReactNode; className?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  return (
    // Submitting by hand keeps what the person typed if the server rejects it.
    <form className={className} onSubmit={(e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
      startTransition(() => dispatch(data));
    }}>
      <fieldset disabled={pending}>{children}</fieldset>
      <AnimatePresence>
        {state && (
          <motion.div role="status" className={state.error ? 'msg error' : 'msg ok'} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }}>
            {state.error ?? state.ok}
            {state.link && <CopyLink key={state.link} link={state.link} />}
          </motion.div>
        )}
      </AnimatePresence>
    </form>
  );
}
function CopyLink({ link }: { link: string }) {
  const [done, setDone] = useState(false);
  return (
    <span className="copy">
      <input readOnly value={link} aria-label="One-time link" onFocus={(e) => e.target.select()} />
      <button type="button" onClick={() => navigator.clipboard.writeText(link).then(() => setDone(true))}>{done ? 'Copied' : 'Copy'}</button>
    </span>
  );
}
