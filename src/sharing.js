import { importGame, notation, replay } from './engine.js';

const MAX_LINK_LENGTH = 16000;
const encode = value => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(value))))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export function createReplayLink(game, cursor, base) {
  if (!Number.isInteger(cursor) || cursor < 0 || cursor > game.moves.length) throw new Error('Choose a position inside the replay.');
  // Share only the public replay, never shelf IDs, account details or sessions.
  const clean = importGame(JSON.stringify({ version: 1, name: game.name, moves: game.moves.map(notation) }));
  const url = new URL(base);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Replay links need an HTTP or HTTPS address.');
  url.search = '';
  url.hash = `replay=${encode({ v: 1, n: clean.name, m: clean.moves.map(notation), p: cursor })}`;
  if (url.href.length > MAX_LINK_LENGTH) throw new Error('This replay link is too long. Export a game file instead.');
  return url.href;
}

export function readReplayLink(input) {
  const url = new URL(input);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Use an HTTP or HTTPS replay link.');
  const fragment = new URLSearchParams(url.hash.slice(1));
  if (!fragment.has('replay')) return null;
  if (input.length > MAX_LINK_LENGTH) throw new Error('This replay link is too long. Ask for a game export instead.');
  let data;
  try {
    const encoded = fragment.get('replay');
    if (!/^[A-Za-z0-9_-]+$/.test(encoded)) throw new Error();
    const bytes = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch { throw new Error('This replay link is damaged or incomplete. Ask the sender to share it again.'); }
  if (!data || data.v !== 1) throw new Error('This replay link uses an unsupported version.');
  if (typeof data.n !== 'string' || data.n.length > 80 || !Array.isArray(data.m) || data.m.length > 1000 || data.m.some(m => typeof m !== 'string')) throw new Error('This replay link does not contain a valid game.');
  if (!Number.isInteger(data.p) || data.p < 0 || data.p > data.m.length) throw new Error('This replay link has an invalid selected position.');
  // The normal importer validates every move, wall, jump and terminal state.
  const game = importGame(JSON.stringify({ version: 1, name: data.n, moves: data.m }));
  return { game, cursor: data.p };
}

export function loadReplayLocation(input) {
  try { return readReplayLink(input) || {}; }
  catch (error) { return { error: error.message }; }
}

export function importReplayInput(input) {
  const text = input.trim();
  // Recognize the complete Copy message format, not an arbitrary final
  // footer. This tolerates URLs/braces in titles but never drops a prior game.
  const lines = text.split(/\r?\n/);
  const message = lines.length === 4 && lines[2] === 'Replay:' && /^https?:\/\/[^\s<>]+$/.test(lines[3]);
  const links = message ? [lines[3]] : text.startsWith('{') ? null : text.match(/https?:\/\/[^\s<>]+/g);
  if (links) {
    if (links.length !== 1) throw new Error('Paste one replay link at a time.');
    const shared = readReplayLink(links[0]);
    if (shared) return shared;
    throw new Error('This is not an Escape replay link. Barricade and Wallz links are not supported yet; use a game export or paste moves.');
  }
  return { game: importGame(input), cursor: null };
}

export function replayShareText(game) {
  const end = replay(game.moves).at(-1);
  const result = end.winner === null ? 'Review this Escape game.' : `${end.winner === 0 ? 'Sage' : 'Terracotta'} won with ${end.stock[end.winner]} ${end.stock[end.winner] === 1 ? 'wall' : 'walls'} left.`;
  const title = String(game.name || 'Escape game').replace(/\s+/g, ' ').trim() || 'Escape game';
  return `${title}\n${result}\nReplay:`;
}
