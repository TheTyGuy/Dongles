import { PLAYER_COLORS } from '@/lib/colors';
import type { Player } from '@/lib/types';

export function PlayerDot({ color, size = 'md' }: { color: string; size?: 'sm' | 'md' }) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-full border-2 border-ink ${size === 'sm' ? 'h-3 w-3' : 'h-4 w-4'}`}
      style={{ background: color }}
    />
  );
}

export function PlayerList({
  players,
  colors,
  meId,
  hostId,
  onKick,
}: {
  players: Player[];
  colors: Record<string, string>;
  meId: string;
  hostId: string;
  onKick?: (player: Player) => void;
}) {
  return (
    <ul className="space-y-1.5">
      {players.map((p) => (
        <li key={p.id} className="flex items-center gap-2 rounded-lg border-2 border-ink bg-white px-2.5 py-1.5">
          <PlayerDot color={colors[p.id]} />
          <span className="min-w-0 flex-1 truncate font-extrabold">
            {p.name}
            {p.id === meId && <span className="font-semibold text-muted"> (you)</span>}
          </span>
          {p.id === hostId && (
            <span className="chip bg-zap" title="Host">
              👑 host
            </span>
          )}
          {onKick && p.id !== meId && (
            <button
              type="button"
              onClick={() => onKick(p)}
              className="rounded px-1.5 text-lg font-black text-muted hover:bg-pow hover:text-white"
              aria-label={`Remove ${p.name}`}
            >
              ×
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Pick your color. Swatches show how many players are already on each one. */
export function ColorPicker({
  value,
  players,
  onChange,
}: {
  value: string;
  players?: Player[];
  onChange: (color: string) => void;
}) {
  return (
    <div role="radiogroup" aria-label="Your color" className="flex flex-wrap gap-2">
      {PLAYER_COLORS.map((c) => {
        const count = players?.filter((p) => p.color === c.id).length ?? 0;
        const active = value === c.id;
        return (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={`${c.name}${count ? `, ${count} player${count === 1 ? '' : 's'}` : ''}`}
            title={c.name}
            onClick={() => onChange(c.id)}
            className={`relative h-10 w-10 rounded-full border-[3px] border-ink transition-transform ${
              active ? 'scale-110 shadow-comic-sm ring-4 ring-ink/25' : 'hover:scale-105'
            }`}
            style={{ background: c.hex }}
          >
            {active && (
              <span aria-hidden className="absolute inset-0 grid place-items-center text-lg font-black text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.7)]">
                ✓
              </span>
            )}
            {count > 0 && !active && (
              <span
                aria-hidden
                className="absolute -right-1.5 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full border-2 border-ink bg-white px-1 text-[0.7rem] font-black"
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
