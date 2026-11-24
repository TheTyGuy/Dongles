// Pure game rules: dice, boards, the solver, scoring and the three game modes.
// No storage or UI in here, so it's all unit-tested in boggle.test.ts.

export type BoardSize = 4 | 5 | 6;
export type Mode = 'all' | 'cancel' | 'first';
export type RoundSeconds = 60 | 90 | 180;

export const BOARD_SIZES: { size: BoardSize; label: string }[] = [
  { size: 4, label: '4×4' },
  { size: 5, label: '5×5' },
  { size: 6, label: '6×6' },
];

export const ROUND_SECONDS: RoundSeconds[] = [60, 90, 180];

/** 0 means unlimited: play until the host ends the match. */
export const ROUND_COUNTS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0];

export const MODES: { id: Mode; label: string; emoji: string; hint: string }[] = [
  { id: 'all', label: 'Every word counts', emoji: '📚', hint: 'Score every word you find, no matter who else found it.' },
  { id: 'cancel', label: 'Cancel out', emoji: '✂️', hint: 'Classic rules: a word more than one player found scores nothing for anyone.' },
  { id: 'first', label: 'First come, first served', emoji: '🏃', hint: "Once someone finds a word it's theirs. Everyone sees every claimed word live." },
];

export const MIN_WORD_LENGTH = 3;

// 4×4: the modern 16-dice set. "Q" faces are played as "Qu".
const DICE_4 = [
  'AAEEGN', 'ABBJOO', 'ACHOPS', 'AFFKPS', 'AOOTTW', 'CIMOTU', 'DEILRX', 'DELRVY',
  'DISTTY', 'EEGHNW', 'EEINSU', 'EHRTVW', 'EIOSST', 'ELRTTY', 'HIMNQU', 'HLNNRZ',
];

// 5×5: the 25-dice "big" set.
const DICE_5 = [
  'AAAFRS', 'AAEEEE', 'AAFIRS', 'ADENNN', 'AEEEEM', 'AEEGMU', 'AEGMNN', 'AFIRSY',
  'BJKQXZ', 'CCENST', 'CEIILT', 'CEILPT', 'CEIPST', 'DDHNOT', 'DHHLOR', 'DHLNOR',
  'DHLNOR', 'EIIITT', 'EMOTTT', 'ENSSSU', 'FIPRSY', 'GORRVW', 'IPRRRY', 'NOOTUW',
  'OOOTTU',
];

// 6×6: the big set plus 11 extra dice weighted toward common letters.
const DICE_6 = [
  ...DICE_5,
  'AAEIOU', 'ABDELR', 'CDLMNS', 'EGHLRT', 'EINRST', 'AEHMRS',
  'BCDGPT', 'EIKLNO', 'AILNST', 'DEINRS', 'EEORST',
];

export const DICE: Record<BoardSize, string[]> = { 4: DICE_4, 5: DICE_5, 6: DICE_6 };

/** A tile's text as shown and as spelled: "Q" is always "QU". */
export const faceText = (letter: string) => (letter === 'Q' ? 'QU' : letter);

/** Shake the dice: shuffle which die goes where, then roll each one. */
export function rollBoard(size: BoardSize, random: () => number = Math.random): string[] {
  const dice = [...DICE[size]];
  for (let i = dice.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [dice[i], dice[j]] = [dice[j], dice[i]];
  }
  return dice.map((die) => faceText(die[Math.floor(random() * die.length)]));
}

export const boardSize = (board: string[]) => Math.round(Math.sqrt(board.length)) as BoardSize;

/** Two tiles touch if they share an edge or a corner. */
export function adjacent(a: number, b: number, size: number): boolean {
  if (a === b) return false;
  const dr = Math.abs(Math.floor(a / size) - Math.floor(b / size));
  const dc = Math.abs((a % size) - (b % size));
  return dr <= 1 && dc <= 1;
}

export function neighbors(i: number, size: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  const out: number[] = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr;
      const cc = c + dc;
      if (rr >= 0 && rr < size && cc >= 0 && cc < size) out.push(rr * size + cc);
    }
  }
  return out;
}

/** The word a path of tiles spells, lowercase. */
export const pathWord = (board: string[], path: number[]) => path.map((i) => board[i]).join('').toLowerCase();

/** A path is legal if every step touches the last and no tile repeats. */
export function validPath(path: number[], size: number): boolean {
  if (new Set(path).size !== path.length) return false;
  return path.every((t, k) => t >= 0 && t < size * size && (k === 0 || adjacent(path[k - 1], t, size)));
}

/** Classic scoring: 3–4 letters 1, 5 → 2, 6 → 3, 7 → 5, 8+ → 11. */
export function wordPoints(word: string): number {
  const n = word.length;
  if (n < MIN_WORD_LENGTH) return 0;
  if (n <= 4) return 1;
  if (n === 5) return 2;
  if (n === 6) return 3;
  if (n === 7) return 5;
  return 11;
}

/** A sorted word list with fast "is this a word" and "can any word start like this" checks. */
export class Dictionary {
  readonly words: string[];
  private readonly set: Set<string>;

  constructor(words: string[]) {
    this.words = words.filter((w) => w.length >= MIN_WORD_LENGTH).sort();
    this.set = new Set(this.words);
  }

  static fromText(text: string) {
    return new Dictionary(text.split('\n').map((w) => w.trim().toLowerCase()).filter(Boolean));
  }

  has(word: string) {
    return this.set.has(word);
  }

  /** True if some word starts with `prefix` (binary search, no big tree in memory). */
  hasPrefix(prefix: string) {
    let lo = 0;
    let hi = this.words.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.words[mid] < prefix) lo = mid + 1;
      else hi = mid;
    }
    return lo < this.words.length && this.words[lo].startsWith(prefix);
  }
}

/** Every word on the board, each with one path that spells it. */
export function solveBoard(board: string[], dict: Dictionary): Map<string, number[]> {
  const size = boardSize(board);
  const found = new Map<string, number[]>();
  const used = new Array(board.length).fill(false);
  const path: number[] = [];
  const prefixOk = new Map<string, boolean>();
  const canGrow = (s: string) => {
    let ok = prefixOk.get(s);
    if (ok === undefined) prefixOk.set(s, (ok = dict.hasPrefix(s)));
    return ok;
  };

  const visit = (i: number, sofar: string) => {
    const word = sofar + board[i].toLowerCase();
    if (!canGrow(word)) return;
    used[i] = true;
    path.push(i);
    if (word.length >= MIN_WORD_LENGTH && dict.has(word) && !found.has(word)) found.set(word, [...path]);
    for (const n of neighbors(i, size)) if (!used[n]) visit(n, word);
    path.pop();
    used[i] = false;
  };

  for (let i = 0; i < board.length; i++) visit(i, '');
  return found;
}

/** One path that spells `word` on the board, or null. */
export function findPath(board: string[], word: string): number[] | null {
  const size = boardSize(board);
  const target = word.toLowerCase();
  const used = new Array(board.length).fill(false);
  const path: number[] = [];

  const visit = (i: number, at: number): boolean => {
    const face = board[i].toLowerCase();
    if (!target.startsWith(face, at)) return false;
    used[i] = true;
    path.push(i);
    if (at + face.length === target.length) return true;
    for (const n of neighbors(i, size)) if (!used[n] && visit(n, at + face.length)) return true;
    path.pop();
    used[i] = false;
    return false;
  };

  for (let i = 0; i < board.length; i++) if (visit(i, 0)) return path;
  return null;
}

export const totalPoints = (words: Iterable<string>) => {
  let sum = 0;
  for (const w of words) sum += wordPoints(w);
  return sum;
};

export type WordStatus = 'scored' | 'cancelled' | 'invalid';

export interface ScoredWord {
  word: string;
  points: number;
  status: WordStatus;
}

/**
 * Score a round for every player.
 * - all: every valid word scores.
 * - cancel: a word found by two or more players scores 0 for all of them.
 * - first: words are claimed, so each one is already unique to its finder.
 * Words that aren't real or aren't on the board never score.
 */
export function scoreRound(
  wordsByPlayer: Record<string, string[]>,
  mode: Mode,
  isValid: (word: string) => boolean,
): Record<string, { score: number; words: ScoredWord[] }> {
  const finders = new Map<string, number>();
  for (const words of Object.values(wordsByPlayer)) {
    for (const w of new Set(words)) if (isValid(w)) finders.set(w, (finders.get(w) ?? 0) + 1);
  }
  const out: Record<string, { score: number; words: ScoredWord[] }> = {};
  for (const [pid, words] of Object.entries(wordsByPlayer)) {
    const scored: ScoredWord[] = [...new Set(words)].map((word) => {
      if (!isValid(word)) return { word, points: 0, status: 'invalid' };
      if (mode === 'cancel' && (finders.get(word) ?? 0) > 1) return { word, points: 0, status: 'cancelled' };
      return { word, points: wordPoints(word), status: 'scored' };
    });
    out[pid] = { score: scored.reduce((s, w) => s + w.points, 0), words: scored };
  }
  return out;
}

/** Final standings: highest total first, ties share a place. */
export function rankPlayers<T extends { id: string }>(players: T[], totals: Record<string, number>) {
  const sorted = [...players].sort((a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0));
  let place = 0;
  return sorted.map((p, i) => {
    if (i === 0 || (totals[p.id] ?? 0) !== (totals[sorted[i - 1].id] ?? 0)) place = i + 1;
    return { player: p, place, total: totals[p.id] ?? 0 };
  });
}

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O, they look like 1 and 0

export function makeGameCode(random: () => number = Math.random): string {
  let code = '';
  for (let i = 0; i < 4; i++) code += CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)];
  return code;
}

export const normalizeCode = (raw: string) =>
  raw
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 4);
