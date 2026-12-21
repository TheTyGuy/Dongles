// Skin-specific artwork that needs markup (the rest is pure CSS in styles/skins).
import { useSkin } from '@/lib/useSkin';

const LEAF = 'M50 4 L58 27 L75 17 L70 40 L93 37 L78 55 L89 62 L62 66 L66 86 L52 74 L50 96 L48 74 L34 86 L38 66 L11 62 L22 55 L7 37 L30 40 L25 17 L42 27Z';

/** Leaves drifting down behind the app (fixed, behind all content, hidden for reduced motion). */
export function FallingLeaves() {
  const skin = useSkin();
  if (!skin.fallingLeaves) return null;
  // Fixed positions/timings so server and browser render the same thing.
  const leaves = [
    [4, 22, 0, 13], [14, 30, 6, 17], [26, 18, 2, 12], [38, 26, 9, 19], [52, 20, 4, 15],
    [63, 34, 11, 21], [74, 22, 1, 14], [85, 28, 7, 18], [94, 18, 13, 16], [46, 16, 15, 13],
  ];
  return (
    <div className="falling-leaves" aria-hidden>
      {leaves.map(([left, size, delay, duration], i) => (
        <span
          key={i}
          style={{
            left: `${left}%`,
            width: size,
            height: size,
            animationDelay: `${delay}s`,
            animationDuration: `${duration}s`,
            filter: i % 3 === 0 ? 'hue-rotate(-25deg) saturate(1.2)' : i % 3 === 1 ? 'hue-rotate(18deg)' : undefined,
          }}
        />
      ))}
    </div>
  );
}

/** Maple leaves tucked around the big logo burst. */
export function LogoLeaves() {
  const spots = [
    { x: 3, y: 14, s: 24, r: -30, c: '#b3261e' },
    { x: 74, y: 2, s: 22, r: 20, c: '#d9661f' },
    { x: 84, y: 40, s: 18, r: 60, c: '#f0a020' },
    { x: 0, y: 58, s: 18, r: -70, c: '#f0a020' },
    { x: 60, y: 78, s: 22, r: 150, c: '#b3261e' },
    { x: 14, y: 80, s: 16, r: 200, c: '#d9661f' },
  ];
  return (
    <svg aria-hidden viewBox="0 0 100 100" className="pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      {spots.map((l, i) => (
        <g key={i} transform={`translate(${l.x} ${l.y}) scale(${l.s / 100}) rotate(${l.r} 50 50)`}>
          <path d={LEAF} fill={l.c} stroke="#5a2410" strokeWidth="4" strokeLinejoin="round" />
          <path d="M50 30 V96 M50 60 L30 44 M50 60 L70 44" stroke="#5a2410" strokeWidth="3" fill="none" />
        </g>
      ))}
    </svg>
  );
}

/** Snow falling behind the app (fixed, behind all content, hidden for reduced motion). */
export function FallingSnow() {
  const skin = useSkin();
  if (!skin.fallingSnow) return null;
  // Fixed positions/timings so server and browser render the same thing.
  // [left %, size px, delay s, duration s, is a snowflake shape]
  const flakes: [number, number, number, number, boolean][] = [
    [3, 6, 0, 11, false], [9, 16, 4, 15, true], [15, 5, 7, 9, false], [21, 8, 2, 13, false],
    [27, 18, 9, 17, true], [33, 5, 1, 10, false], [39, 7, 6, 12, false], [45, 14, 3, 16, true],
    [51, 6, 10, 11, false], [57, 9, 5, 14, false], [63, 20, 0, 18, true], [69, 5, 8, 9, false],
    [75, 7, 2, 12, false], [81, 15, 11, 15, true], [87, 6, 4, 10, false], [93, 8, 7, 13, false],
    [6, 5, 12, 10, false], [48, 5, 13, 11, false], [72, 6, 14, 12, false], [97, 12, 6, 16, true],
  ];
  return (
    <div className="falling-snow" aria-hidden>
      {flakes.map(([left, size, delay, duration, flake], i) => (
        <span
          key={i}
          className={flake ? 'flake' : undefined}
          style={{
            left: `${left}%`,
            width: size,
            height: size,
            opacity: flake ? 0.9 : 0.75,
            animationDelay: `${delay}s`,
            animationDuration: `${duration}s`,
          }}
        />
      ))}
    </div>
  );
}

/** Holly sprigs and snowflakes tucked around the big logo burst. */
export function LogoHolly() {
  const spots = [
    { x: 2, y: 10, s: 26, r: -25, img: 'holly' },
    { x: 74, y: 0, s: 24, r: 30, img: 'holly' },
    { x: 82, y: 66, s: 20, r: 140, img: 'holly' },
    { x: 6, y: 70, s: 14, r: 0, img: 'flake' },
    { x: 86, y: 36, s: 11, r: 20, img: 'flake' },
    { x: 40, y: 86, s: 12, r: 10, img: 'flake' },
  ];
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {spots.map((l, i) => (
        <img
          key={i}
          src={`/skins/winter/${l.img}.svg`}
          alt=""
          className="absolute"
          style={{
            left: `${l.x}%`,
            top: `${l.y}%`,
            width: `${l.s}%`,
            transform: `rotate(${l.r}deg)`,
            filter: l.img === 'flake' ? 'drop-shadow(0 0 2px #1d2b4a) drop-shadow(0 0 1px #1d2b4a)' : undefined,
          }}
        />
      ))}
    </div>
  );
}
