// Short visual effects drawn over the review board. The page itself is not changed:
// the drawing happens on a temporary, click-through canvas that removes itself.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./finishers.js'));
  else root.ChessSoundsEffects = factory(root.ChessSoundsFinishers);
})(typeof self !== 'undefined' ? self : this, function (finishers) {
  const EFFECTS = {
    brilliant: { ms: 1500, colors: ['#26c2a3', '#8ff0dc', '#ffffff', '#ffd75e'], confetti: 90, ring: 1, glyph: '!!' },
    great: { ms: 1000, colors: ['#749bbf', '#c4dcf2', '#ffffff'], confetti: 30, ring: 1, glyph: '!' },
    tricky: { ms: 1500, colors: ['#7a66f4', '#a99bff', '#4b3bb8'], smoke: 26, ring: 2, glyph: '!?' },
    sacrifice: { ms: 1300, colors: ['#ffd75e', '#fff3c4', '#d99a1c'], confetti: 60, ring: 2 }, // the clip only
    gain: { ms: 1000, colors: ['#81b64c', '#d5efb8', '#ffffff'], confetti: 30, ring: 1 }, // the clip only
    mistake: { ms: 500, colors: ['#ffa459'], shake: 4 },
    blunder: { ms: 900, colors: ['#fa412d', '#7a1409'], shake: 11, flash: 0.32, glyph: '??' },
    checkmate: { ms: 2200, colors: ['#b8a6ff', '#ffd75e', '#ffffff', '#26c2a3', '#fa412d'], confetti: 170, ring: 3, wide: true },
  };

  // Destination square of a move as { file, rank } (1-8), read from its notation.
  function destination(san, isBlack) {
    const text = String(san || '');
    if (/[O0]-[O0]/.test(text)) return { file: /[O0]-[O0]-[O0]/.test(text) ? 3 : 7, rank: isBlack ? 8 : 1 };
    const all = text.match(/[a-h][1-8]/g);
    if (!all) return null;
    const last = all[all.length - 1];
    return { file: last.charCodeAt(0) - 96, rank: Number(last[1]) };
  }

  // Centre and size of the square on screen, for either board orientation.
  function squareRect(boardRect, square, flipped) {
    const size = boardRect.width / 8;
    const col = flipped ? 8 - square.file : square.file - 1;
    const row = flipped ? square.rank - 1 : 8 - square.rank;
    return { x: boardRect.left + (col + 0.5) * size, y: boardRect.top + (row + 0.5) * size, size };
  }

  let stop = null; // ends the effect that is still running

  function shake(board, px) {
    return board.animate(
      [0, -px, px, -px * 0.7, px * 0.7, -px * 0.4, px * 0.3, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? px / 4 : 0}px)` })),
      { duration: 420, easing: 'ease-out' });
  }

  // The mated king: the middle of its square, its picture and the element itself.
  function findKing(board, white) {
    const el = board.querySelector(white ? '.piece.wk' : '.piece.bk');
    if (!el) return null;
    const box = el.getBoundingClientRect();
    const url = /url\("?(.+?)"?\)/.exec(getComputedStyle(el).backgroundImage);
    let image = null;
    if (url) { image = new Image(); image.src = url[1]; }
    return { el, image, x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  // An effect as something that can be drawn at any time t (seconds) on any canvas: over the page
  // or in a video. geo: { rect: board, at: centre of the move's square, king: null or
  // { x, y, white, image() } }. Returns null when the move has no effect.
  function createScene(type, geo, options = {}) {
    const showCombo = options.combo >= 3 && type !== 'checkmate';
    const fx = EFFECTS[type] || (showCombo ? { ms: 1100, colors: ['#ffd75e'] } : null);
    if (!fx) return null;
    const { rect, at } = geo;
    if (type === 'checkmate' && options.finisher && geo.king) {
      const stage = {
        u: at.size, x: geo.king.x, y: geo.king.y, dir: geo.king.x > rect.left + rect.width / 2 ? 1 : -1,
        white: geo.king.white, left: rect.left, top: rect.top, width: rect.width, king: null,
      };
      return {
        ms: finishers.LENGTH * 1000, finisher: true, shake: { px: 9, at: finishers.HIT },
        draw(ctx, t) { stage.king = geo.king.image(); finishers.draw(options.finisher, ctx, stage, t); },
      };
    }
    const pick = () => fx.colors[Math.floor(Math.random() * fx.colors.length)];
    const u = at.size;
    const confetti = Array.from({ length: fx.confetti || 0 }, () => {
      const a = Math.random() * Math.PI * 2;
      const v = (1.5 + Math.random() * 5) * u * (fx.wide ? 1.5 : 1);
      return { vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2.5 * u, w: u * (0.06 + Math.random() * 0.08), spin: Math.random() * 12 - 6, color: pick() };
    });
    const smoke = Array.from({ length: fx.smoke || 0 }, (_, i) => ({
      a: (i / fx.smoke) * Math.PI * 2, r: u * (0.35 + Math.random() * 0.5), w: u * (0.12 + Math.random() * 0.2), color: pick(),
    }));

    return {
      ms: fx.ms, finisher: false, shake: fx.shake ? { px: fx.shake, at: 0 } : null,
      draw(ctx, t) {
        const p = Math.min(1, (t * 1000) / fx.ms);
        if (p >= 1) return;
        const fade = p < 0.6 ? 1 : (1 - p) / 0.4;
        ctx.save();
        if (fx.flash) {
          ctx.globalAlpha = fx.flash * (1 - p) ** 2;
          ctx.fillStyle = fx.colors[0];
          ctx.fillRect(rect.left, rect.top, rect.width, rect.height);
        }
        for (let i = 0; i < (fx.ring || 0); i++) {
          const q = p * 1.8 - i * 0.22;
          if (q <= 0 || q >= 1) continue;
          ctx.globalAlpha = 1 - q;
          ctx.strokeStyle = fx.colors[i % fx.colors.length];
          ctx.lineWidth = u * 0.09 * (1 - q) + 1;
          ctx.beginPath();
          ctx.arc(at.x, at.y, u * (0.4 + q * (fx.wide ? 4 : 1.3)), 0, Math.PI * 2);
          ctx.stroke();
        }
        for (const s of smoke) {
          const a = s.a + t * 2.6;
          const r = s.r * (1 + p * 0.9);
          ctx.globalAlpha = 0.34 * fade * Math.min(1, p * 6);
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(at.x + Math.cos(a) * r, at.y + Math.sin(a) * r - p * u * 0.35, s.w * (1 + p), 0, Math.PI * 2);
          ctx.fill();
        }
        for (const c of confetti) {
          const drag = (1 - Math.exp(-2.2 * t)) / 2.2;
          ctx.save();
          ctx.globalAlpha = fade;
          ctx.translate(at.x + c.vx * drag, at.y + c.vy * drag + 3.2 * u * t * t);
          ctx.rotate(c.spin * t);
          ctx.fillStyle = c.color;
          ctx.fillRect(-c.w / 2, -c.w, c.w, c.w * 2 * Math.abs(Math.cos(c.spin * t * 1.5)) + 1);
          ctx.restore();
        }
        if (fx.glyph) {
          const pop = p < 0.12 ? p / 0.12 : 1 + 0.18 * Math.exp(-(p - 0.12) * 18);
          ctx.globalAlpha = fade;
          ctx.font = `400 ${u * 0.95 * pop}px 'CRS Slab', system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          const y = Math.max(u * 0.6, at.y - u * (0.85 + p * 0.5));
          ctx.lineWidth = u * 0.2; ctx.strokeStyle = '#1c211d'; ctx.strokeText(fx.glyph, at.x, y + u * 0.03);
          ctx.lineWidth = u * 0.12; ctx.strokeStyle = '#ffffff'; ctx.strokeText(fx.glyph, at.x, y);
          ctx.fillStyle = fx.colors[0]; ctx.fillText(fx.glyph, at.x, y);
        }
        if (showCombo) {
          const size = rect.width * 0.075 * (p < 0.15 ? 1.7 - (p / 0.15) * 0.7 : 1);
          const x = rect.left + rect.width / 2;
          const y = rect.top + rect.height * (at.y < rect.top + rect.height / 2 ? 0.86 : 0.14);
          ctx.globalAlpha = fade * Math.min(1, p * 10);
          ctx.font = `400 ${size}px 'CRS Slab', system-ui, sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.lineWidth = size * 0.22; ctx.strokeStyle = '#15161a'; ctx.strokeText(`COMBO x${options.combo}`, x, y);
          ctx.fillStyle = '#ffd75e'; ctx.fillText(`COMBO x${options.combo}`, x, y);
        }
        ctx.restore();
      },
    };
  }

  // Plays the effect for a move over the page. options.combo: good moves in a row,
  // options.finisher: id of the checkmate scene. Returns 'finisher', 'effect' or null.
  function run(type, sel, options = {}) {
    if (stop) stop();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const board = document.querySelector('wc-chess-board, chess-board');
    if (!board) return null;
    const rect = board.getBoundingClientRect();
    const node = sel && sel.closest('[data-node]');
    const blackMoved = Boolean(node && node.classList.contains('black-move'));
    const square = destination(sel && sel.textContent, blackMoved);
    if (!rect.width || !square) return null;
    const target = type === 'checkmate' && options.finisher ? findKing(board, blackMoved) : null;
    const scene = createScene(type, {
      rect, at: squareRect(rect, square, board.classList.contains('flipped')),
      king: target && { x: target.x, y: target.y, white: blackMoved, image: () => (target.image && target.image.complete && target.image.naturalWidth ? target.image : null) },
    }, options);
    if (!scene) return null;

    const canvas = document.createElement('canvas');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    canvas.dataset.chessSounds = type;
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483000';
    document.documentElement.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpr, dpr);

    let hiding = null;
    let shaking = null;
    let frame = 0;
    const begin = performance.now();
    stop = () => { cancelAnimationFrame(frame); canvas.remove(); if (hiding) hiding.cancel(); if (shaking) shaking.cancel(); stop = null; };
    const draw = (now) => {
      const t = Math.max(0, now - begin) / 1000;
      if (t * 1000 >= scene.ms) { stop(); return; }
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      // A finisher draws its own king. The real one is hidden by an animation that ends by itself.
      if (scene.finisher && !hiding) hiding = target.el.animate([{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }], scene.ms);
      if (scene.shake && !shaking && t >= scene.shake.at) shaking = shake(board, scene.shake.px);
      scene.draw(ctx, t);
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return scene.finisher ? 'finisher' : 'effect';
  }

  return { EFFECTS, destination, squareRect, createScene, run };
});
