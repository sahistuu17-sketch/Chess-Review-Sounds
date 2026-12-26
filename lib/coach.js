// The notes after a game: where the player rushed, thought long for nothing or ran low on time.
//
// Pure functions. Everything comes from the page: the time chess.com prints next to each move, the
// clocks beside the board and the classifications of the moves. Without times the notes use the
// classifications alone. No engine, no network, nothing stored.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./detect.js'), require('chess.js').Chess);
  else root.ChessSoundsCoach = factory(root.ChessSoundsDetect, root.ChessJs.Chess);
})(typeof self !== 'undefined' ? self : this, function (Detect, Chess) {
  const ERRORS = ['mistake', 'miss', 'blunder'];
  const NAMES = { mistake: 'Mistake', miss: 'Missed chance', blunder: 'Blunder' };
  const BASES = [15, 30, 45, 60, 90, 120, 180, 240, 300, 420, 480, 600, 900, 1200, 1500, 1800, 2700, 3600, 5400, 7200];
  // chess.com's own list, in minutes and seconds: these win when more than one control fits.
  const USUAL = ['30+0', '60+0', '60+1', '120+1', '180+0', '180+2', '300+0', '300+5', '600+0', '600+5', '900+10', '1200+0', '1800+0', '3600+0'];
  const INCREMENTS = [0, 1, 2, 3, 5, 10, 15, 20, 30, 45, 60];

  // "2:57", "0:02.8" or "1:02:03" in seconds, null for anything else.
  function seconds(text) {
    const parts = String(text || '').trim().split(':');
    if (parts.length < 2 || !parts.every((p) => /^\d+(\.\d+)?$/.test(p))) return null;
    return parts.reduce((sum, p) => sum * 60 + Number(p), 0);
  }

  const total = (list) => list.reduce((a, b) => a + b, 0);
  const own = (list, side, end = list.length) => list.filter((_, i) => i % 2 === side && i < end);

  // The page does not name the time control, so it is worked out from what the clocks showed after
  // some moves: `seen` holds { ply, clocks: [white, black] }. Null until only one control (or only
  // one of the usual ones) fits.
  function timeControl(times, seen) {
    if (!seen.length) return null;
    const fits = [];
    for (const base of BASES) for (const inc of INCREMENTS) {
      const ok = seen.every(({ ply, clocks }) => clocks.every((shown, side) => {
        // After the last move the other clock may have run on, down to 0:00.
        if (ply === times.length - 1 && side !== ply % 2) return true;
        const spent = own(times, side, ply + 1);
        const left = Math.max(0, base + inc * spent.length - total(spent));
        return left > shown - 0.6 && left < shown + 1.6; // whole seconds are shown
      }));
      if (ok) fits.push({ base, inc });
    }
    const usual = fits.filter(({ base, inc }) => USUAL.includes(`${base}+${inc}`));
    return fits.length === 1 ? fits[0] : usual.length === 1 ? usual[0] : null;
  }

  // Seconds on the player's clock before each of their moves, by ply.
  function clockBefore(times, side, { base, inc }) {
    const left = [];
    let clock = base;
    for (let i = side; i < times.length; i += 2) {
      left[i] = clock;
      clock = Math.max(0, clock + inc - times[i]);
    }
    return left;
  }

  function median(list) {
    const sorted = [...list].sort((a, b) => a - b);
    return sorted.length ? sorted[sorted.length >> 1] : 0;
  }

  // The first ply with at most six pieces besides kings and pawns, or Infinity.
  function endgameFrom(moves) {
    const game = new Chess();
    for (let i = 0; i < moves.length; i++) {
      try { if (!game.move(moves[i])) return Infinity; } catch (e) { return Infinity; }
      if ((game.fen().split(' ')[0].match(/[qrbn]/gi) || []).length <= 6) return i + 1;
    }
    return Infinity;
  }

  const shortTime = (s) => (s < 10 ? s.toFixed(1) : String(Math.round(s))) + 's';
  const clockTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
  const moveName = (ply, san) => `${(ply >> 1) + 1}${ply % 2 ? '...' : '.'} ${san}`;

  // moves: notation by ply; times: seconds by ply; types: classification by ply (or null);
  // side: 0 when the player had White, 1 for Black. Returns { notes, focus }.
  // Without `control` only the classifications count.
  function analyse({ moves, times, types, side, control }) {
    const marked = moves.map((_, i) => i).filter((i) => i % 2 === side && ERRORS.includes(types[i]));
    const result = control ? timed({ moves, times, types, side, control }) : { notes: [], errors: marked, rushed: [], left: [], base: 0 };
    const { notes } = result;
    // Room left on the sheet goes to the worst marked moves.
    const named = notes.map((n) => n.ply);
    marked.filter((i) => types[i] !== 'mistake' && !named.includes(i))
      .sort((a, b) => (types[b] === 'blunder') - (types[a] === 'blunder') || a - b).slice(0, 3 - notes.length)
      .sort((a, b) => a - b)
      .forEach((i) => notes.push({ kind: 'marked', ply: i, title: 'Look at this one again', text: `${moveName(i, moves[i])}: ${NAMES[types[i]]}` }));
    return { notes, focus: focus({ ...result, moves, side }) };
  }

  function timed({ moves, times, types, side, control }) {
    const { base } = control;
    const left = clockBefore(times, side, control);
    const plies = moves.map((_, i) => i).filter((i) => i % 2 === side && times[i] !== undefined);
    const usual = median(plies.filter((i) => i >= 10 && left[i] > base * 0.15).map((i) => times[i]));
    const errors = plies.filter((i) => ERRORS.includes(types[i]));

    const rushed = usual ? errors.filter((i) => i >= 10 && times[i] <= usual / 2 && left[i] >= base / 4)
      .sort((a, b) => times[a] / usual - times[b] / usual) : [];
    const long = errors.filter((i) => times[i] >= base * 0.1 && times[i] >= usual * 3).sort((a, b) => times[b] - times[a]);
    const low = plies.find((i) => left[i] < base * 0.1);
    const lowMoves = low === undefined ? 0 : plies.filter((i) => i >= low).length;
    const thinks = plies.filter((i) => times[i] >= base * 0.1 && (low === undefined || i < low))
      .sort((a, b) => times[b] - times[a]).slice(0, 2).sort((a, b) => a - b);

    const notes = [];
    for (const i of rushed.slice(0, 2)) {
      notes.push({ kind: 'rushed', ply: i, title: 'You rushed here', text: `${moveName(i, moves[i])} in ${shortTime(times[i])}, with ${clockTime(left[i])} left` });
    }
    if (lowMoves >= 5) {
      const spent = thinks.map((i) => `${shortTime(times[i])} on move ${(i >> 1) + 1}`).join(' and ');
      notes.push({ kind: 'low', ply: low, title: 'You ran low on time',
        text: `Under ${shortTime(base * 0.1)} from move ${(low >> 1) + 1}.` + (spent ? ` Before that you spent ${spent}.` : '') });
    }
    // Not when the note above already names this move.
    const unnamed = long.find((i) => lowMoves < 5 || !thinks.includes(i));
    if (unnamed !== undefined && notes.length < 3) {
      const i = unnamed;
      notes.push({ kind: 'long', ply: i, title: 'A long think that went wrong', text: `${moveName(i, moves[i])} after ${shortTime(times[i])}` });
    }

    return { notes, left, base, errors, rushed };
  }

  // One thing to work on, the most frequent problem of this game first.
  function focus({ notes, moves, left, side, base, errors, rushed }) {
    const at20 = left[38 + side];
    if (rushed.length && (rushed.length > 1 || !notes.some((n) => n.kind === 'low'))) {
      const retook = rushed.some((i) => /x/.test(moves[i]) && /x/.test(moves[i - 1] || ''));
      return retook ? 'Before you take back, look for a second option. Taking back at once is not always best.'
        : 'When you have time, look at your opponent\u2019s best reply before you move.';
    }
    if (notes.some((n) => n.kind === 'low')) {
      const goal = Math.round(base * 0.45 / 5) * 5;
      if (at20 !== undefined && at20 < goal) return `You had ${clockTime(at20)} left at move 20. Next game, try to get there with ${clockTime(goal)} or more.`;
      return 'Next game, decide faster when two moves look equally good, and keep that time for the end.';
    }
    if (errors.length >= 3) {
      const end = endgameFrom(moves);
      const phases = [
        ['the opening', 'Go over the first moves of this opening once more.', errors.filter((i) => i < 20 && i < end)],
        ['the endgame', 'Endgame practice would help you most.', errors.filter((i) => i >= end)],
      ];
      for (const [name, advice, list] of phases) {
        if (list.length * 3 >= errors.length * 2) return `${list.length} of your ${errors.length} marked mistakes came in ${name}. ${advice}`;
      }
    }
    if (notes.some((n) => n.kind === 'long')) return 'If a long think gives no clear answer, play the safest good move and keep the time.';
    return '';
  }

  // Reads a finished game from the review page, or null when the game is not over. `times` is null when some are missing.
  // `known` gives the classification of a move seen earlier on the board, by data-node.
  function read(doc, known) {
    const plies = [...doc.querySelectorAll('.main-line-ply')];
    if (plies.length < 10) return null;
    const moves = plies.map((el) => Detect.notation(el.querySelector('.node-highlight-content')));
    const result = doc.querySelector('.game-result');
    if (!/#/.test(moves[moves.length - 1]) && !/1-0|0-1|1\/2|½/.test(result ? result.textContent : '')) return null;
    const times = [];
    for (const el of doc.querySelectorAll('[data-move-list-el="timestamp"][data-ply][data-time]')) {
      times[Number(el.getAttribute('data-ply')) - 1] = Number(el.getAttribute('data-time')) / 10;
    }
    // Daily games and games against bots have no times, and they can be switched off in the settings.
    const complete = moves.every((_, i) => Number.isFinite(times[i]));
    const board = doc.querySelector('wc-chess-board, chess-board');
    const side = board && board.classList.contains('flipped') ? 1 : 0;
    const types = plies.map((el) => Detect.listedType(el) || known(el.getAttribute('data-node')) || null);
    // The clock on top belongs to the opponent.
    const shown = [...doc.querySelectorAll('.player-clock')].map((el) => seconds(el.textContent));
    const ply = plies.findIndex((el) => el.querySelector('.node-highlight-content.selected'));
    const clocks = shown.length === 2 && shown.every((s) => s !== null) && ply >= 0
      ? { ply, clocks: side ? [shown[0], shown[1]] : [shown[1], shown[0]] } : null;
    return { moves, times: complete ? times.slice(0, moves.length) : null, types, side, clocks, reviewed: Detect.isReviewed(doc) || types.some(Boolean) };
  }

  return { seconds, timeControl, clockBefore, endgameFrom, analyse, read };
});
