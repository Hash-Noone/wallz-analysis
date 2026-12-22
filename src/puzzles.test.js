import test from 'node:test';
import assert from 'node:assert/strict';
import { PUZZLES, loadPuzzleProgress, savePuzzleProgress } from './puzzles.js';
import { applyMove, distance, legalPawnMoves, notation, parseNotation, winningMoves } from './engine.js';

test('every curated puzzle solution is legal, preserves paths, and fulfills its tactic', () => {
  assert.equal(new Set(PUZZLES.map(p => p.id)).size, PUZZLES.length);
  for (const puzzle of PUZZLES) for (const token of puzzle.solutions) {
    const next = applyMove(puzzle.state, parseNotation(token));
    assert.ok(distance(next, 0) < 81 && distance(next, 1) < 81);
    if (['last-step', 'other-edge', 'winning-jump'].includes(puzzle.id)) assert.equal(next.winner, puzzle.state.turn);
    if (puzzle.id === 'last-defense') { assert.ok(winningMoves({ ...puzzle.state, turn: 1 }).length); assert.equal(winningMoves(next).length, 0); }
    if (puzzle.id === 'straight-jump') assert.equal(next.pawns[0].y, puzzle.state.pawns[0].y - 2);
    if (puzzle.id === 'diagonal-jump') { assert.ok(!legalPawnMoves(puzzle.state).map(notation).includes('e9')); assert.notEqual(next.pawns[0].x, puzzle.state.pawns[0].x); }
  }
});

test('puzzle progress ignores unknown IDs, duplicates, malformed and unavailable storage', () => {
  assert.deepEqual(loadPuzzleProgress({ getItem: () => '["last-step","fake","last-step"]' }), ['last-step']);
  for (const value of ['{}', 'null', 'bad JSON']) assert.deepEqual(loadPuzzleProgress({ getItem: () => value }), []);
  assert.deepEqual(loadPuzzleProgress({ getItem() { throw new Error('blocked'); } }), []);
});

test('stale tabs save independent solves without overwriting progress', () => {
  const records = new Map(), shelf = { getItem: key => records.get(key) ?? null, setItem: (key, value) => records.set(key, value) };
  const firstTab = loadPuzzleProgress(shelf), secondTab = loadPuzzleProgress(shelf);
  savePuzzleProgress('last-step', firstTab, shelf);
  savePuzzleProgress('other-edge', secondTab, shelf);
  assert.deepEqual(loadPuzzleProgress(shelf), ['last-step', 'other-edge']);
  assert.equal(records.size, 2);
  const blocked = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.deepEqual(savePuzzleProgress('other-edge', ['last-step'], blocked), { progress: ['last-step', 'other-edge'], persisted: false });
});
