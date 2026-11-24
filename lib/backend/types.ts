import type { Claim, Game, Player } from '../types';

export interface Backend {
  mode: 'firebase' | 'local';
  /** Stable id for this device/tab's player. */
  getUserId(): Promise<string>;
  /** Creates the game only if the code is free. Returns false on a collision. */
  createGame(game: Game): Promise<boolean>;
  getGame(code: string): Promise<Game | null>;
  /** Read the game without relying on the live-update connection. */
  fetchGameDirect(code: string): Promise<Game | null>;
  /**
   * Transactionally read-modify-write the game. Return null from `fn` to abort.
   * Resolves to the written game, or null if aborted / missing.
   */
  updateGame(code: string, fn: (game: Game) => Game | null): Promise<Game | null>;
  watchGame(code: string, cb: (game: Game | null) => void): () => void;

  getPlayers(code: string): Promise<Player[]>;
  setPlayer(code: string, player: Player): Promise<void>;
  updatePlayer(code: string, id: string, patch: Partial<Omit<Player, 'found'>>): Promise<void>;
  /** Atomically add a word to this player's list for a round. */
  addWord(code: string, id: string, round: number, word: string): Promise<void>;
  removePlayer(code: string, id: string): Promise<void>;
  watchPlayers(code: string, cb: (players: Player[]) => void): () => void;

  /** First come, first served: claim a word. Resolves false if someone already has it. */
  claimWord(code: string, claim: Claim): Promise<boolean>;
  getClaims(code: string, round: number): Promise<Claim[]>;
  watchClaims(code: string, round: number, cb: (claims: Claim[]) => void): () => void;
}
