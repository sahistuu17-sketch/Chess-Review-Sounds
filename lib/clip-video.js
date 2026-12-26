// The vertical clip of one move: what is on screen and what is heard at any time t (seconds).
// Everything is drawn here with our own board and pieces, nothing is copied from the page.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('chess.js').Chess, require('./effects.js'), require('./config.js').THEMES);
  else root.ChessSoundsClipVideo = factory(root.ChessJs.Chess, root.ChessSoundsEffects, root.ChessSoundsConfig.THEMES);
})(typeof self !== 'undefined' ? self : this, function (Chess, effects, THEMES) {
  const WIDTH = 1080;
  const HEIGHT = 1920;
  // Apps cover the top and the bottom of a video with their own buttons, so all text stays between.
  const BOARD = { left: 50, top: 500, width: 980, height: 980 };
  const S = BOARD.width / 8;
  const PAPER = '#fbf6e6';
  const INK = '#1c211d';
  const INTRO = 0.5;
  const STEP = 0.7;   // per move before the key move
  const GLIDE = 0.24; // time a piece takes to move
  const THINK = 3;
  const AFTER = 2.8;
  const LEAD = 4;     // moves shown before the key move

  const TYPES = {
    brilliant: { hook: 'Can you find the brilliant move?', label: 'BRILLIANT !!', color: '#26c2a3' },
    great: { hook: 'Only one move works here', label: 'GREAT MOVE !', color: '#749bbf' },
    tricky: { hook: 'Would you fall for this?', label: 'TRICKY !?', color: '#7a66f4' },
    mistake: { hook: 'Spot what goes wrong here', label: 'MISTAKE ?', color: '#ffa459' },
    blunder: { hook: 'Wait for it...', label: 'BLUNDER ??', color: '#fa412d' },
    checkmate: { hook: 'Mate in one. Do you see it?', label: '', color: '#ffd75e' },
  };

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

  const clamp = (v) => Math.min(1, Math.max(0, v));
  const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2);

  // clip: { moves, type, flipped, pack, finisher, hook }, images: piece id -> image.
  function create(clip, images) {
    const all = replay(clip.moves);
    if (!all || !all.length) return null;
    const theme = THEMES[clip.pack] || THEMES.classic;
    const kind = TYPES[clip.type];
    const key = all[all.length - 1];
    const lead = all.slice(-1 - LEAD, -1);
    const thinkAt = INTRO + lead.length * STEP;
    const moveAt = thinkAt + THINK;
    const landAt = moveAt + GLIDE;
    const sceneAt = clip.finisher ? landAt + 0.35 : landAt;
    const duration = sceneAt + AFTER;

    const spot = (square) => {
      const r = effects.squareRect(BOARD, { file: square.charCodeAt(0) - 96, rank: Number(square[1]) }, clip.flipped);
      return { x: r.x, y: r.y, size: r.size };
    };
    const kingId = key.white ? 'bK' : 'wK';
    const kingAt = spot(key.after.find((p) => p.id === kingId).square);
    const scene = effects.createScene(clip.type, {
      rect: BOARD, at: spot(key.to), king: { ...kingAt, white: !key.white, image: () => images[kingId] },
    }, { finisher: clip.finisher });

    const cues = lead.map((_, i) => ({ at: INTRO + i * STEP + GLIDE, sound: 'step' }));
    for (let i = 0; i < THINK; i++) cues.push({ at: thinkAt + i, sound: 'tick' });
    cues.push({ at: landAt, sound: 'step' });
    if (clip.finisher) cues.push({ at: sceneAt, sound: 'finisher' }, { at: sceneAt + 1.1, sound: 'move' });
    else cues.push({ at: landAt, sound: 'move' });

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
      let lines = wrap(BOARD.width);
      if (lines.length === 2) { // both lines about as long, no single word left over
        for (let max = BOARD.width - 40; max > 300 && wrap(max).length === 2; max -= 40) lines = wrap(max);
      }
      lines.forEach((line, i) => {
        const ly = y + (i - (lines.length - 1) / 2) * size * 1.14;
        ctx.lineWidth = size * 0.2;
        if (edge) { ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.strokeText(line, WIDTH / 2, ly + size * 0.07); ctx.strokeStyle = '#fff'; ctx.strokeText(line, WIDTH / 2, ly); }
        else { ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.fillText(line, WIDTH / 2, ly + size * 0.06); }
        ctx.fillStyle = color; ctx.fillText(line, WIDTH / 2, ly);
      });
    }

    // The scoresheet under the board: moves are written down as they are played, and the last
    // box counts down until the key move fills it.
    function sheet(ctx, t) {
      const top = BOARD.top + BOARD.width;
      const height = 104;
      const cells = [...lead, key];
      const w = BOARD.width / cells.length;
      ctx.fillStyle = PAPER; ctx.fillRect(BOARD.left, top, BOARD.width, height);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      cells.forEach((move, i) => {
        const x = BOARD.left + i * w;
        const last = move === key;
        const written = last ? t >= landAt : t >= INTRO + i * STEP;
        if (last && t >= thinkAt) {
          ctx.fillStyle = t >= landAt ? kind.color : theme.accent;
          const full = t >= moveAt ? 1 : clamp((t - thinkAt) / THINK);
          ctx.fillRect(x, top, w * full, height);
        }
        if (i) { ctx.fillStyle = '#b9cbd6'; ctx.fillRect(x - 1.5, top, 3, height); }
        const value = written ? move.san : last && t >= thinkAt ? String(Math.max(1, Math.ceil(moveAt - t))) : '';
        ctx.fillStyle = INK;
        ctx.font = last ? `400 50px ${SLAB}` : `700 46px ${SERIF}`;
        ctx.fillText(value, x + w / 2, top + height / 2 + 3, w - 16);
      });
    }

    function board(ctx, move, p, hideKing) {
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        ctx.fillStyle = (r + c) % 2 ? theme.dark : theme.light;
        ctx.fillRect(BOARD.left + c * S, BOARD.top + r * S, S + 0.5, S + 0.5);
      }
      const marks = p > 0 ? [move.from, move.to] : [];
      ctx.fillStyle = move === key && p >= 1 ? kind.color : theme.accent;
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

    function draw(ctx, t) {
      ctx.fillStyle = theme.top; ctx.fillRect(0, 0, WIDTH, HEIGHT);

      const since = t - sceneAt;
      ctx.save();
      if (scene && scene.shake) {
        const q = (since - scene.shake.at) / 0.42;
        if (q > 0 && q < 1) ctx.translate(Math.sin(q * 28) * scene.shake.px * 2.2 * (1 - q), Math.cos(q * 23) * scene.shake.px * (1 - q));
      }
      sheet(ctx, t);
      if (t < thinkAt) {
        const i = Math.max(0, Math.min(lead.length - 1, Math.floor((t - INTRO) / STEP)));
        if (lead.length) board(ctx, lead[i], clamp((t - INTRO - i * STEP) / GLIDE));
        else board(ctx, key, 0);
      } else if (t < moveAt && lead.length) board(ctx, lead[lead.length - 1], 1);
      else board(ctx, key, clamp((t - moveAt) / GLIDE), scene && scene.finisher && since >= 0);
      // The checkmate banner stays until the clip ends.
      if (scene && since >= 0) scene.draw(ctx, scene.finisher ? Math.min(since, scene.ms / 1000 - 0.36) : since);
      ctx.restore();

      if (t < landAt) {
        text(ctx, clip.hook || kind.hook, 300, 80, theme.text);
        if (t >= thinkAt) text(ctx, key.white ? 'White to move' : 'Black to move', 448, 46, theme.accent, SERIF);
      } else if (kind.label) {
        const pop = 1 + 0.35 * Math.exp(-(t - landAt) * 9);
        text(ctx, kind.label, 350, 112 * pop, kind.color, SLAB, true);
      } else text(ctx, key.san, 350, 130, theme.accent);
      ctx.globalAlpha = 0.7;
      text(ctx, 'Made with Chess Review Sounds', 1640, 36, theme.text, SERIF);
      ctx.globalAlpha = 1;
    }

    return { duration, cues, draw, still: thinkAt + 0.1 };
  }

  return { WIDTH, HEIGHT, TYPES, replay, create };
});
