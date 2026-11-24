import type { BoardSize, Mode, RoundSeconds, ScoredWord } from './boggle';

/**
 * lobby   → players join, pick colors, host picks settings
 * playing → the timed round (with a short "rolling the dice" countdown first)
 * scores  → scoreboard + round recap between rounds
 * final   → the match is over: final standings
 */
export type Phase = 'lobby' | 'playing' | 'scores' | 'final';

export interface Settings {
  size: BoardSize;
  seconds: RoundSeconds;
  mode: Mode;
  /** Rounds in the match, 1–10, or 0 for unlimited (until the host ends it). */
  rounds: number;
}

export interface RoundSummary {
  round: number;
  /** playerId → points this round */
  scores: Record<string, number>;
}

/** Everything about the last finished round, for the recap screen. */
export interface RoundRecord extends RoundSummary {
  board: string[];
  mode: Mode;
  /** playerId → their scored words */
  words: Record<string, ScoredWord[]>;
}

export interface Game {
  code: string;
  hostId: string;
  phase: Phase;
  settings: Settings;
  /** Current round number (0 before the first round). */
  round: number;
  /** The current round's tiles, row by row ("QU" is one tile). */
  board: string[];
  /** The mode the current round is played in (settings can change between rounds). */
  roundMode: Mode;
  /** Epoch ms: the board is revealed at startsAt and locks at endsAt. */
  startsAt: number;
  endsAt: number;
  /** Every finished round this match. */
  history: RoundSummary[];
  last: RoundRecord | null;
  createdAt: number;
}

export interface Player {
  id: string;
  name: string;
  /** A color id from lib/colors.ts. Shared picks get shades by join order. */
  color: string;
  joinedAt: number;
  /** roundKey(round) → words found that round */
  found: Record<string, string[]>;
}

/** "First come, first served" mode: who claimed a word first. One per word per round. */
export interface Claim {
  word: string;
  playerId: string;
  round: number;
  at: number;
}

/** Key for a round's words in Player.found ("r3"). */
export const roundKey = (round: number) => `r${round}`;
