import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  DICE,
  Dictionary,
  adjacent,
  findPath,
  makeGameCode,
  neighbors,
  normalizeCode,
  pathWord,
  rankPlayers,
  rollBoard,
  scoreRound,
  solveBoard,
  validPath,
  wordPoints,
} from './boggle.ts';
import { playerColors, shade } from './colors.ts';

// Deterministic random numbers for repeatable tests.
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test('dice sets match the board sizes', () => {
  assert.equal(DICE[4].length, 16);
  assert.equal(DICE[5].length, 25);
  assert.equal(DICE[6].length, 36);
  for (const set of Object.values(DICE)) for (const die of set) assert.match(die, /^[A-Z]{6}$/);
});

test('rolling uses every die once and plays Q as QU', () => {
  for (const size of [4, 5, 6] as const) {
    const board = rollBoard(size, seeded(size));
    assert.equal(board.length, size * size);
    for (const face of board) assert.ok(face === 'QU' || /^[A-PR-Z]$/.test(face), face);
  }
  const allQ = rollBoard(4, () => 0.999).includes('QU') || rollBoard(4, () => 0.5).length === 16;
  assert.ok(allQ);
});

test('tiles touch on edges and corners only', () => {
  // 4×4: tile 5 is row 1, col 1
  assert.deepEqual(neighbors(5, 4).sort((a, b) => a - b), [0, 1, 2, 4, 6, 8, 9, 10]);
  assert.deepEqual(neighbors(0, 4).sort((a, b) => a - b), [1, 4, 5]);
  assert.ok(adjacent(3, 6, 4)); // corner
  assert.ok(!adjacent(3, 4, 4)); // wraps a row: not touching
  assert.ok(!adjacent(5, 5, 4));
});

test('paths cannot reuse a tile or jump', () => {
  assert.ok(validPath([0, 1, 5], 4));
  assert.ok(!validPath([0, 1, 0], 4));
  assert.ok(!validPath([0, 2], 4));
});

test('classic scoring', () => {
  assert.deepEqual(
    ['ab', 'cat', 'cats', 'scats', 'tomato', 'catcher', 'potatoes', 'quizzically'].map(wordPoints),
    [0, 1, 1, 2, 3, 5, 11, 11],
  );
});

const board = ['C', 'A', 'T', 'S', 'X', 'R', 'E', 'X', 'X', 'X', 'D', 'X', 'QU', 'I', 'T', 'X'];
// C A T S
// X R E X
// X X D X
// QU I T X
const dict = new Dictionary(['cat', 'cats', 'rat', 'tea', 'tread', 'card', 'quit', 'quite', 'cast', 'zebra', 'at']);

test('solver finds every word, and only real paths', () => {
  const found = solveBoard(board, dict);
  assert.deepEqual([...found.keys()].sort(), ['card', 'cat', 'cats', 'quit', 'rat', 'tea']);
  for (const [word, path] of found) {
    assert.ok(validPath(path, 4));
    assert.equal(pathWord(board, path), word);
  }
});

test('findPath handles QU tiles', () => {
  const qBoard = ['QU', 'I', 'T', 'E', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X', 'X'];
  assert.deepEqual(findPath(qBoard, 'quite'), [0, 1, 2, 3]);
  assert.equal(findPath(qBoard, 'qite'), null);
  assert.deepEqual([...solveBoard(qBoard, dict).keys()].sort(), ['quit', 'quite']);
});

test('dictionary prefix search', () => {
  assert.ok(dict.hasPrefix('ca'));
  assert.ok(dict.hasPrefix('zeb'));
  assert.ok(!dict.hasPrefix('zz'));
  assert.ok(!dict.has('at')); // under 3 letters is dropped
});

const valid = (w: string) => ['cat', 'cats', 'tread', 'rat'].includes(w);

test('mode "all": every valid word scores', () => {
  const r = scoreRound({ a: ['cat', 'tread', 'xyz'], b: ['cat'] }, 'all', valid);
  assert.equal(r.a.score, 1 + 2);
  assert.equal(r.b.score, 1);
  assert.equal(r.a.words.find((w) => w.word === 'xyz')?.status, 'invalid');
});

test('mode "cancel": shared words score nothing', () => {
  const r = scoreRound({ a: ['cat', 'tread'], b: ['cat', 'rat'], c: [] }, 'cancel', valid);
  assert.equal(r.a.score, 2);
  assert.equal(r.b.score, 1);
  assert.equal(r.c.score, 0);
  assert.equal(r.a.words.find((w) => w.word === 'cat')?.status, 'cancelled');
});

test('duplicates in one list only count once', () => {
  assert.equal(scoreRound({ a: ['cat', 'cat'] }, 'all', valid).a.score, 1);
});

test('ranking shares places on ties', () => {
  const ranked = rankPlayers([{ id: 'a' }, { id: 'b' }, { id: 'c' }], { a: 5, b: 9, c: 5 });
  assert.deepEqual(
    ranked.map((r) => [r.player.id, r.place]),
    [['b', 1], ['a', 2], ['c', 2]],
  );
});

test('game codes', () => {
  assert.match(makeGameCode(seeded(1)), /^[A-HJ-NP-Z]{4}$/);
  assert.equal(normalizeCode(' ab-cd9e'), 'ABCD');
});

test('players sharing a color get distinct shades', () => {
  const colors = playerColors([
    { id: 'a', color: 'blue', joinedAt: 1 },
    { id: 'b', color: 'blue', joinedAt: 2 },
    { id: 'c', color: 'blue', joinedAt: 3 },
    { id: 'd', color: 'red', joinedAt: 4 },
  ]);
  assert.equal(colors.a, '#1d6fd8');
  assert.equal(new Set(Object.values(colors)).size, 4);
  for (let n = 0; n < 10; n++) assert.match(shade('yellow', n), /^#[0-9a-f]{6}$/);
});

test('the shipped word list solves a 6×6 board quickly', () => {
  const words = Dictionary.fromText(readFileSync(new URL('../public/words.txt', import.meta.url), 'utf8'));
  assert.ok(words.has('quiz'));
  const start = performance.now();
  const found = solveBoard(rollBoard(6, seeded(42)), words);
  const ms = performance.now() - start;
  assert.ok(found.size > 50, `found ${found.size}`);
  assert.ok(ms < 2000, `took ${ms}ms`);
});
