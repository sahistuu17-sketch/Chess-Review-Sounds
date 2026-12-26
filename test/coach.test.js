const { test } = require('node:test');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const C = require('../lib/coach.js');

// A real 3+2 game as chess.com showed it: the notation, and the time per move in tenths of a second.
const MOVES = 'd4 d5 c4 e6 Nf3 Nf6 g3 c5 Bg2 cxd4 Nxd4 Bb4+ Bd2 Bxd2+ Nxd2 O-O O-O b6 cxd5 Nxd5 e4 Nf6 e5 Nd5 Nc4 Ba6 b3 Nd7 Re1 Nc5 Nd6 Nd3 Re4 Nc3 Qh5 g6 Qh6 Nxe4 Bxe4 Nxe5 N6b5 Bxb5 Nxb5 Rc8 Nxa7 Qd4 Re1 Ng4 Qf4 f5 Bg2 Qxf4 gxf4 Rc2 f3 Rxa2 Nc6 Nf6 Rxe6 Nd5 Ne7+ Nxe7 Rxe7 Rd8 Re1 Rdd2 Bf1 Rxh2'.split(' ');
const TENTHS = [45, 11, 5, 11, 10, 8, 15, 21, 16, 34, 60, 14, 22, 41, 38, 15, 14, 23, 119, 14, 27, 43, 55, 14, 31, 69, 73, 58, 20, 131, 78, 75, 178, 49, 66, 75, 126, 22, 1, 48, 553, 129, 1, 32, 114, 62, 76, 188, 153, 229, 386, 80, 1, 30, 23, 48, 25, 249, 15, 100, 42, 27, 1, 40, 49, 46, 14, 53];
const TIMES = TENTHS.map((t) => t / 10);
const CONTROL = { base: 180, inc: 2 };
const types = (marks) => MOVES.map((_, i) => marks[i] || null);

// Same structure as the move list of a chess.com review page.
function page({ marks = {}, selected = 40, top = '1:06', bottom = '2:22', flipped = false, result = '0-1', times = true } = {}) {
  const ply = (i) => MOVES[i] === undefined ? '' : `<div data-node="0-${i}" class="node ${i % 2 ? 'black' : 'white'}-move main-line-ply">`
    + `<span class="node-highlight-content${i === selected ? ' selected' : ''}"${marks[i] ? ` style="color: var(--color-classification-${marks[i]})"` : ''}>${MOVES[i]} </span></div>`;
  const time = (i) => times && MOVES[i] !== undefined ? `<div data-move-list-el="timestamp" data-ply="${i + 1}" data-time="${TENTHS[i]}">${TENTHS[i] / 10}s</div>` : '';
  let rows = '';
  for (let i = 0; i < MOVES.length; i += 2) rows += `<div class="main-line-row">${i / 2 + 1}. ${ply(i)}${ply(i + 1)}${time(i)}${time(i + 1)}</div>`;
  return new JSDOM(`<div class="player-clock">${top}</div><wc-chess-board class="board${flipped ? ' flipped' : ''}"></wc-chess-board>`
    + `<div class="player-clock">${bottom}</div>${rows}<span class="game-result">${result}</span>`).window.document;
}
const none = () => null;

test('clock text', () => {
  assert.equal(C.seconds('2:57'), 177);
  assert.equal(C.seconds('0:02.8'), 2.8);
  assert.equal(C.seconds('1:02:03'), 3723);
  assert.equal(C.seconds('3 days'), null);
});

test('the time control follows from the clocks', () => {
  assert.deepEqual(C.timeControl(TIMES, [{ ply: 10, clocks: [176, 181] }]), CONTROL);
  assert.deepEqual(C.timeControl(TIMES, [{ ply: 40, clocks: [66, 142] }]), CONTROL);
  // Lost on time: the clock of the player to move shows 0:00 after the last move.
  assert.deepEqual(C.timeControl(TIMES, [{ ply: 67, clocks: [0, 39] }]), CONTROL);
  assert.equal(C.timeControl(TIMES, []), null);
  assert.equal(C.timeControl(TIMES, [{ ply: 40, clocks: [500, 2] }]), null);
});

test('reads a finished game from the page', () => {
  const game = C.read(page({ marks: { 38: 'blunder' } }), none);
  assert.deepEqual(game.moves, MOVES);
  assert.deepEqual(game.times, TIMES);
  assert.deepEqual(game.clocks, { ply: 40, clocks: [142, 66] });
  assert.equal(game.types[38], 'blunder');
  assert.equal(game.side, 0);
  assert.equal(game.reviewed, true);
});

test('with Black at the bottom the clocks change places', () => {
  const game = C.read(page({ flipped: true }), none);
  assert.equal(game.side, 1);
  assert.deepEqual(game.clocks.clocks, [66, 142]);
});

test('stays quiet when the game is not over', () => {
  assert.equal(C.read(page({ result: '*' }), none), null);
  assert.equal(C.read(page({ result: '' }), none), null);
  assert.equal(C.read(new JSDOM('<body></body>').window.document, none), null);
});

test('classifications seen on the board count too', () => {
  const game = C.read(page(), (key) => (key === '0-38' ? 'blunder' : null));
  assert.equal(game.types[38], 'blunder');
  assert.equal(game.reviewed, true);
  assert.equal(C.read(page(), none).reviewed, false);
});

test('a rushed blunder and time trouble', () => {
  const { notes, focus } = C.analyse({ moves: MOVES, times: TIMES, types: types({ 38: 'blunder' }), side: 0, control: CONTROL });
  assert.deepEqual(notes.map((n) => [n.kind, n.ply]), [['rushed', 38], ['low', 52]]);
  assert.match(notes[0].text, /^20\. Bxe4 in 0\.1s, with 1:5\d left$/);
  assert.match(notes[1].text, /^Under 18s from move 27\. Before that you spent 55s on move 21 and 39s on move 26\.$/);
  assert.ok(focus);
});

test('a fast move that was fine is not mentioned, and neither are the opponent\u2019s mistakes', () => {
  const good = C.analyse({ moves: MOVES, times: TIMES, types: types({ 38: 'best', 39: 'blunder' }), side: 0, control: CONTROL });
  assert.ok(good.notes.every((n) => n.kind === 'low'));
  const black = C.analyse({ moves: MOVES, times: TIMES, types: types({ 38: 'blunder' }), side: 1, control: CONTROL });
  assert.deepEqual(black.notes, []);
  assert.equal(black.focus, '');
});

test('a long think that still went wrong', () => {
  const { notes } = C.analyse({ moves: MOVES, times: TIMES, types: types({ 57: 'mistake' }), side: 1, control: CONTROL });
  assert.deepEqual(notes.map((n) => [n.kind, n.ply]), [['long', 57]]);
});

test('the endgame starts when six pieces are left', () => {
  const start = C.endgameFrom(MOVES);
  assert.ok(start > 40 && start < MOVES.length);
  assert.equal(C.endgameFrom(['e4', 'nonsense']), Infinity);
});

test('without move times the notes use the marks of the review', () => {
  const game = C.read(page({ times: false, marks: { 10: 'mistake', 38: 'blunder', 41: 'blunder', 50: 'miss' } }), none);
  assert.equal(game.times, null);
  const { notes } = C.analyse({ ...game, control: null });
  assert.deepEqual(notes.map((n) => [n.kind, n.ply]), [['marked', 38], ['marked', 50]]);
  assert.equal(notes[0].text, '20. Bxe4: Blunder');
});
