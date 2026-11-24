import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Logo } from '@/components/Burst';
import { Lobby } from '@/components/phases/Lobby';
import { Playing } from '@/components/phases/Playing';
import { Scores } from '@/components/phases/Scores';
import { FINISH_GRACE_MS, MAX_NAME_LENGTH, finishRound, joinGame, leaveGame } from '@/lib/actions';
import { normalizeCode } from '@/lib/boggle';
import { playerColors } from '@/lib/colors';
import { useDictionary } from '@/lib/useDictionary';
import { useClaims, useGame, useUserId } from '@/lib/useGame';
import { useRememberedName } from '@/lib/useRememberedName';

/** If the host's phone is asleep at the buzzer, someone else closes the round after this. */
const BACKUP_FINISH_MS = 6000;

export default function GamePage() {
  const router = useRouter();
  const code = router.isReady && typeof router.query.code === 'string' ? normalizeCode(router.query.code) : null;
  const uid = useUserId();
  const { game, players } = useGame(code);
  const dict = useDictionary();
  const me = players?.find((p) => p.id === uid);
  const colors = useMemo(() => playerColors(players ?? []), [players]);
  const claims = useClaims(code, game?.round ?? 0, game?.phase === 'playing' && game.roundMode === 'first');

  useEffect(() => {
    if (router.isReady && !code) router.replace('/');
  }, [router, code]);

  // Close the round after the buzzer. The host's phone does it (after a short grace
  // for last-second words to land); everyone else steps in if the host is asleep.
  // The transaction makes sure it only happens once.
  const finishing = useRef<{ round: number; at: number } | null>(null);
  useEffect(() => {
    if (!game || game.phase !== 'playing' || !dict || !uid) return;
    const delay = uid === game.hostId ? FINISH_GRACE_MS : BACKUP_FINISH_MS;
    const tick = () => {
      const now = Date.now();
      if (now < game.endsAt + delay) return;
      const f = finishing.current;
      if (f && f.round === game.round && now - f.at < 5000) return; // already trying
      finishing.current = { round: game.round, at: now };
      finishRound(game.code, game.round, dict).catch(() => {});
    };
    tick();
    const t = setInterval(tick, 500);
    return () => clearInterval(t);
  }, [game, dict, uid]);

  // A new screen starts at the top.
  const phase = game?.phase;
  useEffect(() => {
    if (phase) window.scrollTo({ top: 0 });
  }, [phase, game?.round]);

  async function onLeave() {
    if (!code || !uid || !confirm('Leave this game?')) return;
    await leaveGame(code, uid);
    router.push('/');
  }

  let body: React.ReactNode;
  if (!code || game === undefined || players === undefined || !uid) {
    body = <Centered>Loading…</Centered>;
  } else if (game === null) {
    body = (
      <Centered>
        <p>No game with code {code}.</p>
        <Link href="/" className="btn btn-boom mt-4">
          Back home
        </Link>
      </Centered>
    );
  } else if (!me) {
    body = <JoinForm code={code} />;
  } else if (game.phase === 'lobby') {
    body = <Lobby game={game} players={players} me={me} colors={colors} />;
  } else if (game.phase === 'playing') {
    body = <Playing key={game.round} game={game} players={players} me={me} colors={colors} dict={dict} claims={claims} />;
  } else {
    body = <Scores game={game} players={players} me={me} colors={colors} dict={dict} />;
  }

  return (
    <>
      <Head>
        <title>{code ? `Dongles · ${code}` : 'Dongles'}</title>
      </Head>
      <header className="sticky top-0 z-20 border-b-[3px] border-ink bg-paper/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <Link href="/" aria-label="Dongles home">
            <Logo size="sm" />
          </Link>
          {code && <span className="chip comic bg-white text-lg tracking-widest">{code}</span>}
          <span className="flex-1" />
          {me && (
            <>
              <span className="hidden items-center gap-1.5 truncate font-extrabold sm:inline-flex">
                <span aria-hidden className="inline-block h-3.5 w-3.5 rounded-full border-2 border-ink" style={{ background: colors[me.id] }} />
                {me.name}
              </span>
              <button type="button" className="btn btn-plain btn-sm" onClick={onLeave}>
                Leave
              </button>
            </>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-4 pb-16">{body}</main>
    </>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return <div className="on-scene comic flex flex-col items-center py-24 text-center text-3xl">{children}</div>;
}

function JoinForm({ code }: { code: string }) {
  const [name, setName] = useRememberedName();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await joinGame(code, name);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="panel mx-auto mt-6 max-w-sm p-5 shadow-comic-lg">
      <h1 className="comic text-3xl">
        Join game <span className="text-pow">{code}</span>
      </h1>
      <label htmlFor="join-name" className="mt-3 block font-extrabold">
        Your name
      </label>
      <input
        id="join-name"
        className="input mt-1"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="nickname"
        autoFocus
        onChange={(e) => setName(e.target.value)}
      />
      <button className="btn btn-pow mt-4 w-full text-2xl" disabled={!name.trim() || busy}>
        {busy ? 'Joining…' : "I'm in!"}
      </button>
      {error && (
        <p role="alert" className="mt-3 font-bold text-pow">
          {error}
        </p>
      )}
    </form>
  );
}
