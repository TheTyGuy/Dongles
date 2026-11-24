// Demo backend: stores games in localStorage and syncs between tabs of the
// same browser via the `storage` event. Each tab is its own player, so you
// can open a few tabs and play against yourself without any Firebase setup.
import { roundKey, type Claim, type Game, type Player } from '../types';
import type { Backend } from './types';

const gameKey = (code: string) => `dongles:game:${code}`;
// One key per player (and per claim) so tabs writing at the same time don't clobber each other.
const playersPrefix = (code: string) => `dongles:player:${code}:`;
const playerKey = (code: string, id: string) => playersPrefix(code) + id;
const claimsPrefix = (code: string, round: number) => `dongles:claim:${code}:${round}:`;
const claimKey = (code: string, round: number, word: string) => claimsPrefix(code, round) + word;

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function notify(key: string) {
  // storage events only reach *other* tabs, so tell this tab's listeners directly
  listeners.forEach((fns, prefix) => key.startsWith(prefix) && fns.forEach((fn) => fn()));
}

function write(key: string, value: unknown) {
  localStorage.setItem(key, JSON.stringify(value));
  notify(key);
}

function remove(key: string) {
  localStorage.removeItem(key);
  notify(key);
}

/** Listen for changes to any key starting with `prefix`. */
function listen(prefix: string, fn: Listener): () => void {
  if (!listeners.has(prefix)) listeners.set(prefix, new Set());
  listeners.get(prefix)!.add(fn);
  const onStorage = (e: StorageEvent) => (e.key === null || e.key.startsWith(prefix)) && fn();
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.get(prefix)?.delete(fn);
    window.removeEventListener('storage', onStorage);
  };
}

function readAll<T>(prefix: string): T[] {
  const out: T[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    const value = key?.startsWith(prefix) ? read<T>(key) : null;
    if (value) out.push(value);
  }
  return out;
}

const playerList = (code: string) => readAll<Player>(playersPrefix(code)).sort((a, b) => a.joinedAt - b.joinedAt);
const claimList = (code: string, round: number) =>
  readAll<Claim>(claimsPrefix(code, round)).sort((a, b) => a.at - b.at);

export const localBackend: Backend = {
  mode: 'local',

  async getUserId() {
    // sessionStorage: one player per tab, survives reloads.
    let id = sessionStorage.getItem('dongles:uid');
    if (!id) {
      id = `local-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('dongles:uid', id);
    }
    return id;
  },

  async createGame(game) {
    if (read(gameKey(game.code))) return false;
    write(gameKey(game.code), game);
    return true;
  },

  async getGame(code) {
    return read<Game>(gameKey(code));
  },

  async fetchGameDirect(code) {
    return read<Game>(gameKey(code));
  },

  async updateGame(code, fn) {
    const current = read<Game>(gameKey(code));
    if (!current) return null;
    const next = fn(current);
    if (next) write(gameKey(code), next);
    return next;
  },

  watchGame(code, cb) {
    const emit = () => cb(read<Game>(gameKey(code)));
    emit();
    return listen(gameKey(code), emit);
  },

  async getPlayers(code) {
    return playerList(code);
  },

  async setPlayer(code, player) {
    write(playerKey(code, player.id), player);
  },

  async updatePlayer(code, id, patch) {
    const current = read<Player>(playerKey(code, id));
    if (current) write(playerKey(code, id), { ...current, ...patch });
  },

  async addWord(code, id, round, word) {
    const p = read<Player>(playerKey(code, id));
    if (!p) return;
    const list = p.found?.[roundKey(round)] ?? [];
    if (list.includes(word)) return;
    write(playerKey(code, id), { ...p, found: { ...p.found, [roundKey(round)]: [...list, word] } });
  },

  async removePlayer(code, id) {
    remove(playerKey(code, id));
  },

  watchPlayers(code, cb) {
    const emit = () => cb(playerList(code));
    emit();
    return listen(playersPrefix(code), emit);
  },

  async claimWord(code, claim) {
    const key = claimKey(code, claim.round, claim.word);
    if (read(key)) return false;
    write(key, claim);
    return true;
  },

  async getClaims(code, round) {
    return claimList(code, round);
  },

  watchClaims(code, round, cb) {
    const emit = () => cb(claimList(code, round));
    emit();
    return listen(claimsPrefix(code, round), emit);
  },
};
