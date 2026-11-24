import { useMemo, useRef, useState } from 'react';
import { Board } from '@/components/Board';
import { PlayerDot } from '@/components/PlayerList';
import { judgeWord, submitWord, type Verdict } from '@/lib/actions';
import { MODES, totalPoints, wordPoints, type Dictionary } from '@/lib/boggle';
import { useNow } from '@/lib/useGame';
import { roundKey, type Claim, type Game, type Player } from '@/lib/types';

type Props = {
  game: Game;
  players: Player[];
  me: Player;
  colors: Record<string, string>;
  dict: Dictionary | null;
  claims: Claim[];
};

type Toast = { key: number; text: string; tone: Verdict | 'info' };

const TOAST_BG: Record<Toast['tone'], string> = {
  new: 'bg-[var(--color-good)] text-white',
  mine: 'bg-[var(--color-used)] text-white',
  taken: 'bg-[var(--color-taken)] text-white',
  invalid: 'bg-[var(--color-bad)] text-white',
  info: 'bg-white',
};

export function Playing({ game, players, me, colors, dict, claims }: Props) {
  const now = useNow(200);
  const rk = roundKey(game.round);
  const first = game.roundMode === 'first';
  const counting = now < game.startsAt;
  const left = Math.max(0, game.endsAt - now);
  const over = left <= 0;

  // Words this phone just found, shown before the database confirms them.
  const [pending, setPending] = useState<{ round: number; words: string[] }>({ round: game.round, words: [] });
  const pendingWords = pending.round === game.round ? pending.words : [];
  const [toast, setToast] = useState<Toast | null>(null);
  const toastKey = useRef(0);
  const say = (text: string, tone: Toast['tone']) => setToast({ key: ++toastKey.current, text, tone });

  const nameOf = useMemo(() => new Map(players.map((p) => [p.id, p.name])), [players]);
  const savedMine = useMemo(
    () => (first ? claims.filter((c) => c.playerId === me.id).map((c) => c.word) : (me.found[rk] ?? [])),
    [first, claims, me, rk],
  );
  const mineList = useMemo(() => [...new Set([...savedMine, ...pendingWords])], [savedMine, pendingWords]);
  const mine = useMemo(() => new Set(mineList), [mineList]);
  const claimedByOthers = useMemo(
    () => new Map(claims.filter((c) => c.playerId !== me.id).map((c) => [c.word, c.playerId])),
    [claims, me.id],
  );
  const othersSet = useMemo(() => new Set(claimedByOthers.keys()), [claimedByOthers]);

  const judge = (word: string) => judgeWord(word, dict, mine, othersSet);

  async function onSubmit(word: string, verdict: Verdict) {
    if (word.length < 2) return;
    const W = word.toUpperCase();
    if (verdict === 'invalid') return say(word.length < 3 ? 'Too short' : `${W}? Not a word`, 'invalid');
    if (verdict === 'mine') return say(`Already got ${W}`, 'mine');
    if (verdict === 'taken') return say(`${nameOf.get(claimedByOthers.get(word) ?? '') ?? 'Someone'} has ${W}`, 'taken');
    if (Date.now() > game.endsAt) return;
    setPending((p) => ({ round: game.round, words: [...(p.round === game.round ? p.words : []), word] }));
    const pts = wordPoints(word);
    say(`+${pts} ${W}`, 'new');
    navigator.vibrate?.([12, 40, 18]);
    const result = await submitWord(game, me.id, word).catch(() => 'error' as const);
    if (result !== 'ok') {
      setPending((p) => ({ ...p, words: p.words.filter((w) => w !== word) }));
      if (result === 'taken') say(`Too slow! ${W} was just taken`, 'taken');
      else if (result === 'error') say(`Couldn't save ${W}. Check your connection.`, 'invalid');
    }
  }

  // Live standings strip: word counts (and points where they're already final).
  const strip = players.map((p) => {
    const words = first ? claims.filter((c) => c.playerId === p.id).map((c) => c.word) : (p.found[rk] ?? []);
    return { p, count: words.length, points: totalPoints(words) };
  });

  const total = game.endsAt - game.startsAt;
  const secs = Math.ceil((counting ? total : left) / 1000);
  const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`;
  const hurry = !over && left <= 10_000;
  const mode = MODES.find((m) => m.id === game.roundMode);
  const myPoints = totalPoints(mineList);
  const roundLabel = game.settings.rounds ? `Round ${game.round} of ${game.settings.rounds}` : `Round ${game.round}`;

  let status: React.ReactNode;
  if (counting) status = <span className="caption text-2xl">Rolling the dice… {Math.ceil((game.startsAt - now) / 1000)}</span>;
  else if (over) status = <span className="caption animate-pop-in text-2xl">Time's up! Adding up scores…</span>;
  else if (toast)
    status = (
      <span key={toast.key} className={`comic animate-word-in rounded-xl border-[3px] border-ink px-3 py-1 text-2xl shadow-comic-sm ${TOAST_BG[toast.tone]}`}>
        {toast.text}
      </span>
    );
  else status = <span className="on-scene font-bold text-muted">Swipe across touching letters</span>;

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <div>
        <div className="panel mx-auto mb-3 flex max-w-[min(94vw,62dvh,34rem)] items-center gap-3 px-3 py-2">
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-extrabold text-muted">
              {roundLabel} · {mode?.emoji} {mode?.label}
            </p>
            <div className="mt-1 h-3 overflow-hidden rounded-full border-2 border-ink bg-paper">
              <div
                className={`h-full transition-[width] duration-200 ease-linear ${hurry ? 'bg-pow' : 'bg-zing'}`}
                style={{ width: `${counting ? 100 : (left / total) * 100}%` }}
              />
            </div>
          </div>
          <span
            className={`comic min-w-[4.5ch] text-right text-4xl tabular-nums ${hurry ? 'animate-wobble text-pow' : ''}`}
            aria-label="Time left"
          >
            {clock}
          </span>
        </div>

        <Board board={game.board} judge={judge} onSubmit={onSubmit} disabled={over || !dict} rolling={counting} status={status} />
        {!dict && <p className="on-scene mt-2 text-center font-bold">Loading the dictionary…</p>}

        <ul className="mx-auto mt-4 flex max-w-[min(94vw,62dvh,34rem)] flex-wrap justify-center gap-1.5">
          {strip.map(({ p, count, points }) => (
            <li key={p.id} className={`chip bg-white ${p.id === me.id ? 'ring-2 ring-ink' : ''}`}>
              <PlayerDot color={colors[p.id]} size="sm" />
              <span className="max-w-[8rem] truncate">{p.name}</span>
              <span className="text-muted">
                {count} word{count === 1 ? '' : 's'}
                {first && ` · ${points} pts`}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <section className="panel p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="comic text-2xl">{first ? 'Claimed words' : 'Your words'}</h2>
          <span className="chip bg-zap">
            {mineList.length} word{mineList.length === 1 ? '' : 's'} · {myPoints} pts
          </span>
        </div>
        {game.roundMode === 'cancel' && (
          <p className="text-sm font-semibold text-muted">Words someone else also found won't count. You'll see which at the end.</p>
        )}
        {first ? (
          <WordChips
            words={[...claims.map((c) => ({ word: c.word, by: c.playerId })), ...pendingWords.filter((w) => !claims.some((c) => c.word === w)).map((w) => ({ word: w, by: me.id }))]
              .reverse()
              .map(({ word, by }) => ({ word, color: colors[by], mine: by === me.id, title: nameOf.get(by) }))}
            empty="No words claimed yet. Be first!"
          />
        ) : (
          <WordChips words={[...mineList].reverse().map((word) => ({ word, mine: true }))} empty="Nothing yet. Start swiping!" />
        )}
      </section>
    </div>
  );
}

function WordChips({
  words,
  empty,
}: {
  words: { word: string; color?: string; mine: boolean; title?: string }[];
  empty: string;
}) {
  if (words.length === 0) return <p className="mt-3 font-semibold text-muted">{empty}</p>;
  return (
    <ul className="mt-3 flex max-h-[50dvh] flex-wrap gap-1.5 overflow-y-auto pr-1">
      {words.map(({ word, color, mine, title }) => (
        <li
          key={word}
          title={title}
          className={`animate-word-in inline-flex items-center gap-1 rounded-lg border-2 border-ink px-2 py-0.5 font-extrabold uppercase ${
            color ? 'text-white [text-shadow:0_1px_1px_rgb(0_0_0/0.45)]' : 'bg-white'
          } ${mine && color ? 'ring-2 ring-ink ring-offset-1' : ''}`}
          style={color ? { background: color } : undefined}
        >
          {word}
          <span className={`text-xs ${color ? 'text-white/85' : 'text-muted'}`}>{wordPoints(word)}</span>
        </li>
      ))}
    </ul>
  );
}
