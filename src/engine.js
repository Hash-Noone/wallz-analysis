// Standard two-player Quoridor rules. Coordinates use a1 at the lower left.
export const SIZE = 9;
export const initialState = () => ({ pawns: [{ x: 4, y: 8 }, { x: 4, y: 0 }], walls: [], stock: [10, 10], turn: 0, winner: null });
export const same = (a, b) => a.x === b.x && a.y === b.y;
const inside = ({ x, y }) => x >= 0 && x < SIZE && y >= 0 && y < SIZE;
const directions = [[0, -1], [1, 0], [0, 1], [-1, 0]];
export function blocked(state, a, b) {
  if (!inside(a) || !inside(b)) return true;
  return state.walls.some(w => w.o === 'h'
    ? a.x === b.x && Math.min(a.y, b.y) === w.y && a.x >= w.x && a.x <= w.x + 1
    : a.y === b.y && Math.min(a.x, b.x) === w.x && a.y >= w.y && a.y <= w.y + 1);
}
export function legalPawnMoves(state, player = state.turn) {
  if (state.winner !== null) return [];
  const p = state.pawns[player], opponent = state.pawns[1 - player], result = [];
  for (const [dx, dy] of directions) {
    const next = { x: p.x + dx, y: p.y + dy };
    if (blocked(state, p, next)) continue;
    if (!same(next, opponent)) result.push({ type: 'pawn', ...next });
    else {
      const jump = { x: next.x + dx, y: next.y + dy };
      if (!blocked(state, next, jump)) result.push({ type: 'pawn', ...jump });
      else for (const [sx, sy] of directions.filter(([x, y]) => x * dx + y * dy === 0)) {
        const diagonal = { x: next.x + sx, y: next.y + sy };
        if (!blocked(state, next, diagonal)) result.push({ type: 'pawn', ...diagonal });
      }
    }
  }
  return result.filter((m, i) => result.findIndex(n => same(m, n)) === i);
}
export function shortestPath(state, player) {
  const start = state.pawns[player], target = player === 0 ? 0 : 8;
  const queue = [[start]], seen = new Set([start.y * 9 + start.x]);
  for (let i = 0; i < queue.length; i++) {
    const path = queue[i], p = path[path.length - 1];
    if (p.y === target) return path;
    for (const [dx, dy] of directions) {
      const n = { x: p.x + dx, y: p.y + dy }, key = n.y * 9 + n.x;
      if (!seen.has(key) && !blocked(state, p, n)) { seen.add(key); queue.push([...path, n]); }
    }
  }
  return [];
}
export const distance = (s, p) => shortestPath(s, p).length - 1;
export function wallError(state, wall) {
  if (state.winner !== null) return 'This game has finished.';
  if (state.stock[state.turn] <= 0) return 'No walls remaining. Move your pawn instead.';
  if (!['h', 'v'].includes(wall.o) || !Number.isInteger(wall.x) || !Number.isInteger(wall.y) || wall.x < 0 || wall.x > 7 || wall.y < 0 || wall.y > 7) return 'Choose a gap inside the board.';
  if (state.walls.some(w => w.o !== wall.o ? same(w, wall) : wall.o === 'h' ? w.y === wall.y && Math.abs(w.x - wall.x) <= 1 : w.x === wall.x && Math.abs(w.y - wall.y) <= 1)) return 'Walls cannot overlap or cross.';
  const next = { ...state, walls: [...state.walls, wall] };
  if (!shortestPath(next, 0).length || !shortestPath(next, 1).length) return 'Both players must have a path to their goal.';
  return null;
}
export const moveKey = m => `${m.type}:${m.x}:${m.y}:${m.o || ''}`;
export function applyMove(state, move) {
  if (state.winner !== null) throw new Error('This game has finished.');
  if (move.type !== 'pawn' && move.type !== 'wall') throw new Error('Unknown move type.');
  if (move.type === 'wall') { const error = wallError(state, move); if (error) throw new Error(error); }
  else if (!legalPawnMoves(state).some(m => same(m, move))) throw new Error('Choose a highlighted square to move your pawn.');
  const next = { ...state, pawns: state.pawns.map(p => ({ ...p })), stock: [...state.stock], walls: [...state.walls], turn: 1 - state.turn };
  if (move.type === 'pawn') { next.pawns[state.turn] = { x: move.x, y: move.y }; if (move.y === (state.turn === 0 ? 0 : 8)) next.winner = state.turn; }
  else { next.walls.push({ x: move.x, y: move.y, o: move.o }); next.stock[state.turn]--; }
  return next;
}
export function allMoves(state) {
  const moves = legalPawnMoves(state);
  if (state.winner !== null || !state.stock[state.turn]) return moves;
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) for (const o of ['h', 'v']) {
    const m = { type: 'wall', x, y, o }; if (!wallError(state, m)) moves.push(m);
  }
  return moves;
}
export function evaluate(state) {
  if (state.winner !== null) return state.winner === 0 ? 20 : -20;
  return distance(state, 1) - distance(state, 0) + (state.stock[0] - state.stock[1]) * 0.18 + (state.turn === 0 ? 0.25 : -0.25);
}
export function analyze(state) {
  const sign = state.turn === 0 ? 1 : -1;
  return allMoves(state).map(move => { const next = applyMove(state, move); return { move, score: evaluate(next) * sign }; }).sort((a, b) => b.score - a.score);
}
export function assess(state, move, ranked = analyze(state)) {
  if (!ranked.length) return { label: 'Good', loss: 0, accuracy: 100 };
  const chosen = ranked.find(r => moveKey(r.move) === moveKey(move));
  const loss = Math.max(0, ranked[0].score - (chosen?.score ?? ranked[0].score));
  return { label: loss < 0.15 ? 'Best' : loss < 0.9 ? 'Good' : loss < 1.9 ? 'Inaccuracy' : loss < 3 ? 'Mistake' : 'Blunder', loss, accuracy: Math.round(100 * Math.exp(-loss * 0.32)) };
}
export const notation = m => `${String.fromCharCode(97 + m.x)}${9 - m.y}${m.type === 'wall' ? m.o.toUpperCase() : ''}`;
export function parseNotation(token) {
  const match = /^([a-i])([1-9])([hv])?$/i.exec(token.trim());
  if (!match) throw new Error(`Unrecognized move: ${token}. Use e2 for a pawn, d4H or d4V for a wall.`);
  return { type: match[3] ? 'wall' : 'pawn', x: match[1].toLowerCase().charCodeAt(0) - 97, y: 9 - Number(match[2]), ...(match[3] ? { o: match[3].toLowerCase() } : {}) };
}
export function replay(moves) { const states = [initialState()]; moves.forEach((m, i) => { try { states.push(applyMove(states.at(-1), m)); } catch (e) { throw new Error(`Move ${i + 1}: ${e.message}`); } }); return states; }
export function importGame(input) {
  if (input.length > 100000) throw new Error('This game file is too large.');
  let data;
  if (input.trim().startsWith('{')) { try { data = JSON.parse(input); } catch { throw new Error('Invalid JSON game file.'); } }
  else { data = { name: 'Imported game', moves: input.replace(/\d+\.(\.\.)?/g, ' ').split(/[\s,;]+/).filter(Boolean).map(parseNotation) }; }
  if (!Array.isArray(data.moves) || data.moves.length > 1000) throw new Error('Provide a game with up to 1,000 moves.');
  const moves = data.moves.map(m => typeof m === 'string' ? parseNotation(m) : m);
  if (moves.some(m => !m || !Number.isInteger(m.x) || !Number.isInteger(m.y))) throw new Error('Each move needs valid board coordinates.');
  replay(moves);
  return { id: crypto.randomUUID(), name: String(data.name || 'Imported game').slice(0, 80), moves, created: new Date().toISOString(), opponent: 'local' };
}
export function demoGame() {
  const tokens = 'e2 e8 e3 e7 d7H f7 d3H f6 e4 f5 f4H g5 d4 g4 c4 h4 f2H h3 c5 h2';
  const moves = tokens.split(' ').map(parseNotation);
  return { id: 'demo', name: 'The long way around', moves, opponent: 'local', created: '2026-12-19T09:00:00Z', demo: true };
}
