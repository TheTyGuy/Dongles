import { backend } from './backend';
import {
  MIN_WORD_LENGTH,
  findPath,
  makeGameCode,
  rollBoard,
  scoreRound,
  type Dictionary,
} from './boggle';
import { freeColor, isColorId } from './colors';
import { roundKey, type Game, type Player, type RoundRecord, type Settings } from './types';

export const MAX_NAME_LENGTH = 20;
/** The dice "roll" before the board appears, so everyone starts together. */
export const COUNTDOWN_MS = 3500;
/** How long after the buzzer the host waits for last-second words to arrive. */
export const FINISH_GRACE_MS = 1500;

export const DEFAULT_SETTINGS: Settings = { size: 4, seconds: 60, mode: 'all', rounds: 3 };

export const cleanName = (name: string) => name.trim().replace(/\s+/g, ' ').slice(0, MAX_NAME_LENGTH);

function newPlayer(id: string, name: string, color: string): Player {
  return { id, name, color, joinedAt: Date.now(), found: {} };
}

/** Fill in fields added after a game was created, so older games keep working. */
export function withDefaults(g: Game): Game {
  return { ...g, settings: { ...DEFAULT_SETTINGS, ...g.settings }, history: g.history ?? [], last: g.last ?? null };
}

export const isMatchOver = (g: Game) => g.settings.rounds > 0 && g.round >= g.settings.rounds;

export async function createGame(rawName: string, color?: string): Promise<string> {
  const name = cleanName(rawName);
  if (!name) throw new Error('Pick a name first.');
  const uid = await backend.getUserId();
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = makeGameCode();
    const game: Game = {
      code,
      hostId: uid,
      phase: 'lobby',
      settings: DEFAULT_SETTINGS,
      round: 0,
      board: [],
      roundMode: DEFAULT_SETTINGS.mode,
      startsAt: 0,
      endsAt: 0,
      history: [],
      last: null,
      createdAt: Date.now(),
    };
    if (await backend.createGame(game)) {
      await backend.setPlayer(code, newPlayer(uid, name, isColorId(color) ? color : freeColor([])));
      return code;
    }
  }
  throw new Error('Could not find a free game code. Try again.');
}

export async function joinGame(code: string, rawName: string, color?: string): Promise<void> {
  const name = cleanName(rawName);
  if (!name) throw new Error('Pick a name first.');
  const [uid, game, players] = await Promise.all([backend.getUserId(), backend.getGame(code), backend.getPlayers(code)]);
  if (!game) throw new Error(`No game with code ${code}.`);
  const taken = players.find((p) => p.id !== uid && p.name.toLowerCase() === name.toLowerCase());
  if (taken) throw new Error(`Someone is already called "${taken.name}". Try another name.`);
  const existing = players.find((p) => p.id === uid);
  if (existing) await backend.updatePlayer(code, uid, { name });
  else {
    const pick = isColorId(color) ? color : freeColor(players.map((p) => p.color));
    await backend.setPlayer(code, newPlayer(uid, name, pick));
  }
}

export async function leaveGame(code: string, uid: string): Promise<void> {
  await backend.removePlayer(code, uid);
  const remaining = await backend.getPlayers(code);
  await backend.updateGame(code, (g) => {
    if (g.hostId !== uid || remaining.length === 0) return null;
    return { ...g, hostId: remaining[0].id }; // hand host duties to the longest-standing player
  });
}

export const kickPlayer = (code: string, id: string) => backend.removePlayer(code, id);

export const setColor = (code: string, id: string, color: string) =>
  isColorId(color) ? backend.updatePlayer(code, id, { color }) : Promise.resolve();

/** Settings can change in the lobby and between rounds. */
export const updateSettings = (code: string, patch: Partial<Settings>) =>
  backend.updateGame(code, (raw) => {
    const g = withDefaults(raw);
    if (g.phase === 'playing') return null;
    const settings = { ...g.settings, ...patch };
    // Mid-match, the round count can't drop below the rounds already played.
    if (g.phase === 'scores' && settings.rounds > 0 && settings.rounds < g.round) settings.rounds = g.round;
    return { ...g, settings };
  });

/** Host: roll a fresh board and start the next round (or the first one, from the lobby). */
export const startRound = (code: string) =>
  backend.updateGame(code, (raw) => {
    const g = withDefaults(raw);
    if (g.phase === 'playing') return null;
    const fresh = g.phase === 'lobby' || g.phase === 'final';
    const round = fresh ? 1 : g.round + 1;
    const startsAt = Date.now() + COUNTDOWN_MS;
    return {
      ...g,
      phase: 'playing',
      round,
      board: rollBoard(g.settings.size),
      roundMode: g.settings.mode,
      startsAt,
      endsAt: startsAt + g.settings.seconds * 1000,
      history: fresh ? [] : g.history,
      last: fresh ? null : g.last,
    };
  });

export type Verdict = 'new' | 'mine' | 'taken' | 'invalid';

/** What a swiped word would do right now: the line turns green, grey, black or red. */
export function judgeWord(word: string, dict: Dictionary | null, mine: Set<string>, claimedByOthers: Set<string>): Verdict {
  if (!dict || word.length < MIN_WORD_LENGTH || !dict.has(word)) return 'invalid';
  if (mine.has(word)) return 'mine';
  if (claimedByOthers.has(word)) return 'taken';
  return 'new';
}

/** Submit a found word. In first-come mode, resolves 'taken' if someone beat us to it. */
export async function submitWord(game: Game, playerId: string, word: string): Promise<'ok' | 'taken' | 'late'> {
  if (Date.now() > game.endsAt) return 'late';
  if (game.roundMode === 'first') {
    const won = await backend.claimWord(game.code, { word, playerId, round: game.round, at: Date.now() });
    if (!won) return 'taken';
  }
  await backend.addWord(game.code, playerId, game.round, word);
  return 'ok';
}

/**
 * Close the round and score it. Any client may call this; the transaction makes
 * sure it only happens once. Every word is re-checked against the dictionary and the board.
 */
export async function finishRound(code: string, round: number, dict: Dictionary) {
  const [players, claims] = await Promise.all([backend.getPlayers(code), backend.getClaims(code, round)]);
  return backend.updateGame(code, (raw) => {
    const g = withDefaults(raw);
    if (g.phase !== 'playing' || g.round !== round) return null;
    const board = g.board;
    const wordsByPlayer: Record<string, string[]> = {};
    for (const p of players) wordsByPlayer[p.id] = [];
    if (g.roundMode === 'first') {
      // Claims are the source of truth: each word belongs to whoever claimed it first.
      for (const c of claims) (wordsByPlayer[c.playerId] ??= []).push(c.word);
    } else {
      for (const p of players) wordsByPlayer[p.id] = p.found?.[roundKey(round)] ?? [];
    }
    const valid = (w: string) => dict.has(w) && findPath(board, w) !== null;
    const results = scoreRound(wordsByPlayer, g.roundMode, valid);
    const scores = Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r.score]));
    const last: RoundRecord = {
      round,
      board,
      mode: g.roundMode,
      scores,
      words: Object.fromEntries(Object.entries(results).map(([id, r]) => [id, r.words])),
    };
    const next: Game = { ...g, history: [...g.history.filter((h) => h.round !== round), { round, scores }], last };
    return { ...next, phase: isMatchOver(next) ? 'final' : 'scores' };
  });
}

/** Host, in unlimited mode (or to stop early): end the match and show the final standings. */
export const endMatch = (code: string) =>
  backend.updateGame(code, (g) => (g.phase === 'scores' ? { ...g, phase: 'final' } : null));

/** Host: back to the lobby for a new match with the same crew. */
export const backToLobby = (code: string) =>
  backend.updateGame(code, (g) => ({ ...g, phase: 'lobby', round: 0, board: [], history: [], last: null }));

/** playerId → total points across the match. */
export function totals(game: Game): Record<string, number> {
  const out: Record<string, number> = {};
  for (const h of game.history) for (const [id, s] of Object.entries(h.scores)) out[id] = (out[id] ?? 0) + s;
  return out;
}
