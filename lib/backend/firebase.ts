import { getApps, initializeApp } from 'firebase/app';
import { getAuth, onAuthStateChanged, signInAnonymously, type User } from 'firebase/auth';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  initializeFirestore,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore';
import { roundKey, type Claim, type Game, type Player } from '../types';
import type { Backend } from './types';

export const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

let db: Firestore | null = null;
function firestore(): Firestore {
  if (!db) {
    const app = getApps()[0] ?? initializeApp(firebaseConfig);
    db = initializeFirestore(app, { ignoreUndefinedProperties: true });
  }
  return db;
}

let userPromise: Promise<User> | null = null;
function currentUser(): Promise<User> {
  if (!userPromise) {
    firestore();
    const auth = getAuth();
    userPromise = new Promise<User>((resolve, reject) => {
      const stop = onAuthStateChanged(auth, (user) => {
        if (user) {
          stop();
          resolve(user);
        }
      });
      // Anonymous sign-in: players get a stable id without making an account.
      if (!auth.currentUser) signInAnonymously(auth).catch(reject);
    });
  }
  return userPromise;
}

const gameRef = (code: string) => doc(firestore(), 'games', code);
const playersRef = (code: string) => collection(firestore(), 'games', code, 'players');
const claimsRef = (code: string) => collection(firestore(), 'games', code, 'claims');
const claimRef = (code: string, round: number, word: string) => doc(claimsRef(code), `${round}-${word}`);
const sortPlayers = (ps: Player[]) => ps.sort((a, b) => a.joinedAt - b.joinedAt);
const sortClaims = (cs: Claim[]) => cs.sort((a, b) => a.at - b.at);

/** Subscribe once signed in; the returned function stops it (even if sign-in is still pending). */
function liveAfterSignIn(start: () => () => void): () => void {
  let stop = () => {};
  let cancelled = false;
  currentUser().then(() => {
    if (!cancelled) stop = start();
  });
  return () => {
    cancelled = true;
    stop();
  };
}

export const firebaseBackend: Backend = {
  mode: 'firebase',

  async getUserId() {
    return (await currentUser()).uid;
  },

  async createGame(game) {
    await currentUser();
    return runTransaction(firestore(), async (tx) => {
      const snap = await tx.get(gameRef(game.code));
      if (snap.exists()) return false;
      tx.set(gameRef(game.code), game);
      return true;
    });
  },

  async getGame(code) {
    await currentUser();
    const snap = await getDoc(gameRef(code));
    return snap.exists() ? (snap.data() as Game) : null;
  },

  async fetchGameDirect(code) {
    await currentUser();
    // A read-only transaction goes over a plain request, not the live-update
    // connection, so it still works when that connection has stalled.
    return runTransaction(firestore(), async (tx) => {
      const snap = await tx.get(gameRef(code));
      return snap.exists() ? (snap.data() as Game) : null;
    });
  },

  async updateGame(code, fn) {
    await currentUser();
    return runTransaction(firestore(), async (tx) => {
      const snap = await tx.get(gameRef(code));
      if (!snap.exists()) return null;
      const next = fn(snap.data() as Game);
      if (next) tx.set(gameRef(code), next);
      return next;
    });
  },

  watchGame(code, cb) {
    return liveAfterSignIn(() => onSnapshot(gameRef(code), (snap) => cb(snap.exists() ? (snap.data() as Game) : null)));
  },

  async getPlayers(code) {
    await currentUser();
    const snap = await getDocs(playersRef(code));
    return sortPlayers(snap.docs.map((d) => d.data() as Player));
  },

  async setPlayer(code, player) {
    await currentUser();
    await setDoc(doc(playersRef(code), player.id), player);
  },

  async updatePlayer(code, id, patch) {
    await currentUser();
    await updateDoc(doc(playersRef(code), id), patch);
  },

  async addWord(code, id, round, word) {
    await currentUser();
    // Field-level array op: atomic, and shows on screen instantly (no round trip).
    await updateDoc(doc(playersRef(code), id), { [`found.${roundKey(round)}`]: arrayUnion(word) });
  },

  async removePlayer(code, id) {
    await currentUser();
    await deleteDoc(doc(playersRef(code), id));
  },

  watchPlayers(code, cb) {
    return liveAfterSignIn(() =>
      onSnapshot(playersRef(code), (snap) => cb(sortPlayers(snap.docs.map((d) => d.data() as Player)))),
    );
  },

  async claimWord(code, claim) {
    await currentUser();
    const ref = claimRef(code, claim.round, claim.word);
    // One claim document per word per round. The transaction (and the security
    // rules, which forbid overwriting a claim) make sure only the first one wins.
    return runTransaction(firestore(), async (tx) => {
      const snap = await tx.get(ref);
      if (snap.exists()) return false;
      tx.set(ref, claim);
      return true;
    }).catch(() => false);
  },

  async getClaims(code, round) {
    await currentUser();
    const snap = await getDocs(query(claimsRef(code), where('round', '==', round)));
    return sortClaims(snap.docs.map((d) => d.data() as Claim));
  },

  watchClaims(code, round, cb) {
    return liveAfterSignIn(() =>
      onSnapshot(query(claimsRef(code), where('round', '==', round)), (snap) =>
        cb(sortClaims(snap.docs.map((d) => d.data() as Claim))),
      ),
    );
  },
};
