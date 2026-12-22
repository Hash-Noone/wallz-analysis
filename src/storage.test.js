import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGames, updateGames, copyCloudReview, STORAGE } from './storage.js';
import { parseNotation } from './engine.js';
function memoryStorage() { const values = new Map(); return { get length() { return values.size; }, key: n => [...values.keys()][n], getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }; }
const game = id => ({ id, name: id, created: '2026-12-19T00:00:00Z', moves: [] });
test('blocked localStorage getters leave the workspace shelf empty instead of crashing', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('Storage blocked'); } });
  try { assert.deepEqual(loadGames(), []); } finally { if (original) Object.defineProperty(globalThis, 'localStorage', original); else delete globalThis.localStorage; }
});
test('separate browser tabs add games without clobbering an earlier save', () => {
  const storage = memoryStorage();
  const staleA = loadGames(storage), staleB = loadGames(storage); assert.equal(staleA.length + staleB.length, 0);
  updateGames(games => [game('a'), ...games], storage);
  updateGames(games => [game('b'), ...games], storage);
  assert.deepEqual(loadGames(storage).map(g => g.id).sort(), ['a', 'b']);
  updateGames(games => games.filter(g => g.id !== 'a'), storage);
  updateGames(games => [game('c'), ...games], storage);
  assert.deepEqual(loadGames(storage).map(g => g.id).sort(), ['b', 'c']);
});
test('old array shelves migrate without losing games and broken entries are isolated', () => {
  const storage = memoryStorage(); storage.setItem(STORAGE, JSON.stringify([game('legacy')]));
  storage.setItem(`${STORAGE}:broken`, '{');
  updateGames(games => [game('new'), ...games], storage);
  assert.equal(storage.getItem(STORAGE), null); assert.deepEqual(loadGames(storage).map(g => g.id).sort(), ['legacy', 'new']);
});
test('continuing an older cloud copy cannot replace newer local progress', () => {
  const storage = memoryStorage();
  const local = { ...game('match'), moves: ['e2', 'e8', 'e3', 'e7'].map(parseNotation) };
  updateGames(() => [local], storage);
  const cloud = { ...local, moves: local.moves.slice(0, 2) };
  const fork = copyCloudReview(cloud); fork.moves = [...fork.moves, parseNotation('d2')];
  updateGames(games => [fork, ...games.filter(g => g.id !== fork.id)], storage);
  const shelf = loadGames(storage);
  assert.equal(shelf.length, 2); assert.notEqual(fork.id, local.id); assert.deepEqual(shelf.find(g => g.id === 'match').moves, local.moves);
});
