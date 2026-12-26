const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const C = require('../lib/config.js');
const D = require('../lib/detect.js');
const E = require('../lib/effects.js');

const SOUNDS = path.join(__dirname, '..', 'sounds');
const index = JSON.parse(fs.readFileSync(path.join(SOUNDS, 'index.json'), 'utf8'));
const types = Object.keys(C.TYPES);
const own = 'data:audio/mpeg;base64,AAAA';

test('every pack has an existing sound for every type the detector knows', () => {
  assert.deepEqual([...D.TYPES, ...D.END_TYPES, ...D.PLAIN_TYPES].sort(), [...types].sort());
  for (const pack of index.packs) {
    for (const type of types) {
      assert.ok(pack.sounds[type].length, `${pack.id} ${type}`);
      for (const s of pack.sounds[type]) assert.ok(fs.existsSync(path.join(SOUNDS, s.file)), s.file);
    }
  }
});

test('a fresh install plays the classic pack without any setup', () => {
  const state = C.load({}, index);
  for (const type of types) assert.equal(C.resolve(state, index, type).file, `${type}-1.mp3`);
});

test('0.6 setups keep their sounds and their silent slots after the update', () => {
  const state = C.load({
    settings: { volume: 0.3 },
    sounds: { brilliant: own, blunder: own, best: own },
    names: { brilliant: 'Built-in: Sparkle', blunder: 'Built-in: Slide whistle fall', best: 'mine.mp3' },
    trims: { best: { start: 1 } },
  }, index);
  assert.equal(state.settings.volume, 0.3);
  assert.equal(C.resolve(state, index, 'brilliant').file, 'brilliant-1.mp3');
  assert.equal(C.resolve(state, index, 'blunder').file, 'blunder-2.mp3');
  assert.equal(C.resolve(state, index, 'best').data, own);
  assert.equal(C.resolve(state, index, 'good'), null);
  assert.equal(C.resolve(state, index, 'tricky').file, 'tricky-1.mp3');
  const again = C.load({ schema: 2, ...state }, index);
  assert.deepEqual(again, state);
});

test('switching packs keeps own files and silent slots', () => {
  const state = C.load({
    schema: 2, sounds: { best: own }, names: { best: 'mine.mp3' },
    picks: { good: 'off', great: 'great-2.mp3' }, trims: { best: { start: 1 }, great: { start: 1 } },
  }, index);
  C.usePack(state, 'horror');
  assert.equal(C.resolve(state, index, 'best').data, own);
  assert.equal(C.resolve(state, index, 'good'), null);
  assert.equal(C.resolve(state, index, 'great').file, 'horror-great.mp3');
  assert.deepEqual(state.trims, { best: { start: 1 } });
});

test('an unknown pack or pick falls back to a real sound', () => {
  const state = C.load({ schema: 2, settings: { pack: 'gone' }, picks: { best: 'gone.mp3' } }, index);
  assert.equal(C.resolve(state, index, 'best').file, 'best-1.mp3');
});

test('destination square is read from the notation', () => {
  assert.deepEqual(E.destination('Qxf7#', false), { file: 6, rank: 7 });
  assert.deepEqual(E.destination('Nbd2 ', false), { file: 4, rank: 2 });
  assert.deepEqual(E.destination('R1e1', false), { file: 5, rank: 1 });
  assert.deepEqual(E.destination('exd8=Q+', false), { file: 4, rank: 8 });
  assert.deepEqual(E.destination('O-O', false), { file: 7, rank: 1 });
  assert.deepEqual(E.destination('O-O-O', true), { file: 3, rank: 8 });
  assert.equal(E.destination('', false), null);
});

test('square position follows the board orientation', () => {
  const board = { left: 100, top: 50, width: 800 };
  assert.deepEqual(E.squareRect(board, { file: 1, rank: 1 }, false), { x: 150, y: 800, size: 100 });
  assert.deepEqual(E.squareRect(board, { file: 1, rank: 1 }, true), { x: 850, y: 100, size: 100 });
});

test('the finisher follows the pack unless one is chosen', () => {
  const F = require('../lib/finishers.js');
  assert.deepEqual(index.finishers.map((f) => f.id).sort(), [...F.ids].sort());
  for (const f of index.finishers) assert.ok(fs.existsSync(path.join(SOUNDS, f.file)), f.file);
  const pick = (settings) => C.finisher(C.load({ schema: 2, settings }, index), index);
  assert.equal(pick({}).id, 'pistol');
  assert.equal(pick({ pack: 'horror' }).id, 'void');
  assert.equal(pick({ pack: 'horror', finisher: 'axe' }).id, 'axe');
  assert.equal(pick({ finisher: 'off' }), null);
});

test("the opponent's moves can use another pack", () => {
  const state = C.load({ schema: 2, settings: { opponentPack: 'arcade' }, picks: { good: 'off' } }, index);
  assert.equal(C.resolve(state, index, 'best', false).file, 'best-1.mp3');
  assert.equal(C.resolve(state, index, 'best', true).file, 'arcade-best.mp3');
  assert.equal(C.resolve(state, index, 'good', true), null);
});

test('a combo counts good moves in a row by one player', () => {
  const seen = new Map([['0-0', 'best'], ['0-1', 'blunder'], ['0-2', 'great'], ['0-4', 'excellent'], ['0-8', 'best']]);
  assert.equal(C.combo(seen, '0-4'), 3);
  assert.equal(C.combo(seen, '0-1'), 0);
  assert.equal(C.combo(seen, '0-8'), 1);
});
