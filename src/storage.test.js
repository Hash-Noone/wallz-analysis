import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadGames, updateGames, STORAGE } from './storage.js';
function memoryStorage() { const values = new Map(); return { get length() { return values.size; }, key: n => [...values.keys()][n], getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }; }
const game = id => ({ id, name: id, created: '2026-12-19T00:00:00Z', moves: [] });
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
