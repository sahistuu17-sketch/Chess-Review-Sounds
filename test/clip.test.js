const { test } = require('node:test');
const assert = require('node:assert/strict');
const V = require('../lib/clip-video.js');
const E = require('../lib/effects.js');

const MATE = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6??', 'Qxf7#'];

test('every move type with an effect can become a clip', () => {
  assert.deepEqual(Object.keys(V.TYPES).sort(), Object.keys(E.EFFECTS).sort());
});

test('the game is replayed from its notation', () => {
  const all = V.replay(MATE);
  assert.equal(all.length, 7);
  assert.equal(all[6].to, 'f7');
  assert.equal(all[6].before.length, 32);
  assert.equal(all[6].after.length, 31);
});

test('castling moves both pieces, promotion changes the piece', () => {
  const castle = V.replay(['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5', 'O-O']).pop();
  assert.deepEqual(castle.glides, [{ from: 'e1', to: 'g1' }, { from: 'h1', to: 'f1' }]);
  const promoted = V.replay(['h4', 'g5', 'hxg5', 'h6', 'gxh6', 'a6', 'h7', 'a5', 'hxg8=Q']).pop();
  assert.ok(promoted.after.some((p) => p.square === 'g8' && p.id === 'wQ'));
});

test('moves that do not fit the normal start give no clip', () => {
  assert.equal(V.replay(['Qxf7#']), null);
  assert.equal(V.create({ moves: ['Qxf7#'], type: 'checkmate' }, {}), null);
});

test('the clip is short, and its first move works without a lead-in', () => {
  const clip = V.create({ moves: MATE, type: 'checkmate', pack: 'classic', finisher: 'pistol' }, {});
  assert.ok(clip.duration > 7 && clip.duration < 12, String(clip.duration));
  assert.ok(clip.cues.every((c) => c.at < clip.duration));
  assert.ok(V.create({ moves: ['e4'], type: 'great', pack: 'horror' }, {}));
});
