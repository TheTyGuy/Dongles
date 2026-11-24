import Head from 'next/head';
import Link from 'next/link';
import { Logo } from '@/components/Burst';
import { MODES } from '@/lib/boggle';

const SCORING = [
  ['3–4 letters', 1],
  ['5 letters', 2],
  ['6 letters', 3],
  ['7 letters', 5],
  ['8+ letters', 11],
] as const;

const LINES = [
  { color: 'var(--color-good)', label: 'Green', text: "A real word you haven't found yet. Let go to score it." },
  { color: 'var(--color-bad)', label: 'Red', text: 'Not a word (or shorter than 3 letters).' },
  { color: 'var(--color-used)', label: 'Grey', text: 'A real word you already found.' },
  { color: 'var(--color-taken)', label: 'Black', text: 'First come, first served mode: someone else already claimed it.' },
];

export default function Rules() {
  return (
    <>
      <Head>
        <title>How to play · Dongles</title>
      </Head>
      <main className="mx-auto max-w-3xl px-4 pt-6 pb-16">
        <Link href="/" aria-label="Dongles home" className="mx-auto block w-fit">
          <Logo size="sm" />
        </Link>
        <h1 className="scene-sign comic mt-6 text-center text-4xl">How to play</h1>

        <section className="panel mt-6 space-y-3 p-5">
          <h2 className="comic text-2xl">The basics</h2>
          <ul className="list-disc space-y-1.5 pl-5 font-semibold">
            <li>The host starts a game and shares the code. Everyone joins on their own phone and picks a color.</li>
            <li>Each round the dice are rolled and everyone gets the same board.</li>
            <li>
              Swipe across letters that touch, including diagonally, to spell a word. Each die can only be used once per
              word. Slide back over the last letter to undo it.
            </li>
            <li>Words must be at least 3 letters. &ldquo;Qu&rdquo; is one die and counts as two letters.</li>
            <li>Rounds last 60 seconds by default (90 or 180 in the settings). After each round, the scoreboard shows everyone's round and total points.</li>
            <li>A match is 3 rounds by default. The host can pick 1 to 10, or keep going until they end it.</li>
          </ul>
        </section>

        <section className="panel mt-5 p-5">
          <h2 className="comic text-2xl">The swipe line</h2>
          <ul className="mt-2 space-y-2">
            {LINES.map((l) => (
              <li key={l.label} className="flex items-start gap-3 font-semibold">
                <span className="comic mt-0.5 w-16 shrink-0 rounded-md border-2 border-ink py-0.5 text-center text-white" style={{ background: l.color }}>
                  {l.label}
                </span>
                {l.text}
              </li>
            ))}
          </ul>
        </section>

        <section className="panel mt-5 p-5">
          <h2 className="comic text-2xl">Scoring</h2>
          <table className="mt-2 w-full max-w-xs font-bold">
            <tbody>
              {SCORING.map(([len, pts]) => (
                <tr key={len} className="border-b-2 border-ink/15">
                  <td className="py-1">{len}</td>
                  <td className="py-1 text-right">
                    {pts} point{pts === 1 ? '' : 's'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="panel mt-5 p-5">
          <h2 className="comic text-2xl">Game modes</h2>
          <ul className="mt-2 space-y-3">
            {MODES.map((m) => (
              <li key={m.id}>
                <h3 className="font-extrabold">
                  <span aria-hidden>{m.emoji}</span> {m.label}
                </h3>
                <p className="font-semibold text-muted">{m.hint}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel mt-5 p-5">
          <h2 className="comic text-2xl">After each round</h2>
          <p className="mt-1 font-semibold">
            The results screen shows the board and everyone's words. Tap a word to trace it on the board. Hit{' '}
            <strong>Show all words</strong> to see every word that was hiding in the dice and how close you came to a
            perfect score.
          </p>
        </section>

        <p className="on-scene mt-8 text-center font-bold">
          <Link href="/" className="underline decoration-pow decoration-[3px] underline-offset-4">
            Start playing
          </Link>
        </p>
      </main>
    </>
  );
}
