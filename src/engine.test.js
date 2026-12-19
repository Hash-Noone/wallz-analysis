import { test } from 'node:test';
import assert from 'node:assert/strict';
import { initialState, legalPawnMoves, applyMove, wallError, shortestPath, parseNotation, importGame, replay, demoGame, analyze, assess, evaluate, notation, explainMove } from './engine.js';
const has = (moves, x, y) => moves.some(m => m.x === x && m.y === y);
test('opening has three pawn moves, eight-step routes, and does not mutate state', () => {
  const s = initialState(); assert.equal(legalPawnMoves(s).length, 3); assert.equal(shortestPath(s, 0).length, 9);
  const next = applyMove(s, parseNotation('e2')); assert.equal(next.pawns[0].y, 7); assert.equal(s.pawns[0].y, 8); assert.equal(next.turn, 1);
  assert.throws(() => applyMove(s, parseNotation('e4')), /orthogonal square/);
});
test('walls block edges, consume inventory, reject overlaps and crossings', () => {
  const s = applyMove(initialState(), parseNotation('d2H')); assert.equal(s.stock[0], 9);
  const turn = { ...s, turn: 0 }; assert.ok(!has(legalPawnMoves(turn), 4, 7));
  assert.match(wallError(s, parseNotation('d2V')), /cross/); assert.match(wallError(s, parseNotation('e2H')), /overlap/);
  assert.equal(wallError(s, parseNotation('f2H')), null); assert.match(wallError({ ...s, stock: [0, 0] }, parseNotation('a5H')), /No walls/);
});
test('wall placement cannot seal either pawn into an enclosure', () => {
  const s = { ...initialState(), pawns: [{ x: 4, y: 4 }, { x: 4, y: 0 }], walls: [{ x: 3, y: 3, o: 'h' }, { x: 3, y: 4, o: 'v' }, { x: 4, y: 3, o: 'v' }] };
  // This prebuilt position leaves the pawn an exit below; close that exit.
  assert.match(wallError(s, { type: 'wall', x: 4, y: 4, o: 'h' }), /path/);
});
test('adjacent pawns jump straight; blocked jumps permit diagonals only', () => {
  const s = { ...initialState(), pawns: [{ x: 4, y: 4 }, { x: 4, y: 3 }] };
  assert.ok(has(legalPawnMoves(s), 4, 2)); assert.ok(!has(legalPawnMoves(s), 3, 3));
  s.walls = [{ x: 4, y: 2, o: 'h' }]; const moves = legalPawnMoves(s);
  assert.ok(!has(moves, 4, 2)); assert.ok(has(moves, 3, 3)); assert.ok(has(moves, 5, 3));
  const edge = { ...initialState(), pawns: [{ x: 4, y: 1 }, { x: 4, y: 0 }] };
  assert.ok(has(legalPawnMoves(edge), 3, 0)); assert.ok(has(legalPawnMoves(edge), 5, 0));
});
test('winning stops moves and sets a decisive evaluation', () => {
  const s = { ...initialState(), pawns: [{ x: 3, y: 1 }, { x: 8, y: 0 }] };
  const won = applyMove(s, { type: 'pawn', x: 3, y: 0 }); assert.equal(won.winner, 0); assert.equal(evaluate(won), 20); assert.equal(legalPawnMoves(won).length, 0); assert.throws(() => applyMove(won, parseNotation('i2')), /finished/);
});
test('sample, notation, and JSON imports replay identically and reject malformed games', () => {
  const game = demoGame(); assert.equal(replay(game.moves).length, 21);
  assert.equal(importGame('1. e2 e8 2. e3 e7').moves.length, 4);
  assert.equal(importGame('{"name":"Test","moves":["e2","e8"]}').name, 'Test');
  assert.equal(importGame('{"version":1,"name":"New game","moves":[]}').moves.length, 0);
  for (const input of ['', '1.', '{"moves":[]}', 'e5', 'z3', '{', '{"moves":[null]}', '{"moves":[{"type":"wall","x":8,"y":0,"o":"v"}]}']) assert.throws(() => importGame(input));
});
test('analysis returns legal ranked candidates and never changes the source position', () => {
  const s = replay(demoGame().moves)[12], original = JSON.stringify(s), ranked = analyze(s);
  assert.ok(ranked.length > 3); assert.equal(assess(s, ranked[0].move, ranked).label, 'Best');
  for (let i = 0; i < ranked.length; i++) { applyMove(s, ranked[i].move); if (i) assert.ok(ranked[i - 1].score >= ranked[i].score); }
  assert.equal(JSON.stringify(s), original);
});
test('immediate losing replies rank below a wall that blocks the goal', () => {
  const s = replay('e2 e8 e3 e7 e4 e6 e5 e4 e6 e3 e7 e2'.split(' ').map(parseNotation)).at(-1);
  const ranked = analyze(s), losing = ranked.find(r => notation(r.move) === 'e8'), defense = ranked.find(r => notation(r.move) === 'd2H');
  assert.equal(losing.score, -20); assert.ok(defense.score > losing.score); assert.notEqual(notation(ranked[0].move), 'e8');
  assert.equal(assess(s, losing.move, ranked).label, 'Blunder');
  const terra = applyMove(s, losing.move), win = analyze(terra)[0]; assert.equal(notation(win.move), 'e1'); assert.equal(win.score, 20); assert.equal(evaluate(applyMove(terra, win.move)), -20);
  assert.match(explainMove(terra, parseNotation('e3')), /Missed an immediate win: e1/);
});
test('coaching explains straight and diagonal pawn jumps rather than generic wall advice', () => {
  const s = { ...initialState(), turn: 1, pawns: [{ x: 4, y: 4 }, { x: 4, y: 3 }] };
  assert.match(explainMove(s, parseNotation('e4')), /Jump from e6 to e4/);
});
test('long maze route scores remain inside the immediate win/loss scores', () => {
  const s = initialState(); s.pawns = [{ x: 0, y: 8 }, { x: 8, y: 7 }]; s.stock = [2, 2];
  for (let row = 0; row < 4; row++) for (let x = row % 2 ? 1 : 0; x < 8; x += 2) s.walls.push({ x, y: 1 + row * 2, o: 'h' });
  assert.ok(evaluate(s) > -20 && evaluate(s) < -10);
  const ranked = analyze(s), advance = ranked.find(r => notation(r.move) === 'a2'), retreat = ranked.find(r => notation(r.move) === 'b1');
  assert.ok(ranked[0].score > -20); assert.ok(advance.score > retreat.score);
  assert.ok(assess(s, retreat.move, ranked).accuracy < 100);
  assert.equal(evaluate({ ...s, turn: 1, pawns: [...s.pawns].reverse().map(p => ({ ...p, y: 8 - p.y })), walls: s.walls.map(w => ({ ...w, y: 7 - w.y })) }), -evaluate(s));
});
