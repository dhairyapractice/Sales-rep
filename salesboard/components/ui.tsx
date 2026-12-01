import Link from 'next/link';
import { range, type Search } from '@/lib/format';
import { Count } from './Motion';

export function Filters({ base, r }: { base: string; r: ReturnType<typeof range> }) {
  return (
    <div className="row">
      {[['this', 'This week'], ['last', 'Last week'], ['month', 'This month']].map(([k, l]) =>
        <Link key={k} className={`btn ${r.period === k ? 'primary' : ''}`} href={`${base}?period=${k}`}>{l}</Link>)}
      <details open={r.period === 'custom'}>
        <summary className="btn">Custom</summary>
        <form action={base} className="row">
          <input type="hidden" name="period" value="custom" />
          <label>From<input type="date" name="from" defaultValue={r.from} required /></label>
          <label>To<input type="date" name="to" defaultValue={r.to} required /></label>
          <button>Apply</button>
        </form>
      </details>
    </div>
  );
}
export type Q = { searchParams: Promise<Search> };
export function Stat({ label, value, money, sub }: { label: string; value: number | string; money?: boolean; sub?: string }) {
  return <div className="card stat"><small>{label}</small><strong>{typeof value === 'number' ? <Count value={value} money={money} /> : value}</strong>{sub && <small>{sub}</small>}</div>;
}
export function Head({ title, sub, children }: { title: string; sub?: string; children?: React.ReactNode }) {
  return <header className="head"><div><h1>{title}</h1>{sub && <small>{sub}</small>}</div>{children}</header>;
}
export const Empty = ({ children }: { children: React.ReactNode }) => <div className="card empty">{children}</div>;
