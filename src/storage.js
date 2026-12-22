import { replay } from './engine.js';

export const STORAGE = 'wallz-games-v1';
export const copyCloudReview = game => ({ ...game, id: crypto.randomUUID(), name: `${game.name} (cloud copy)`.slice(0, 80), created: new Date().toISOString() });
const keyFor = id => `${STORAGE}:${id}`;
function valid(game) {
  try { return game && typeof game.id === 'string' && typeof game.name === 'string' && Array.isArray(game.moves) && game.moves.length <= 1000 && replay(game.moves); } catch { return false; }
}
export function loadGames(storage) {
  try {
    storage ??= globalThis.localStorage;
    let legacy = [];
    try { const value = JSON.parse(storage.getItem(STORAGE) || '[]'); if (Array.isArray(value)) legacy = value.filter(valid); } catch { /* A broken legacy entry must not hide per-game saves. */ }
    const merged = new Map(legacy.map(game => [game.id, game]));
    for (let i = 0; i < storage.length; i++) {
      const key = storage.key(i);
      if (!key?.startsWith(`${STORAGE}:`)) continue;
      try { const game = JSON.parse(storage.getItem(key)); if (valid(game)) merged.set(game.id, game); } catch { /* Skip only the broken entry. */ }
    }
    return [...merged.values()].sort((a, b) => (Date.parse(b.created) || 0) - (Date.parse(a.created) || 0));
  } catch { return []; }
}
// Read the latest shelf for each mutation and write only changed game keys.
// Different tabs can add games without replacing a shared array snapshot.
export function updateGames(change, storage = globalThis.localStorage) {
  const current = loadGames(storage), next = change(current);
  for (const game of next) {
    const key = keyFor(game.id), content = JSON.stringify(game);
    if (storage.getItem(key) !== content) storage.setItem(key, content);
  }
  for (const game of current) if (!next.some(item => item.id === game.id)) storage.removeItem(keyFor(game.id));
  storage.removeItem(STORAGE);
  return loadGames(storage);
}
