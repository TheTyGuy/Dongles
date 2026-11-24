// Panels shared by the lobby and the between-rounds score screen.
import { useState, type ReactNode } from 'react';
import { ColorPicker, PlayerList } from '@/components/PlayerList';
import { QRCode } from '@/components/QRCode';
import { kickPlayer, setColor, startRound, updateSettings } from '@/lib/actions';
import { BOARD_SIZES, MODES, ROUND_COUNTS, ROUND_SECONDS } from '@/lib/boggle';
import type { Game, Player } from '@/lib/types';

type Props = { game: Game; players: Player[]; me: Player; colors: Record<string, string> };

export function InvitePanel({ game, compact = false }: { game: Game; compact?: boolean }) {
  const [note, setNote] = useState('');
  const inviteUrl = typeof window === 'undefined' ? '' : `${window.location.origin}/game?code=${game.code}`;

  async function onShare() {
    const data = { title: 'Dongles', text: `Join my Dongles game. Code: ${game.code}`, url: inviteUrl };
    try {
      if (navigator.share) return await navigator.share(data);
      await navigator.clipboard.writeText(inviteUrl);
      setNote('Invite link copied!');
    } catch {
      /* share sheet dismissed */
    }
  }

  return (
    <section className="panel p-4 text-center">
      <h2 className="comic text-2xl">{compact ? 'More players?' : 'Invite the crew'}</h2>
      <p className="comic mt-1 text-6xl tracking-[0.15em] text-pow [text-shadow:3px_3px_0_var(--color-ink)]">{game.code}</p>
      {!compact && <QRCode value={inviteUrl} className="mx-auto mt-3 h-40 w-40" />}
      <button type="button" className="btn btn-boom btn-sm mt-3" onClick={onShare}>
        Share invite link
      </button>
      {note && <p className="mt-2 text-sm font-bold text-boom">{note}</p>}
    </section>
  );
}

export function PlayersPanel({ game, players, me, colors }: Props) {
  const isHost = me.id === game.hostId;
  return (
    <section className="panel p-4">
      <h2 className="comic text-2xl">Players ({players.length})</h2>
      <div className="mt-2">
        <PlayerList
          players={players}
          colors={colors}
          meId={me.id}
          hostId={game.hostId}
          onKick={isHost ? (p) => confirm(`Remove ${p.name} from the game?`) && kickPlayer(game.code, p.id) : undefined}
        />
      </div>
      <h3 className="comic mt-4 text-xl">Your color</h3>
      <p className="text-sm font-semibold text-muted">Same color as someone else? You'll each get your own shade.</p>
      <div className="mt-2">
        <ColorPicker value={me.color} players={players} onChange={(c) => setColor(game.code, me.id, c)} />
      </div>
    </section>
  );
}

export function SettingsPanel({ game, me }: { game: Game; me: Player }) {
  const isHost = me.id === game.hostId;
  const s = game.settings;
  const midMatch = game.phase === 'scores';
  return (
    <section className="panel p-4">
      <h2 className="comic text-2xl">Match settings</h2>
      {!isHost && <p className="text-sm font-semibold text-muted">The host picks these.</p>}
      <fieldset className="mt-2" disabled={!isHost}>
        <legend className="font-extrabold">Board</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {BOARD_SIZES.map((b) => (
            <OptionButton key={b.size} active={s.size === b.size} onClick={() => updateSettings(game.code, { size: b.size })}>
              {b.label} <span className="text-xs font-bold opacity-75">({b.size * b.size} dice)</span>
            </OptionButton>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-3" disabled={!isHost}>
        <legend className="font-extrabold">Round timer</legend>
        <div className="mt-1 flex flex-wrap gap-2">
          {ROUND_SECONDS.map((sec) => (
            <OptionButton key={sec} active={s.seconds === sec} onClick={() => updateSettings(game.code, { seconds: sec })}>
              {sec < 120 ? `${sec} sec` : `${sec / 60} min`}
            </OptionButton>
          ))}
        </div>
      </fieldset>
      <fieldset className="mt-3" disabled={!isHost}>
        <legend className="font-extrabold">Rounds</legend>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {ROUND_COUNTS.map((n) => {
            const tooFew = midMatch && n > 0 && n < game.round;
            return (
              <OptionButton
                key={n}
                active={s.rounds === n}
                disabled={tooFew}
                small
                onClick={() => updateSettings(game.code, { rounds: n })}
              >
                {n === 0 ? '∞ Until I stop' : n}
              </OptionButton>
            );
          })}
        </div>
      </fieldset>
      <fieldset className="mt-3" disabled={!isHost}>
        <legend className="font-extrabold">Game mode</legend>
        <div className="mt-1 grid gap-2">
          {MODES.map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={s.mode === m.id}
              onClick={() => updateSettings(game.code, { mode: m.id })}
              className={`flex items-start gap-2 rounded-lg border-2 border-ink px-3 py-2 text-left transition-colors disabled:cursor-default ${
                s.mode === m.id ? 'bg-boom text-white shadow-comic-sm' : 'bg-white enabled:hover:bg-paper'
              }`}
            >
              <span aria-hidden className="text-xl leading-tight">
                {m.emoji}
              </span>
              <span>
                <span className="block font-extrabold">{m.label}</span>
                <span className={`block text-sm font-semibold ${s.mode === m.id ? 'text-white/90' : 'text-muted'}`}>{m.hint}</span>
              </span>
            </button>
          ))}
        </div>
      </fieldset>
    </section>
  );
}

/** Host: start the round. Everyone else: who we're waiting on. */
export function StartButton({ game, players, me, label }: Omit<Props, 'colors'> & { label: string }) {
  const isHost = me.id === game.hostId;
  const host = players.find((p) => p.id === game.hostId);
  const [busy, setBusy] = useState(false);
  if (!isHost) return <p className="caption text-xl">Waiting for {host?.name ?? 'the host'} to roll the dice…</p>;
  return (
    <button
      type="button"
      className="btn btn-pow px-10 py-4 text-3xl shadow-comic-lg"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        await startRound(game.code).finally(() => setBusy(false));
      }}
    >
      🎲 {label}
    </button>
  );
}

export function SettingsSummary({ game }: { game: Game }) {
  const s = game.settings;
  const mode = MODES.find((m) => m.id === s.mode);
  return (
    <p className="flex flex-wrap justify-center gap-1.5">
      <span className="chip bg-white">
        {s.size}×{s.size}
      </span>
      <span className="chip bg-white">⏱ {s.seconds < 120 ? `${s.seconds}s` : `${s.seconds / 60} min`}</span>
      <span className="chip bg-white">{s.rounds === 0 ? '∞ rounds' : `${s.rounds} round${s.rounds === 1 ? '' : 's'}`}</span>
      <span className="chip bg-white">
        {mode?.emoji} {mode?.label}
      </span>
    </p>
  );
}

function OptionButton({
  active,
  onClick,
  disabled,
  small = false,
  children,
}: {
  active: boolean;
  onClick: () => void;
  disabled?: boolean;
  small?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border-2 border-ink font-extrabold transition-colors disabled:cursor-default disabled:opacity-40 ${
        small ? 'min-w-10 justify-center px-2.5 py-1' : 'px-3 py-1.5'
      } ${active ? 'bg-boom text-white shadow-comic-sm' : 'bg-white enabled:hover:bg-paper'}`}
    >
      {children}
    </button>
  );
}
