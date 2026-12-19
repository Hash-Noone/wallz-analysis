import { test } from 'node:test';
import assert from 'node:assert/strict';
import { demoGame, importGame, notation, replay } from './engine.js';
import { createReplayLink, readReplayLink, importReplayInput, loadReplayLocation, replayShareText } from './sharing.js';

const base = 'https://escape.example/review?private=value#old';
const pack = data => `${base.split('?')[0]}#replay=${Buffer.from(JSON.stringify(data)).toString('base64url')}`;

test('share links round-trip Unicode titles, complete moves and the selected position without private metadata', () => {
  const game = { ...demoGame(), name: 'Sage’s win — 棋 🟢', email: 'not-shared@example.test', account: { private: true } };
  const before = JSON.stringify(game), url = createReplayLink(game, 7, base), opened = readReplayLink(url);
  assert.equal(new URL(url).search, '');
  assert.equal(opened.game.name, game.name);
  assert.equal(opened.cursor, 7);
  assert.deepEqual(opened.game.moves, game.moves);
  assert.deepEqual(replay(opened.game.moves), replay(game.moves));
  assert.notEqual(opened.game.id, game.id);
  assert.equal(opened.game.email, undefined);
  const payload = JSON.parse(Buffer.from(new URL(url).hash.split('=')[1], 'base64url'));
  assert.deepEqual(Object.keys(payload).sort(), ['m', 'n', 'p', 'v']);
  assert.equal(JSON.stringify(game), before);
});

test('initial positions, complete legal variation snapshots and finished-game results survive sharing', () => {
  const empty = importGame('{"version":1,"name":"Opening","moves":[]}');
  assert.equal(readReplayLink(createReplayLink(empty, 0, base)).cursor, 0);
  const variation = { ...demoGame(), moves: demoGame().moves.slice(0, 6) };
  assert.equal(readReplayLink(createReplayLink(variation, 4, base)).game.moves.length, 6);
  const won = importGame('d1 e8 d2 e7 d3 e6 d4 e5 d5 e4 d6 e3 d7 e2 d8 f2 d9');
  assert.match(replayShareText(won), /Sage won with 10 walls left\.\nReplay:/);
  const restored = readReplayLink(createReplayLink(won, won.moves.length, base));
  assert.equal(replay(restored.game.moves).at(-1).winner, 0);
  assert.equal(restored.cursor, won.moves.length);
  assert.match(replayShareText(empty), /Review this Escape game\./);
});

test('damaged, unsupported, oversized and illegal replays fail closed with readable errors', () => {
  const valid = { v: 1, n: 'Replay', m: ['e2', 'e8'], p: 1 };
  for (const suffix of ['', '!!!', 'bnVsbA', '____']) assert.throws(() => readReplayLink(`https://escape.example/#replay=${suffix}`));
  for (const p of [-1, 3, 0.5, '1', null]) assert.throws(() => readReplayLink(pack({ ...valid, p })), /selected position/);
  assert.throws(() => readReplayLink(pack({ ...valid, v: 2 })), /unsupported version/);
  assert.throws(() => readReplayLink(pack({ ...valid, m: ['e5'] })), /Move 1/);
  assert.throws(() => readReplayLink(pack({ ...valid, m: [null] })), /valid game/);
  assert.throws(() => readReplayLink(pack({ ...valid, n: 'x'.repeat(81) })), /valid game/);
  assert.throws(() => readReplayLink(`https://escape.example/#replay=${'A'.repeat(16000)}`), /too long/);
  assert.throws(() => createReplayLink(demoGame(), 21, base), /position/);
  assert.throws(() => createReplayLink(demoGame(), 0, 'javascript:alert(1)'), /HTTP/);
  assert.equal(readReplayLink('https://escape.example/#other=hello'), null);
  assert.match(loadReplayLocation('https://escape.example/#replay=!!!').error, /damaged/);
  assert.deepEqual(loadReplayLocation('https://escape.example/'), {});
});

test('imports accept Escape links and complete share messages but never fetch unsupported provider URLs', () => {
  const game = demoGame(), url = createReplayLink(game, 3, base);
  assert.equal(importReplayInput(url).cursor, 3);
  assert.deepEqual(importReplayInput(`${replayShareText(game)}\n${url}`).game.moves, game.moves);
  assert.equal(importReplayInput('e2 e8').game.moves.length, 2);
  assert.equal(importReplayInput('{"name":"https://example.test is a title","moves":["e2"]}').game.moves.length, 1);
  assert.throws(() => importReplayInput('https://barricade.gg/analysis?game=example'), /not supported yet/);
  assert.throws(() => importReplayInput(`${url}\n${url}`), /one replay link/);
  assert.deepEqual(importReplayInput(url).game.moves.map(notation), game.moves.map(notation));
});

test('copied messages round-trip titles containing braces, URLs and embedded newlines', () => {
  for (const name of ['{Tournament}', 'Review https://example.test', '{See https://example.test}', '  Review\nhttps://example.test\nReplay:\ntext  ']) {
    const game = { ...demoGame(), name }, url = createReplayLink(game, 7, base);
    const shared = importReplayInput(`${replayShareText(game)}\n${url}`);
    assert.equal(shared.game.name, name);
    assert.equal(shared.cursor, 7);
    assert.deepEqual(shared.game.moves, game.moves);
  }
});

test('multiple copied messages never silently import only the last replay', () => {
  const first = demoGame(), second = { ...demoGame(), name: '{Second game}', moves: demoGame().moves.slice(0, 6) };
  const messages = [first, second].map(game => `${replayShareText(game)}\n${createReplayLink(game, 3, base)}`);
  assert.throws(() => importReplayInput(messages.join('\n\n')));
  assert.throws(() => importReplayInput(messages.reverse().join('\n')));
  assert.equal(importReplayInput(messages[0].replace(/\n/g, '\r\n')).cursor, 3);
});
