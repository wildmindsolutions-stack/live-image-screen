import { useId } from 'react';

/** The app's mark: a theatre mask. */
export default function Mask({ size = 28, busy = false }: { size?: number; busy?: boolean }) {
  const id = useId();
  return (
    <svg className={busy ? 'mask busy' : 'mask'} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="1" y2="0">
          <stop stopColor="#4285f4" /><stop offset=".55" stopColor="#9b72cb" /><stop offset="1" stopColor="#d96570" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d="M4 7c4 1.500 8 2 12 2s8-.5 12-2v8c0 7-5 12-12 13C9 27 4 22 4 15z" />
      <path fill="var(--bg)" d="M8.500 14.500c1.500-1.700 4-1.700 5.500 0-1.500 1.500-4 1.500-5.500 0zm9.500 0c1.500-1.700 4-1.700 5.500 0-1.500 1.500-4 1.500-5.500 0zM11 20c3 2.600 7 2.600 10 0-1.500 4-8.500 4-10 0z" />
    </svg>
  );
}
