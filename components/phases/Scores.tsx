import { useEffect, useMemo, useState } from 'react';
import { Board } from '@/components/Board';
import { Burst } from '@/components/Burst';
import { PlayerDot } from '@/components/PlayerList';
import { InvitePanel, SettingsPanel, SettingsSummary, StartButton } from '@/components/lobby';
import { backToLobby, endMatch, totals } from '@/lib/actions';
import { MODES, findPath, rankPlayers, solveBoard, wordPoints, type Dictionary, type ScoredWord } from '@/lib/boggle';
import { useSkin } from '@/lib/useSkin';
import type { Game, Player, RoundRecord } from '@/lib/types';

type Props = { game: Game; players: Player[]; me: Player; colors: Record<string, string>; dict: Dictionary | null };

const MEDALS = ['🥇', '🥈', '🥉'];

export function Scores({ game, players, me, colors, dict }: Props) {
  const final = game.phase === 'final';
  const isHost = me.id === game.hostId;
  const totalById = totals(game);
  const roundScores = game.last?.round === game.round ? game.last.scores : {};
  const ranked = rankPlayers(players, totalById);
  const winners = ranked.filter((r) => r.place === 1 && r.total > 0);
  const [showSettings, setShowSettings] = useState(false);
  const skin = useSkin();

  // Confetti for the champion(s).
  useEffect(() => {
    if (!final || winners.length === 0) return;
    let cancelled = false;
    import('canvas-confetti').then(({ default: confetti }) => {
      if (cancelled || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      confetti({ particleCount: 160, spread: 90, origin: { y: 0.35 }, colors: skin.confetti });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [final]);

  const leftToPlay = game.settings.rounds === 0 ? null : game.settings.rounds - game.round;

  return (
    <div className="space-y-6">
      {final ? (
        <Burst className="mx-auto aspect-square w-[min(88vw,22rem)] animate-pop-in" spin>
          <p className="comic text-2xl">Match over!</p>
          <p className="comic max-w-[12rem] text-4xl leading-tight text-pow [text-shadow:2px_2px_0_var(--color-ink)]">
            {winners.length === 0
              ? 'No winner'
              : winners.length === 1
                ? `${winners[0].player.name} wins!`
                : `Tie: ${winners.map((w) => w.player.name).join(' & ')}`}
          </p>
          {winners[0] && <p className="comic text-xl">{winners[0].total} points</p>}
        </Burst>
      ) : (
        <h1 className="scene-sign comic text-center text-4xl">
          Round {game.round}
          {game.settings.rounds ? ` of ${game.settings.rounds}` : ''} results
        </h1>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-start">
        <div className="space-y-5">
          <section className="panel p-4">
            <h2 className="comic text-2xl">{final ? 'Final standings' : 'Scoreboard'}</h2>
            <table className="mt-2 w-full border-separate border-spacing-y-1.5">
              <thead>
                <tr className="text-left text-xs font-black tracking-wide text-muted uppercase">
                  <th className="w-10 pl-2">#</th>
                  <th>Player</th>
                  <th className="text-right">Round</th>
                  <th className="pr-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map(({ player: p, place, total }) => (
                  <tr key={p.id} className={`${p.id === me.id ? 'bg-zap/40' : 'bg-white'} [&>td]:border-y-2 [&>td]:border-ink`}>
                    <td className="comic rounded-l-lg border-l-2 pl-2 text-xl">{MEDALS[place - 1] ?? place}</td>
                    <td className="max-w-0 py-1.5">
                      <span className="flex items-center gap-2 font-extrabold">
                        <PlayerDot color={colors[p.id]} />
                        <span className="truncate">{p.name}</span>
                      </span>
                    </td>
                    <td className="text-right font-extrabold text-muted tabular-nums">+{roundScores[p.id] ?? 0}</td>
                    <td className="comic rounded-r-lg border-r-2 pr-3 text-right text-2xl tabular-nums">{total}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {game.history.length > 1 && <History game={game} players={players} colors={colors} />}
          </section>

          <section className="space-y-3 text-center">
            {final ? (
              isHost ? (
                <div className="flex flex-wrap justify-center gap-3">
                  <StartButton game={game} players={players} me={me} label="Rematch" />
                  <button type="button" className="btn btn-plain" onClick={() => backToLobby(game.code)}>
                    Back to lobby
                  </button>
                </div>
              ) : (
                <p className="caption text-xl">Waiting for the host to start a rematch…</p>
              )
            ) : (
              <>
                {leftToPlay !== null && (
                  <p className="on-scene font-extrabold">
                    {leftToPlay === 1 ? 'One round left!' : `${leftToPlay} rounds left`}
                  </p>
                )}
                <SettingsSummary game={game} />
                <StartButton game={game} players={players} me={me} label="Next round" />
                {isHost && (
                  <div className="flex flex-wrap justify-center gap-2">
                    <button type="button" className="btn btn-plain btn-sm" onClick={() => setShowSettings((v) => !v)}>
                      {showSettings ? 'Hide settings' : 'Change settings'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-plain btn-sm"
                      onClick={() => confirm('End the match now and show the final standings?') && endMatch(game.code)}
                    >
                      End match
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          {showSettings && !final && <SettingsPanel game={game} me={me} />}
          {!final && <InvitePanel game={game} compact />}
        </div>

        {game.last && <RoundRecap record={game.last} players={players} me={me} colors={colors} dict={dict} />}
      </div>
    </div>
  );
}

/** Round-by-round points, once there's more than one round. */
function History({ game, players, colors }: { game: Game; players: Player[]; colors: Record<string, string> }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mt-3">
      <button type="button" className="text-sm font-bold text-muted underline" onClick={() => setOpen((v) => !v)}>
        {open ? 'Hide' : 'Show'} round-by-round
      </button>
      {open && (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="font-black text-muted">
                <th className="text-left">Player</th>
                {game.history.map((h) => (
                  <th key={h.round} className="px-1.5 text-right">
                    R{h.round}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {players.map((p) => (
                <tr key={p.id} className="font-bold">
                  <td className="py-0.5">
                    <span className="flex items-center gap-1.5">
                      <PlayerDot color={colors[p.id]} size="sm" />
                      <span className="max-w-[7rem] truncate">{p.name}</span>
                    </span>
                  </td>
                  {game.history.map((h) => (
                    <td key={h.round} className="px-1.5 text-right tabular-nums">
                      {h.scores[p.id] ?? '–'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** The last round's board, everyone's words, and (toggle) every word that was there to find. */
function RoundRecap({
  record,
  players,
  me,
  colors,
  dict,
}: {
  record: RoundRecord;
  players: Player[];
  me: Player;
  colors: Record<string, string>;
  dict: Dictionary | null;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const solution = useMemo(() => (dict ? solveBoard(record.board, dict) : null), [dict, record.board]);
  const possiblePoints = useMemo(() => (solution ? [...solution.keys()].reduce((s, w) => s + wordPoints(w), 0) : 0), [solution]);

  // word → who found it (scored or cancelled)
  const finders = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const [pid, words] of Object.entries(record.words))
      for (const w of words) if (w.status !== 'invalid') m.set(w.word, [...(m.get(w.word) ?? []), pid]);
    return m;
  }, [record.words]);

  const path = selected ? (solution?.get(selected) ?? findPath(record.board, selected)) : null;
  const pickColor = selected ? (colors[finders.get(selected)?.[0] ?? ''] ?? 'var(--color-boom)') : undefined;
  const mode = MODES.find((m) => m.id === record.mode);
  const order = [...players].sort((a, b) => (record.scores[b.id] ?? 0) - (record.scores[a.id] ?? 0));
  const myWords = (record.words[me.id] ?? []).filter((w) => w.status !== 'invalid');
  const myPoints = record.scores[me.id] ?? 0;
  const foundByAnyone = solution ? [...solution.keys()].filter((w) => finders.has(w)).length : 0;
  const toggle = (w: string) => setSelected((s) => (s === w ? null : w));

  return (
    <section className="panel p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="comic text-2xl">Round {record.round} board</h2>
        <span className="chip bg-white">
          {mode?.emoji} {mode?.label}
        </span>
      </div>
      <p className="text-sm font-semibold text-muted">Tap any word to trace it on the board.</p>
      <div className="mx-auto mt-3 max-w-[18rem]">
        <Board board={record.board} highlight={path} highlightColor={pickColor} />
      </div>

      <div className="mt-4 space-y-3">
        {order.map((p) => {
          const words = (record.words[p.id] ?? []).filter((w) => w.status !== 'invalid');
          return (
            <div key={p.id}>
              <h3 className="flex items-center gap-2 font-extrabold">
                <PlayerDot color={colors[p.id]} />
                <span className="truncate">{p.name}</span>
                <span className="text-sm text-muted">
                  {words.length} word{words.length === 1 ? '' : 's'} · {record.scores[p.id] ?? 0} pts
                </span>
              </h3>
              {words.length > 0 ? (
                <ul className="mt-1 flex flex-wrap gap-1">
                  {sortWords(words).map((w) => (
                    <WordChip key={w.word} word={w} color={colors[p.id]} selected={selected === w.word} onClick={() => toggle(w.word)} />
                  ))}
                </ul>
              ) : (
                <p className="text-sm font-semibold text-muted">No words this round.</p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 border-t-2 border-dashed border-ink/30 pt-4">
        <button type="button" className="btn btn-zap w-full" onClick={() => setShowAll((v) => !v)} disabled={!solution} aria-expanded={showAll}>
          {showAll ? 'Hide all words' : solution ? `Show all ${solution.size} words (${possiblePoints} pts)` : 'Finding every word…'}
        </button>
        {showAll && solution && (
          <div className="mt-3">
            <p className="font-extrabold">
              You found {myWords.length} of {solution.size} words and scored {myPoints} of {possiblePoints} possible points (
              {possiblePoints ? Math.round((myPoints / possiblePoints) * 100) : 0}%).
            </p>
            <p className="text-sm font-semibold text-muted">
              Everyone together found {foundByAnyone} of {solution.size}. Colored words were found; dots show who found them.
            </p>
            {groupByLength([...solution.keys()]).map(([len, words]) => (
              <div key={len} className="mt-3">
                <h4 className="text-sm font-black tracking-wide text-muted uppercase">
                  {len >= 8 ? '8+' : len} letters · {wordPoints('x'.repeat(len))} pt{wordPoints('x'.repeat(len)) === 1 ? '' : 's'} each
                </h4>
                <ul className="mt-1 flex flex-wrap gap-1">
                  {words.map((w) => {
                    const by = finders.get(w) ?? [];
                    return (
                      <li key={w}>
                        <button
                          type="button"
                          onClick={() => toggle(w)}
                          aria-pressed={selected === w}
                          className={`inline-flex items-center gap-1 rounded-md border-2 px-1.5 py-0.5 text-sm font-extrabold uppercase ${
                            by.length ? 'border-ink bg-white' : 'border-ink/30 bg-paper/60 text-muted'
                          } ${selected === w ? 'ring-2 ring-boom ring-offset-1' : ''} ${by.includes(me.id) ? 'shadow-comic-sm' : ''}`}
                        >
                          {w}
                          {by.map((pid) => (
                            <PlayerDot key={pid} color={colors[pid] ?? '#999'} size="sm" />
                          ))}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function WordChip({ word, color, selected, onClick }: { word: ScoredWord; color: string; selected: boolean; onClick: () => void }) {
  const cancelled = word.status === 'cancelled';
  return (
    <li>
      <button
        type="button"
        onClick={onClick}
        aria-pressed={selected}
        title={cancelled ? 'Someone else found it too: no points' : undefined}
        className={`inline-flex items-center gap-1 rounded-md border-2 border-ink px-1.5 py-0.5 text-sm font-extrabold uppercase ${
          cancelled ? 'bg-paper text-muted line-through' : 'text-white [text-shadow:0_1px_1px_rgb(0_0_0/0.45)]'
        } ${selected ? 'ring-2 ring-ink ring-offset-1' : ''}`}
        style={cancelled ? undefined : { background: color }}
      >
        {word.word}
        <span className={`text-xs ${cancelled ? '' : 'text-white/85'}`}>{word.points}</span>
      </button>
    </li>
  );
}

const sortWords = (ws: ScoredWord[]) => [...ws].sort((a, b) => b.word.length - a.word.length || a.word.localeCompare(b.word));

/** Longest words first; 8+ letters share a group since they score the same. */
function groupByLength(words: string[]): [number, string[]][] {
  const groups = new Map<number, string[]>();
  for (const w of words) {
    const k = Math.min(w.length, 8);
    groups.set(k, [...(groups.get(k) ?? []), w]);
  }
  return [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([len, ws]) => [len, ws.sort((a, b) => b.length - a.length || a.localeCompare(b))]);
}
