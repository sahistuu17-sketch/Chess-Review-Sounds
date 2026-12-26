// The vertical clip of one move: what is on screen and what is heard at any time t (seconds).
// Everything is drawn here with our own board and pieces, nothing is copied from the page.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('chess.js').Chess, require('./effects.js'), require('./config.js').THEMES);
  else root.ChessSoundsClipVideo = factory(root.ChessJs.Chess, root.ChessSoundsEffects, root.ChessSoundsConfig.THEMES);
})(typeof self !== 'undefined' ? self : this, function (Chess, effects, THEMES) {
  // Where everything goes in each video shape. In the tall one the apps cover the top and the
  // bottom with their own buttons, so all text stays between.
  const LAYOUTS = {
    tall: { width: 1080, height: 1920, board: { left: 50, top: 500, width: 980 }, x: 540, room: 980, hook: [300, 80], turn: [448, 46], label: [350, 112], san: [350, 130], mark: [1640, 36] },
    square: { width: 1080, height: 1080, board: { left: 160, top: 188, width: 760 }, x: 540, room: 1020, hook: [80, 50], turn: [160, 34], label: [96, 84], san: [96, 100], mark: [1055, 25] },
    wide: { width: 1920, height: 1080, board: { left: 60, top: 32, width: 920 }, x: 1450, room: 840, hook: [450, 88], turn: [640, 50], label: [500, 104], san: [500, 150], mark: [1010, 34] },
  };
  const PAPER = '#fbf6e6';
  const INK = '#1c211d';
  const GLIDE = 0.24; // time a piece takes to move
  const MATE = 2.8;   // time for the checkmate scene
  const CARD = 1.8;   // time for the closing card
  // step: time per move before the key move, lead: how many of them, after: time after it lands
  const PACE = { step: 0.625, lead: 4, think: 3, after: 2.8 };
  // A mate in several moves: after the first one the rest is played out, one move every `line` seconds.
  const MATE_PACE = { step: 0.625, lead: 2, think: 3, after: 2.8, line: 0.8 };
  // A mistake: it is played among the moves before the pause, shown after it, and then punished.
  // hold: time between showing it and the answer.
  const LESSON_PACE = { step: 0.8, lead: 4, think: 3, after: 2.6, line: 1.3, hold: 1.7 };
  const REEL_PACE = { step: 0.55, lead: 3, think: 2, after: 2 };

  // hooks: texts to choose from, the first one is used until the user picks or writes another.
  const TYPES = {
    brilliant: { hooks: ['Can you find the brilliant move?', 'Would you dare to play this?', 'The move nobody saw coming'], label: 'BRILLIANT !!', color: '#26c2a3' },
    great: { hooks: ['Only one move works here', 'Find the move that saves it', 'You have three seconds'], label: 'GREAT MOVE !', color: '#749bbf' },
    tricky: { hooks: ['Would you fall for this?', 'It looks safe. It is not.', 'Spot the trap'], label: 'TRICKY !?', color: '#7a66f4' },
    sacrifice: { hooks: ['Would you give this away?', 'Nothing is free in chess', 'Why would anyone play this?'], label: 'SACRIFICE', color: '#ffd75e' },
    gain: { hooks: ['Something is up for grabs', 'Find the move that wins material', 'What did they leave behind?'], label: 'WINS MATERIAL', color: '#81b64c' },
    mistake: { hooks: ['Can you spot the mistake?', 'It looked fine. Then this happened.', 'Learn this one from my game'], label: 'MISTAKE ?', color: '#ffa459' },
    blunder: { hooks: ['Can you spot the mistake?', 'It looked fine. Then this happened.', 'One bad move is enough'], label: 'BLUNDER ??', color: '#fa412d' },
    checkmate: { hooks: ['Mate in one. Do you see it?', 'How does this end?', 'Say goodbye to the king'], label: '', color: '#ffd75e' },
  };
  const REEL_HOOKS = ['This game had everything', 'Watch until the end', 'I still think about this game'];

  // Replays the game. Returns one entry per move with the pieces before it and what moves where,
  // or null when the moves do not fit the normal starting position (Chess960, custom positions).
  function replay(moves) {
    const game = new Chess();
    const pieces = () => game.board().flat().filter(Boolean).map((p) => ({ square: p.square, id: p.color + p.type.toUpperCase() }));
    const out = [];
    for (const san of moves) {
      const before = pieces();
      let m;
      try { m = game.move(san.replace(/[?!\s]/g, '').replace(/0/g, 'O')); } catch (e) { return null; }
      const glides = [{ from: m.from, to: m.to }];
      const rank = m.from[1];
      if (m.isKingsideCastle()) glides.push({ from: 'h' + rank, to: 'f' + rank });
      if (m.isQueensideCastle()) glides.push({ from: 'a' + rank, to: 'd' + rank });
      out.push({ san: m.san, white: m.color === 'w', from: m.from, to: m.to, glides, before, after: pieces() });
    }
    return out;
  }

  // How many moves before the end of a game that was mated the mate could no longer be stopped: 2 to 4,
  // or 1. Only moves that were played are looked at, with a check on every move, so this says nothing
  // about a game that is still open.
  function mateIn(moves) {
    const all = replay(moves);
    if (!all || !/#/.test(all[all.length - 1].san)) return 0;
    const game = new Chess();
    let budget = 0;
    const answersLose = (n) => { // the mated side to move
      const replies = game.moves();
      return replies.length > 0 && replies.every((san) => { game.move(san); const lost = wins(n); game.undo(); return lost; });
    };
    const wins = (n) => {
      if (n < 1 || --budget < 0) return false;
      const checks = game.moves().filter((san) => /[+#]/.test(san));
      if (checks.some((san) => san.endsWith('#'))) return true;
      return n > 1 && checks.some((san) => { game.move(san); const won = answersLose(n - 1); game.undo(); return won; });
    };
    for (let n = 4; n > 1; n--) {
      const at = all.length - (2 * n - 1);
      if (at < 0 || !/\+/.test(all[at].san)) continue;
      game.reset();
      for (const m of all.slice(0, at)) game.move(m.san);
      budget = 1500;
      if (wins(n - 1)) continue; // there was a shorter one
      game.move(all[at].san);
      if (answersLose(n - 1) && budget >= 0) return n;
    }
    return 1;
  }

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);

  // clip: { moves, type, flipped, pack, finisher, hook, shape, pace, theme, back, credit, card, mate, lesson }, images: piece id -> image.
  // theme: colours that replace the pack's, back: the painted background with the empty board on it,
  // without it both are drawn plain.
  // The last of `moves` is the key move. With `mate` (2 to 4) it is the first move of that mate, with
  // `lesson` the mistake that many moves before the end.
  function create(clip, images) {
    const layout = LAYOUTS[clip.shape] || LAYOUTS.tall;
    const BOARD = { ...layout.board, height: layout.board.width };
    const S = BOARD.width / 8;
    const scale = BOARD.width / 980;
    const { step: STEP, lead: LEAD, think: THINK, after: AFTER, line: LINE = 0, hold: HOLD = LINE } = clip.pace || (clip.lesson ? LESSON_PACE : clip.mate > 1 ? MATE_PACE : PACE);
    const all = replay(clip.moves);
    if (!all || !all.length) return null;
    const theme = clip.theme || THEMES[clip.pack] || THEMES.classic;
    const kind = TYPES[clip.type];
    const first = all.length - 1 - (clip.mate > 1 ? 2 * clip.mate - 2 : clip.lesson || 0);
    const key = all[first];
    const shown = clip.lesson ? 1 : 0; // the mistake is on the board before the pause
    const lead = all.slice(Math.max(0, first - LEAD + shown), first + shown);
    const line = all.slice(first + 1); // the rest of the mate, or the answer to the mistake
    const last = all[all.length - 1];
    const thinkAt = 0.5 + LEAD * STEP;
    const INTRO = thinkAt - lead.length * STEP;
    const moveAt = thinkAt + THINK;
    const landAt = moveAt + GLIDE;
    const lineAt = (i) => landAt + HOLD + i * LINE; // when a move of the line lands
    const endAt = line.length ? lineAt(line.length - 1) : landAt;
    const sceneAt = clip.lesson ? landAt : clip.finisher ? endAt + 0.35 : endAt;
    const cardAt = (clip.lesson ? endAt : sceneAt) + (clip.finisher ? MATE : AFTER);
    const duration = cardAt + (clip.card ? CARD : 0);

    const spot = (square) => {
      const r = effects.squareRect(BOARD, { file: square.charCodeAt(0) - 96, rank: Number(square[1]) }, clip.flipped);
      return { x: r.x, y: r.y, size: r.size };
    };
    const kingId = key.white ? 'bK' : 'wK';
    const kingAt = spot(last.after.find((p) => p.id === kingId).square);
    const scene = effects.createScene(clip.type, {
      rect: BOARD, at: spot((clip.lesson ? key : last).to), king: { ...kingAt, white: !key.white, image: () => images[kingId] },
    }, { finisher: clip.finisher });

    const cues = [{ at: 0, sound: 'music', length: duration, land: line.length && !clip.lesson ? sceneAt + 0.7 : landAt, hit: clip.finisher ? sceneAt + 0.7 : endAt }];
    lead.forEach((_, i) => cues.push({ at: INTRO + i * STEP + GLIDE, sound: 'step' }));
    for (let i = 0; i < THINK; i++) cues.push({ at: thinkAt + i, sound: 'tick' });
    if (!clip.lesson) cues.push({ at: landAt, sound: 'step' });
    line.forEach((_, i) => cues.push({ at: lineAt(i), sound: 'step' }));
    if (clip.finisher) cues.push({ at: sceneAt, sound: 'finisher' }, { at: sceneAt + 1.1, sound: 'move', type: clip.type });
    else cues.push({ at: sceneAt, sound: 'move', type: clip.type });
    cues.sort((a, b) => a.at - b.at);

    const SLAB = "'CRS Slab', system-ui, sans-serif";
    const SERIF = "'CRS Text', Georgia, serif";
    // Centred text with a hard shadow; long text goes on two lines. `edge` adds a white outline.
    function text(ctx, value, y, size, color, font = SLAB, edge = false) {
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      ctx.font = `${font === SLAB ? 400 : 700} ${size}px ${font}`;
      const wrap = (max) => value.split(' ').reduce((lines, word) => {
        const next = lines.length ? lines[lines.length - 1] + ' ' + word : word;
        return lines.length && ctx.measureText(next).width <= max ? [...lines.slice(0, -1), next] : [...lines, word];
      }, []);
      let lines = wrap(layout.room);
      if (lines.length === 2) { // both lines about as long, no single word left over
        const parts = value.match(/^(.+?[.!?]) (.+)$/); // two sentences break between them
        if (parts && parts.slice(1).every((part) => ctx.measureText(part).width <= layout.room)) lines = parts.slice(1);
        else for (let max = layout.room - 40; max > 300 && wrap(max).length === 2; max -= 40) lines = wrap(max);
      }
      lines.forEach((line, i) => {
        const ly = y + (i - (lines.length - 1) / 2) * size * 1.14;
        ctx.lineWidth = size * 0.2;
        if (edge) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(line, layout.x, ly + size * 0.07); ctx.strokeStyle = '#fff'; ctx.strokeText(line, layout.x, ly); }
        else { ctx.fillStyle = theme.shadow || 'rgba(0,0,0,.5)'; ctx.fillText(line, layout.x, ly + size * 0.06); }
        ctx.fillStyle = color; ctx.fillText(line, layout.x, ly);
      });
    }

    // The scoresheet under the board: moves are written down as they are played, and the last
    // box counts down until the key move fills it.
    function sheet(ctx, t) {
      const top = BOARD.top + BOARD.width;
      const height = 104 * scale;
      const cells = clip.lesson ? (t < landAt ? [...lead, line[0]] : [key, ...line]) : line.length ? [key, ...line] : [...lead, key];
      const question = clip.lesson ? line[0] : key; // the box that counts down
      const w = BOARD.width / cells.length;
      ctx.fillStyle = PAPER; ctx.fillRect(BOARD.left, top, BOARD.width, height);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      cells.forEach((move, i) => {
        const x = BOARD.left + i * w;
        const asked = move === question;
        const written = line.includes(move) ? t >= lineAt(line.indexOf(move)) : move === key && !clip.lesson ? t >= landAt : t >= INTRO + i * STEP;
        if (clip.lesson && move === key && t >= landAt) { ctx.fillStyle = kind.color; ctx.fillRect(x, top, w, height); }
        if (asked && t >= thinkAt) {
          ctx.fillStyle = t >= landAt && !clip.lesson ? kind.color : theme.mark || theme.accent;
          const full = t >= moveAt ? 1 : clamp((t - thinkAt) / THINK);
          ctx.fillRect(x, top, w * full, height);
        }
        if (i) { ctx.fillStyle = '#b9cbd6'; ctx.fillRect(x - 1.5, top, 3, height); }
        const value = written ? move.san : asked ? '?' : '';
        ctx.fillStyle = INK;
        ctx.font = asked ? `400 ${50 * scale}px ${SLAB}` : `700 ${46 * scale}px ${SERIF}`;
        ctx.fillText(value, x + w / 2, top + height / 2 + 3, w - 16);
      });
    }

    function board(ctx, move, p, hideKing, found = !clip.lesson) {
      if (clip.back) ctx.drawImage(clip.back, BOARD.left, BOARD.top, BOARD.width, BOARD.width, BOARD.left, BOARD.top, BOARD.width, BOARD.width);
      else for (let i = 0; i < 64; i++) {
        ctx.fillStyle = ((i >> 3) + i) % 2 ? theme.dark : theme.light;
        ctx.fillRect(BOARD.left + (i % 8) * S, BOARD.top + (i >> 3) * S, S + 0.5, S + 0.5);
      }
      const marks = p > 0 ? [move.from, move.to] : [];
      ctx.fillStyle = found && (move === key || (move === last && !clip.lesson)) && p >= 1 ? kind.color : theme.mark || theme.accent;
      ctx.globalAlpha = 0.45;
      for (const square of marks) { const at = spot(square); ctx.fillRect(at.x - S / 2, at.y - S / 2, S, S); }
      ctx.globalAlpha = 1;
      const put = (id, at) => ctx.drawImage(images[id], at.x - S / 2, at.y - S / 2, S, S);
      const still = p >= 1 ? move.after : move.before.filter((x) => !move.glides.some((g) => g.from === x.square));
      for (const piece of still) if (!(hideKing && piece.id === kingId)) put(piece.id, spot(piece.square));
      if (p < 1) {
        for (const g of move.glides) {
          const a = spot(g.from), b = spot(g.to), q = ease(p);
          put(move.before.find((x) => x.square === g.from).id, { x: a.x + (b.x - a.x) * q, y: a.y + (b.y - a.y) * q });
        }
      }
    }

    // The last thing on screen: what made the clip.
    function closing(ctx, t) {
      const x = layout.width / 2, y = layout.height * 0.44, q = 92 * (1 + 0.3 * Math.exp(-t * 12));
      ctx.fillStyle = theme.top; ctx.fillRect(0, 0, layout.width, layout.height);
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = i === 1 || i === 2 ? theme.dark : theme.light;
        ctx.fillRect(x + (i % 2 ? 0 : -q), y - 150 + (i > 1 ? 0 : -q), q, q);
      }
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const line = (value, at, size, color, font = SLAB) => {
        ctx.font = `${font === SLAB ? 400 : 700} ${size}px ${font}`;
        ctx.fillStyle = color; ctx.fillText(value, x, at);
      };
      ctx.font = `400 170px ${SLAB}`; ctx.lineWidth = 30; ctx.strokeStyle = '#fff'; ctx.strokeText('!!', x, y - 142);
      line('!!', y - 142, 170, TYPES.brilliant.color);
      line('Chess Review Sounds', y + 50, 78, theme.text);
      line('Free on the Chrome Web Store', y + 140, 46, theme.accent, SERIF);
    }

    function draw(ctx, t) {
      if (clip.card && t >= cardAt) { closing(ctx, t - cardAt); return; }
      ctx.fillStyle = theme.top;
      ctx.fillRect(0, 0, layout.width, layout.height);
      if (clip.back) ctx.drawImage(clip.back, 0, 0);

      const since = t - sceneAt;
      ctx.save();
      if (scene && scene.shake) {
        const q = (since - scene.shake.at) / 0.42;
        if (q > 0 && q < 1) {
          ctx.fillStyle = theme.top; // the board painted on the background must not show behind the shaking one
          ctx.fillRect(BOARD.left, BOARD.top, BOARD.width, BOARD.width);
          ctx.translate(Math.sin(q * 28) * scene.shake.px * 2.2 * scale * (1 - q), Math.cos(q * 23) * scene.shake.px * (1 - q));
        }
      }
      sheet(ctx, t);
      if (t < thinkAt) {
        const i = Math.max(0, Math.min(lead.length - 1, Math.floor((t - INTRO) / STEP)));
        if (lead.length) board(ctx, lead[i], clamp((t - INTRO - i * STEP) / GLIDE));
        else board(ctx, key, 0);
      } else if (t < moveAt && lead.length) board(ctx, lead[lead.length - 1], 1);
      else if (line.length && t >= lineAt(0) - GLIDE) {
        const i = Math.min(line.length - 1, Math.floor((t - lineAt(0) + GLIDE) / LINE));
        board(ctx, line[i], clamp((t - lineAt(i) + GLIDE) / GLIDE), scene && scene.finisher && since >= 0);
      } else board(ctx, key, clip.lesson ? 1 : clamp((t - moveAt) / GLIDE), scene && scene.finisher && since >= 0, !clip.lesson || t >= landAt);
      // The checkmate banner stays until the clip ends.
      if (scene && since >= 0) scene.draw(ctx, scene.finisher ? Math.min(since, scene.ms / 1000 - 0.36) : since);
      ctx.restore();

      if (t < landAt) {
        if (t < thinkAt) text(ctx, clip.hook || kind.hooks[0], ...layout.hook, theme.text);
        else if (t < moveAt) text(ctx, String(Math.ceil(moveAt - t)), layout.hook[0], layout.hook[1] * 3 * (1 + 0.4 * Math.exp(-((t - thinkAt) % 1) * 12)), theme.accent);
        if (t >= thinkAt) text(ctx, clip.lesson ? 'One of these moves is a mistake' : key.white ? 'White to move' : 'Black to move', ...layout.turn, theme.accent, SERIF);
      } else if (clip.lesson && t >= lineAt(0) - GLIDE) {
        text(ctx, line[Math.min(line.length - 1, Math.floor((t - lineAt(0) + GLIDE) / LINE))].san, ...layout.san, theme.accent);
        text(ctx, 'This is why', ...layout.turn, theme.text, SERIF);
      } else if (kind.label) {
        const pop = 1 + 0.35 * Math.exp(-(t - landAt) * 9);
        text(ctx, kind.label, layout.label[0], layout.label[1] * pop, kind.color, SLAB, true);
      } else text(ctx, [key, ...line][Math.min(line.length, Math.floor((t - landAt) / (LINE || 1)))].san, ...layout.san, theme.accent);
      ctx.globalAlpha = 0.7;
      text(ctx, clip.credit ? `Chess Review Sounds · pieces: ${clip.credit}` : 'Made with Chess Review Sounds', ...layout.mark, theme.text, SERIF);
      ctx.globalAlpha = 1;
    }

    return { duration, cues, draw, still: thinkAt - 0.05 };
  }

  const VALUE = { P: 1, N: 3, B: 3, R: 5, Q: 9, K: 0 };
  const ERRORS = ['inaccuracy', 'mistake', 'miss', 'blunder'];

  // Good moments of the winner that need no classification, from the moves that were played:
  //   sacrifice: at least a minor piece given up, not taken back at once, then mate or the material back
  //   gain: the move that won the most material for good (at least a minor piece)
  // winner: 0 for White, 1 for Black.
  function winnerMoments(moves, types, winner) {
    const all = replay(moves);
    if (!all) return [];
    const count = (pieces) => pieces.reduce((sum, { id }) => sum + VALUE[id[1]] * ((id[0] === 'w') === (winner === 0) ? 1 : -1), 0);
    const after = all.map((m) => count(m.after));
    const at = (i) => after[Math.min(i, after.length - 1)];
    const mated = /#/.test(all[all.length - 1].san);
    const found = [];
    let gain = null;
    for (let i = winner; i < all.length; i += 2) {
      if (ERRORS.includes(types[i])) continue;
      const before = i ? after[i - 1] : 0;
      const reply = all[i + 1];
      const paid = before - at(i + 2);
      // Taken on the square it moved to, so it was offered and not just left hanging.
      if (reply && /x/.test(reply.san) && reply.to === all[i].to && paid >= 3 && before - at(i + 4) >= 3) {
        const back = after.slice(i + 5, i + 13).some((v) => v >= before);
        const toMate = mated && all.length - i <= 12;
        if (back || toMate) found.push({ ply: i, type: 'sacrifice', size: paid, toMate });
      }
      const won = Math.min(at(i), at(i + 1), at(i + 2), at(i + 3)) - before;
      if (/x|=/.test(all[i].san) && won >= 3 && (!gain || won >= gain.size)) gain = { ply: i, type: 'gain', size: won };
    }
    return gain ? [...found, gain] : found;
  }

  // Mistakes the other player punished, so there is something to learn from them: [{ ply, type, lesson, lost }].
  // lesson: how many moves later the damage is done (material that stays lost, or mate). lost: pawns, 100 for mate.
  // The mistakes of `player` (0 or 1) come first, then the expensive ones.
  function pickLessons(types, moves, player, count = 2) {
    const all = types.some((t) => t === 'mistake' || t === 'blunder') && replay(moves);
    if (!all) return [];
    const worth = (pieces, white) => pieces.reduce((sum, { id }) => sum + VALUE[id[1]] * ((id[0] === 'w') === white ? 1 : -1), 0);
    const found = [];
    all.forEach((move, ply) => {
      if (types[ply] !== 'mistake' && types[ply] !== 'blunder') return;
      const balance = (i) => worth(all[Math.min(i, all.length - 1)].after, move.white);
      const before = worth(move.before, move.white);
      for (const lesson of [1, 3, 5, 7]) {
        const end = ply + lesson;
        if (end >= all.length || ERRORS.includes(types[end])) return; // the other player let it go
        const mate = /#/.test(all[end].san);
        const lost = mate ? 100 : before - Math.max(balance(end), balance(end + 1), balance(end + 2));
        if (mate || (lesson < 5 && lost >= 2)) { found.push({ ply, type: types[ply], lesson, lost }); return; }
      }
    });
    return found.sort((a, b) => (b.ply % 2 === player) - (a.ply % 2 === player) || b.lost - a.lost || a.ply - b.ply).slice(0, count);
  }

  // The best moments of a game: [{ ply, type }] in playing order, at most `count`. Never the errors.
  // types: the type of every move, or an empty value. winner: 0, 1 or null.
  const WEIGHT = { checkmate: 6, brilliant: 5, sacrifice: 4, great: 3, tricky: 2, gain: 1 };
  function pickMoments(types, count = 3, moves = [], winner = null) {
    const list = types.map((type, ply) => ({ type, ply })).filter((m) => WEIGHT[m.type]);
    if (winner !== null) {
      for (const m of winnerMoments(moves, types, winner)) {
        const marked = list.find((x) => x.ply === m.ply); // a Brilliant can be a sacrifice too
        if (marked) marked.toMate = m.toMate;
        else list.push(m);
      }
    }
    return list.map((m) => ({ size: 0, ...m }))
      .sort((a, b) => WEIGHT[b.type] - WEIGHT[a.type] || b.size - a.size || b.ply - a.ply)
      .filter((m, i, sorted) => sorted.findIndex((x) => x.ply === m.ply) === i)
      .slice(0, count).sort((a, b) => a.ply - b.ply).map(({ ply, type, size, toMate }) => ({ ply, type, ...(size && { size }), ...(toMate && { toMate }) }));
  }

  // How much a moment is worth watching, to put the best one of a game first. Our own judgement, in this
  // order: a sacrifice that ends in mate, Brilliant, a punished mistake (mate above all), a mate in
  // 2 to 4, Great, material won. moment: { type, size, toMate, lesson, lost, mate }, mine: the player's own mistake.
  function appeal({ type, size = 0, toMate, lesson, lost = 0, mate }, mine = false) {
    if (toMate) return 100;
    if (mate) return 70 + mate;
    if (lesson) return (lost >= 100 ? 84 : 76 + Math.min(9, lost) / 2) + (mine ? 3 : 0);
    return { brilliant: 90, sacrifice: 80 + size / 2, great: 60, checkmate: 58, tricky: 45, gain: 40 + size }[type] || 0;
  }

  // Several moments of one game after each other. clip: as for create(), with `moments` in place of
  // `type`. The hook opens the first one, the others use the text of their type.
  function createReel(clip, images) {
    const parts = [];
    let at = 0;
    for (const [i, { ply, type }] of clip.moments.entries()) {
      const part = create({
        ...clip, moves: clip.moves.slice(0, ply + 1), type, finisher: type === 'checkmate' ? clip.finisher : null,
        hook: i ? '' : clip.hook, pace: REEL_PACE, card: clip.card && i === clip.moments.length - 1,
      }, images);
      if (!part) return null;
      parts.push({ ...part, at });
      at += part.duration;
    }
    return {
      parts: parts.map((p, i) => ({ at: p.at, ...clip.moments[i] })),
      duration: at,
      cues: parts.flatMap((p) => p.cues.map((cue) => ({ ...cue, at: cue.at + p.at }))),
      still: parts[0].still,
      draw(ctx, t) {
        const part = parts.findLast((p) => t >= p.at) || parts[0];
        part.draw(ctx, Math.min(t - part.at, part.duration));
      },
    };
  }

  return { LAYOUTS, TYPES, REEL_HOOKS, replay, create, createReel, pickMoments, pickLessons, appeal, mateIn, GOOD: Object.keys(WEIGHT) };
});
