const { test } = require('node:test');
const assert = require('node:assert/strict');
const V = require('../lib/clip-video.js');
const E = require('../lib/effects.js');

const MATE = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6??', 'Qxf7#'];

test('every move type with an effect can become a clip', () => {
  assert.deepEqual(Object.keys(V.TYPES).sort(), [...V.GOOD, 'mistake', 'blunder'].sort());
  for (const type of Object.keys(V.TYPES)) assert.ok(E.EFFECTS[type], type);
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

test('a clip draws without a painted background, as on the welcome page', () => {
  const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { if (k === 'drawImage' && !a[0]) throw new Error('no image'); return { width: 100 }; }), set: (t, k, v) => { t[k] = v; return true; } });
  const images = Object.fromEntries([...'KQRBNP'].flatMap((p) => [['w' + p, {}], ['b' + p, {}]]));
  const clip = V.create({ moves: MATE, type: 'checkmate', pack: 'horror' }, images);
  for (let t = 0; t < clip.duration; t += 0.5) clip.draw(ctx, t);
});

test('the closing card and the music follow the clip', () => {
  const clip = { moves: MATE, type: 'checkmate', finisher: 'axe', pack: 'classic', shape: 'tall' };
  const plain = V.create(clip, {});
  const card = V.create({ ...clip, card: true }, {});
  assert.ok(card.duration > plain.duration + 1);
  const music = card.cues.find((c) => c.sound === 'music');
  assert.equal(music.length, card.duration);
  assert.ok(music.hit > music.land);
  assert.ok(Math.abs(music.hit - 7.31) < 0.05 && Math.abs(music.land - 6.26) < 0.05); // the beat of the tracks
  const reel = V.createReel({ ...clip, card: true, moments: [{ ply: 5, type: 'blunder' }, { ply: 6, type: 'checkmate' }] }, {});
  assert.equal(reel.cues.filter((c) => c.sound === 'music').length, 2);
});

test('a mate that could not be stopped is counted from the played moves', () => {
  const opera = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ');
  assert.equal(V.mateIn(opera), 2);
  assert.equal(V.mateIn(MATE), 1);
  assert.equal(V.mateIn(opera.slice(0, -1)), 0); // not over
  const clip = V.create({ moves: opera, type: 'checkmate', finisher: 'axe', shape: 'tall', mate: 2 }, {});
  assert.equal(clip.cues.filter((c) => c.sound === 'step').length, 5);
  assert.ok(clip.duration > V.create({ moves: opera, type: 'checkmate', finisher: 'axe', shape: 'tall' }, {}).duration - 1);
});

test('every look has a complete piece set', () => {
  const sets = require('../vendor/sets.json');
  global.self = global.self || {};
  require('../lib/looks.js');
  const looks = Object.entries(self.ReelThemes.THEMES);
  assert.equal(looks.length, 11);
  for (const [id, { name, set }] of looks) {
    assert.ok(name, id);
    if (['chessnut', 'pixel', 'neon'].includes(set)) continue; // Chessnut or drawn by the look itself
    assert.equal(Object.keys(sets[set]).length, 12, id);
    assert.equal(new Set(Object.values(sets[set])).size, 12, id);
  }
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

test('the best moments are picked by weight and kept in playing order', () => {
  const types = ['book', 'mistake', 'blunder', '', 'great', 'brilliant', 'best', 'checkmate'];
  assert.deepEqual(V.pickMoments(types), [{ type: 'great', ply: 4 }, { type: 'brilliant', ply: 5 }, { type: 'checkmate', ply: 7 }]);
  assert.deepEqual(V.pickMoments(['best', undefined, 'mistake', 'miss', 'blunder', 'inaccuracy']), []);
});

test('a sacrifice and the win of a piece are found from the moves, for the winner only', () => {
  const opera = 'e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7 Rd1 Qe6 Bxd7+ Nxd7 Qb8+ Nxb8 Rd8#'.split(' ');
  const list = V.pickMoments(opera.map(() => ''), 5, opera, 0);
  assert.ok(list.some((m) => m.type === 'sacrifice' && opera[m.ply] === 'Qb8+'), JSON.stringify(list));
  const marked = V.pickMoments(opera.map((san) => (san === 'Qb8+' ? 'brilliant' : '')), 5, opera, 0);
  assert.ok(marked.some((m) => m.type === 'brilliant' && m.toMate));
  // Italian Game with a queen taken for nothing.
  const free = 'e4 e5 Nf3 Nc6 Bc4 Qg5 Nxg5 Nf6 O-O Bc5 d3 O-O'.split(' ');
  assert.deepEqual(V.pickMoments(free.map(() => ''), 3, free, 0), [{ ply: 6, type: 'gain', size: 9 }]);
  assert.deepEqual(V.pickMoments(free.map(() => ''), 3, free, 1), []);
  assert.deepEqual(V.pickMoments(free.map(() => ''), 3, free), []);
  assert.deepEqual(V.pickMoments(free.map((_, i) => (i === 6 ? 'mistake' : '')), 3, free, 0), []);
});

test('a mistake becomes a lesson only when the other player punished it', () => {
  const free = 'e4 e5 Nf3 Nc6 Bc4 Qg5 Nxg5 Nf6 O-O Bc5 d3 O-O'.split(' ');
  const types = free.map((_, i) => (i === 5 ? 'blunder' : ''));
  assert.deepEqual(V.pickLessons(types, free, 1), [{ ply: 5, type: 'blunder', lesson: 1, lost: 9 }]);
  const missed = 'e4 e5 Nf3 Nc6 Bc4 Qg5 O-O Qg6'.split(' ');
  assert.deepEqual(V.pickLessons(missed.map((_, i) => (i === 5 ? 'blunder' : '')), missed, 1), []);
  const clip = V.create({ moves: free.slice(0, 7), type: 'blunder', lesson: 1, pack: 'classic' }, {});
  assert.ok(clip.duration > 7 && clip.duration < 16, String(clip.duration));
  const fail = clip.cues.find((c) => c.type === 'blunder');
  assert.ok(clip.cues.some((c) => c.sound === 'step' && c.at > fail.at), 'the answer comes after the mistake');
});

test('the moment most worth watching comes first', () => {
  const order = [{ type: 'sacrifice', size: 9, toMate: true }, { type: 'brilliant' }, { type: 'blunder', lesson: 7, lost: 100 }, { type: 'blunder', lesson: 1, lost: 9 },
    { mate: 4 }, { type: 'great' }, { type: 'checkmate' }, { type: 'tricky' }, { type: 'gain', size: 3 }].map((m) => V.appeal(m));
  assert.deepEqual(order, [...order].sort((a, b) => b - a), order.join());
  const mistake = { type: 'mistake', lesson: 1, lost: 3 };
  assert.ok(V.appeal({ type: 'mistake', lesson: 3, lost: 2 }) > V.appeal({ mate: 4 }));
  assert.ok(V.appeal(mistake, true) > V.appeal(mistake));
});

test('a reel plays its moments one after the other, with the finisher only at the mate', () => {
  const moments = [{ ply: 1, type: 'great' }, { ply: 5, type: 'brilliant' }, { ply: 6, type: 'checkmate' }];
  const reel = V.createReel({ moves: MATE, moments, pack: 'classic', finisher: 'pistol' }, {});
  assert.ok(reel.duration > 12 && reel.duration < 30, String(reel.duration));
  assert.deepEqual(reel.cues.filter((c) => c.type).map((c) => c.type), ['great', 'brilliant', 'checkmate']);
  assert.equal(reel.cues.filter((c) => c.sound === 'finisher').length, 1);
  assert.ok(reel.cues.every((c, i) => c.at < reel.duration && (!i || c.at >= reel.cues[i - 1].at)));
});

test('in every shape the board fits in the picture', () => {
  for (const [name, l] of Object.entries(V.LAYOUTS)) {
    assert.ok(l.board.left >= 0 && l.board.left + l.board.width <= l.width, name);
    assert.ok(l.board.top + l.board.width * (1 + 104 / 980) <= l.height, name);
  }
});
