import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { adjacent, boardSize, pathWord } from '@/lib/boggle';
import type { Verdict } from '@/lib/actions';

/** Line colors while swiping: green new word, grey already yours, black someone else's, red not a word. */
export const VERDICT_COLORS: Record<Verdict, string> = {
  new: 'var(--color-good)',
  mine: 'var(--color-used)',
  taken: 'var(--color-taken)',
  invalid: 'var(--color-bad)',
};
const START_COLOR = 'var(--color-boom)';

const FONT: Record<number, string> = {
  4: 'text-[min(12vw,6.5dvh,3.4rem)]',
  5: 'text-[min(9.5vw,5.2dvh,2.7rem)]',
  6: 'text-[min(7.8vw,4.3dvh,2.2rem)]',
};

type Geometry = { w: number; h: number; centers: { x: number; y: number }[]; tile: number };

const ROLL_LETTERS = 'ABCDEFGHIJKLMNOPRSTUVWYZ';

export function Board({
  board,
  judge,
  onSubmit,
  disabled = false,
  rolling = false,
  highlight,
  highlightColor = 'var(--color-boom)',
  status,
}: {
  board: string[];
  /** Interactive boards: how a swiped word would score right now. */
  judge?: (word: string) => Verdict;
  onSubmit?: (word: string, verdict: Verdict, path: number[]) => void;
  disabled?: boolean;
  /** Countdown: the dice shake and show random letters. */
  rolling?: boolean;
  /** Static boards (round recap): a path to trace. */
  highlight?: number[] | null;
  highlightColor?: string;
  /** Shown in the word bar when nothing is being swiped. */
  status?: ReactNode;
}) {
  const size = boardSize(board);
  const interactive = !!judge && !disabled && !rolling;
  const wrapRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [geom, setGeom] = useState<Geometry | null>(null);
  const [path, setPath] = useState<number[]>([]);
  const pathRef = useRef<number[]>([]);
  const dragging = useRef<{ id: number; x: number; y: number } | null>(null);

  // Where each tile's center is, relative to the board (for hit tests and the line).
  const measure = useCallback(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const box = wrap.getBoundingClientRect();
    const centers = tileRefs.current.slice(0, board.length).map((el) => {
      const r = el?.getBoundingClientRect();
      return r ? { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 } : { x: 0, y: 0 };
    });
    const first = tileRefs.current[0]?.getBoundingClientRect();
    setGeom({ w: box.width, h: box.height, centers, tile: first?.width ?? box.width / size });
  }, [board.length, size]);

  useLayoutEffect(() => {
    measure();
    const wrap = wrapRef.current;
    if (!wrap || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, [measure]);

  const updatePath = (next: number[]) => {
    pathRef.current = next;
    setPath(next);
  };

  /** The tile under a point. `loose` for the first touch; strict circles after, so diagonals are easy. */
  const hit = (x: number, y: number, loose: boolean): number | null => {
    if (!geom) return null;
    const radius = geom.tile * (loose ? 0.6 : 0.43);
    let best: number | null = null;
    let bestD = Infinity;
    geom.centers.forEach((c, i) => {
      const d = Math.hypot(c.x - x, c.y - y);
      if (d < radius && d < bestD) {
        best = i;
        bestD = d;
      }
    });
    return best;
  };

  const step = (cell: number | null) => {
    if (cell === null) return;
    const p = pathRef.current;
    if (p.length === 0) return updatePath([cell]);
    const last = p[p.length - 1];
    if (cell === last) return;
    if (p.length >= 2 && cell === p[p.length - 2]) return updatePath(p.slice(0, -1)); // slide back to undo
    if (p.includes(cell) || !adjacent(last, cell, size)) return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) navigator.vibrate?.(6);
    updatePath([...p, cell]);
  };

  const local = (e: PointerEvent) => {
    const box = wrapRef.current!.getBoundingClientRect();
    return { x: e.clientX - box.left, y: e.clientY - box.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!interactive || dragging.current) return;
    e.preventDefault();
    measure();
    wrapRef.current?.setPointerCapture(e.pointerId);
    const { x, y } = local(e);
    dragging.current = { id: e.pointerId, x, y };
    updatePath([]);
    step(hit(x, y, true));
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = dragging.current;
    if (!d || d.id !== e.pointerId || !geom) return;
    const { x, y } = local(e);
    // Fast swipes skip over tiles between events, so check points along the way.
    const dist = Math.hypot(x - d.x, y - d.y);
    const steps = Math.max(1, Math.ceil(dist / (geom.tile / 6)));
    for (let k = 1; k <= steps; k++) step(hit(d.x + ((x - d.x) * k) / steps, d.y + ((y - d.y) * k) / steps, false));
    d.x = x;
    d.y = y;
  };

  const finish = (e: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const d = dragging.current;
    if (!d || d.id !== e.pointerId) return;
    dragging.current = null;
    const p = pathRef.current;
    updatePath([]);
    if (cancelled || p.length === 0 || !judge) return;
    const word = pathWord(board, p);
    onSubmit?.(word, judge(word), p);
  };

  // If the round ends mid-swipe, drop it.
  useEffect(() => {
    if (!interactive) {
      dragging.current = null;
      updatePath([]);
    }
  }, [interactive]);

  // Countdown: shuffle random letters on the shaking dice.
  const [rollFaces, setRollFaces] = useState<string[]>([]);
  useEffect(() => {
    if (!rolling) return;
    const shuffle = () =>
      setRollFaces(board.map(() => ROLL_LETTERS[Math.floor(Math.random() * ROLL_LETTERS.length)]));
    shuffle();
    const t = setInterval(shuffle, 110);
    return () => clearInterval(t);
  }, [rolling, board]);

  const shownPath = path.length ? path : (highlight ?? []);
  const word = path.length ? pathWord(board, path) : '';
  const verdict = word && judge ? judge(word) : null;
  const lineColor = path.length ? (path.length === 1 ? START_COLOR : VERDICT_COLORS[verdict ?? 'invalid']) : highlightColor;
  const points = geom ? shownPath.map((i) => geom.centers[i]).filter(Boolean) : [];

  return (
    <div className="mx-auto w-full max-w-[min(94vw,62dvh,34rem)]">
      {(judge || status) && (
        <div className="mb-2 flex h-12 items-center justify-center" aria-live="polite">
          {word ? (
            <span
              className="comic rounded-xl border-[3px] border-ink px-4 py-1 text-3xl text-white shadow-comic-sm"
              style={{ background: lineColor }}
            >
              {word.toUpperCase()}
            </span>
          ) : (
            status
          )}
        </div>
      )}
      <div
        ref={wrapRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finish(e, false)}
        onPointerCancel={(e) => finish(e, true)}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative grid touch-none gap-1.5 rounded-2xl border-[3px] border-ink bg-ink/85 p-2 sm:gap-2 sm:p-3 shadow-comic-lg select-none ${
          interactive ? 'cursor-pointer' : ''
        }`}
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {board.map((face, i) => {
          const inPath = shownPath.includes(i);
          const isHead = path.length > 0 && path[path.length - 1] === i;
          const text = rolling ? (rollFaces[i] ?? '') : face === 'QU' ? 'Qu' : face;
          return (
            <div
              key={i}
              ref={(el) => {
                tileRefs.current[i] = el;
              }}
              className={`die ${FONT[size]} ${rolling ? 'animate-shake' : ''} ${isHead ? 'scale-[1.06]' : ''}`}
              style={{
                ...(inPath ? { background: lineColor, color: '#fff' } : null),
                ...(rolling ? { animationDelay: `${(i * 37) % 180}ms` } : null),
              }}
            >
              <span className={face === 'QU' && !rolling ? 'text-[0.8em]' : ''}>{text}</span>
            </div>
          );
        })}
        {geom && points.length > 1 && (
          <svg
            aria-hidden
            className="pointer-events-none absolute inset-0"
            width={geom.w}
            height={geom.h}
            viewBox={`0 0 ${geom.w} ${geom.h}`}
          >
            <polyline
              points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={lineColor}
              strokeOpacity={0.55}
              strokeWidth={geom.tile * 0.28}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <polyline
              points={points.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke="#fff"
              strokeOpacity={0.6}
              strokeWidth={geom.tile * 0.05}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}
      </div>
    </div>
  );
}
