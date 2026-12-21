import type { ReactNode } from 'react';
import { LogoHolly, LogoLeaves } from '@/components/SkinDecor';
import { useSkin } from '@/lib/useSkin';

// Deterministic jagged starburst, like a comic "POW!" balloon.
function burstPoints(spikes: number, outer: number, inner: number, jitter: number): string {
  const pts: string[] = [];
  for (let i = 0; i < spikes * 2; i++) {
    const angle = (Math.PI * i) / spikes - Math.PI / 2;
    const wobble = 1 + jitter * Math.sin(i * 2.7);
    const r = (i % 2 === 0 ? outer : inner) * wobble;
    pts.push(`${(50 + r * Math.cos(angle)).toFixed(2)},${(50 + r * Math.sin(angle)).toFixed(2)}`);
  }
  return pts.join(' ');
}

const OUTER = burstPoints(16, 48, 34, 0.06);
const INNER = burstPoints(16, 41, 29, 0.06);

export function Burst({
  fill = 'var(--color-zap)',
  ring = 'var(--color-pow)',
  className = '',
  spin = false,
  decor,
  children,
}: {
  fill?: string;
  ring?: string;
  className?: string;
  spin?: boolean;
  /** Extra art drawn around the burst (e.g. a skin's leaves). */
  decor?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`relative grid place-items-center ${className}`}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden className={`absolute inset-0 h-full w-full ${spin ? 'animate-spin-slow' : ''}`}>
        <polygon points={OUTER} fill={ring} stroke="var(--color-ink)" strokeWidth="2" strokeLinejoin="round" />
        <polygon points={INNER} fill={fill} stroke="var(--color-ink)" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
      {decor}
      <div className="relative text-center">{children}</div>
    </div>
  );
}

const LOGO = 'DONGLES'.split('');
const TILTS = [-8, 5, -4, 7, -6, 4, -7];

export function Logo({ size = 'lg' }: { size?: 'sm' | 'lg' }) {
  const skin = useSkin();
  if (size === 'sm') {
    return (
      <span className="flex items-center gap-[2px]" aria-label="Dongles">
        {LOGO.map((l, i) => (
          <span
            key={i}
            aria-hidden
            className="die w-6 text-base shadow-none sm:w-7 sm:text-lg"
            style={{ transform: `rotate(${TILTS[i] / 2}deg)`, borderWidth: 2, boxShadow: 'none' }}
          >
            {l}
          </span>
        ))}
      </span>
    );
  }
  return (
    <Burst className="mx-auto aspect-square w-[min(92vw,27rem)] animate-pop-in" decor={skin.logoLeaves ? <LogoLeaves /> : skin.logoHolly ? <LogoHolly /> : null}>
      <h1 className="-rotate-6" aria-label="Dongles">
        <span className="flex gap-[min(1vw,0.3rem)]">
          {LOGO.map((l, i) => (
            <span
              key={i}
              aria-hidden
              className="die w-[min(10.5vw,3rem)] text-[min(7.5vw,2.2rem)]"
              style={{ transform: `rotate(${TILTS[i]}deg) translateY(${i % 2 ? 4 : -4}px)` }}
            >
              {l}
            </span>
          ))}
        </span>
        <span className="comic mt-3 block text-[min(6vw,1.6rem)] text-white [-webkit-text-stroke:1.5px_var(--color-ink)] [text-shadow:2px_2px_0_var(--color-ink)]">
          Shake · Swipe · Score!
        </span>
      </h1>
    </Burst>
  );
}
