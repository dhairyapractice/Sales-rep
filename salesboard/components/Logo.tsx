// eslint-disable-next-line @next/next/no-img-element
export const Logo = ({ width = 150 }: { width?: number }) => <img src="/logo.png" alt="Workflow" width={width} height={Math.round(width * 0.204)} style={{ display: 'block', maxWidth: '100%', height: 'auto' }} />;
