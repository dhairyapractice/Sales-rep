import type { Metadata } from 'next';
import { Providers } from '@/components/Motion';
import './globals.css';

export const metadata: Metadata = { title: 'Workflow Sales', description: 'Weekly sales team tracker', referrer: 'no-referrer', robots: { index: false } };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><Providers>{children}</Providers></body></html>;
}
