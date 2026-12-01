'use client';
export default function Error({ reset }: { reset: () => void }) {
  return <main className="center"><div className="card stack"><h1>Something went wrong</h1><p>Please try again. If it keeps happening, check your connection and the app settings.</p><button className="primary" onClick={reset}>Try again</button></div></main>;
}
