// Checkmate finishers: short cartoon scenes in which the mated king leaves the board.
// Each scene draws one frame from the elapsed time `t` (seconds) and the stage:
//   u square size, x/y centre of the king, dir (+1: attacker stands left of the king), king (image or null)
// The king is hit at HIT seconds; the finisher sounds are timed to that moment.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChessSoundsFinishers = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const HIT = 0.7;
  const LENGTH = 2.8;
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const span = (t, a, b) => clamp((t - a) / (b - a));
  const easeOut = (p) => 1 - (1 - p) ** 3;
  const easeIn = (p) => p * p * p;

  // Draws the king centred on (0,0); `part` limits it to its left (-1) or right (+1) half.
  function king(ctx, s, part = 0) {
    const h = s.u / 2;
    ctx.save();
    if (part) { ctx.beginPath(); ctx.rect(part < 0 ? -h : 0, -h, h, s.u); ctx.clip(); }
    ctx.shadowColor = '#fff'; ctx.shadowBlur = s.u * 0.14; // keeps a black king readable in the dark
    if (s.king) ctx.drawImage(s.king, -h, -h, s.u, s.u);
    else {
      ctx.font = `${s.u * 0.9}px serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = s.white ? '#fff' : '#222'; ctx.fillText('\u265A', 0, 0);
    }
    ctx.restore();
  }

  function shape(ctx, color, draw, outline) {
    ctx.beginPath(); draw(); ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    if (outline) { ctx.strokeStyle = '#15161a'; ctx.lineWidth = outline; ctx.lineJoin = 'round'; ctx.stroke(); }
  }

  // Fixed pseudo-random fan of particles, so a frame depends on `t` only.
  function burst(ctx, x, y, age, count, speed, size, colors, gravity = 0) {
    if (age <= 0 || age >= 1) return;
    for (let i = 0; i < count; i++) {
      const a = i * 2.399963;
      const v = speed * (0.35 + ((i * 0.7548) % 1) * 0.65);
      const r = v * (1 - Math.exp(-3 * age)) / 3 * 2.2;
      const w = size * (0.5 + ((i * 0.37) % 1)) * (1 - age);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(x + Math.cos(a) * r - w / 2, y + Math.sin(a) * r + gravity * age * age - w / 2, w, w);
    }
  }

  // Revolver pointing right, muzzle at (0,0).
  function revolver(ctx, u) {
    const line = u * 0.035;
    shape(ctx, '#7a4a2b', () => { ctx.moveTo(-u * 1.12, u * 0.02); ctx.lineTo(-u * 0.86, u * 0.1); ctx.lineTo(-u * 1.02, u * 0.62); ctx.quadraticCurveTo(-u * 1.2, u * 0.72, -u * 1.36, u * 0.58); }, line);
    ctx.beginPath(); ctx.arc(-u * 0.78, u * 0.2, u * 0.13, 0, Math.PI * 2); ctx.strokeStyle = '#15161a'; ctx.lineWidth = u * 0.05; ctx.stroke();
    shape(ctx, '#5b626e', () => { ctx.moveTo(-u * 1.12, -u * 0.12); ctx.lineTo(-u * 1.3, -u * 0.27); ctx.lineTo(-u * 1.2, -u * 0.31); ctx.lineTo(-u * 1.0, -u * 0.14); }, line);
    shape(ctx, '#8d96a5', () => ctx.rect(-u * 1.14, -u * 0.13, u * 0.5, u * 0.25), line);
    shape(ctx, '#a9b2c1', () => ctx.rect(-u * 0.66, -u * 0.1, u * 0.66, u * 0.14), line);
    shape(ctx, '#5b626e', () => ctx.rect(-u * 0.1, -u * 0.17, u * 0.06, u * 0.07), line);
    shape(ctx, '#6d7583', () => ctx.rect(-u * 0.94, -u * 0.17, u * 0.29, u * 0.33), line);
    ctx.fillStyle = '#454b55';
    ctx.fillRect(-u * 0.91, -u * 0.07, u * 0.23, u * 0.035);
    ctx.fillRect(-u * 0.91, u * 0.04, u * 0.23, u * 0.035);
  }

  const SCENES = {
    pistol(ctx, s, t) {
      const { u, x, y, dir } = s;
      const fall = span(t, HIT, HIT + 0.55);
      const tip = fall < 0.7 ? easeIn(fall / 0.7) : 1 - 0.12 * Math.sin(((fall - 0.7) / 0.3) * Math.PI);
      ctx.save(); // tips over around the edge of its base, away from the gun
      ctx.translate(x + dir * u * (0.28 + 0.25 * easeOut(span(t, HIT, HIT + 0.3))), y + u * 0.42);
      ctx.rotate(dir * tip * Math.PI / 2);
      ctx.translate(-dir * u * 0.28, -u * 0.42);
      king(ctx, s);
      ctx.restore();

      const kick = t > HIT ? Math.exp(-(t - HIT) * 9) : 0;
      const enter = easeOut(span(t, 0, 0.35));
      const leave = easeIn(span(t, 1.7, 2.2));
      const aim = Math.sin(t * 22) * 0.03 * (1 - span(t, 0.3, 0.6));
      const gx = x - dir * u * (1.15 + (1 - enter) * 4 + leave * 5 + kick * 0.35);
      ctx.save();
      ctx.translate(gx, y - u * 0.05 - kick * u * 0.12);
      ctx.scale(dir, 1);
      ctx.rotate(aim - kick * 0.55);
      revolver(ctx, u);
      const flash = span(t, HIT, HIT + 0.13);
      if (flash > 0 && flash < 1) {
        shape(ctx, '#ffd75e', () => { for (let i = 0; i < 14; i++) { const r = u * (i % 2 ? 0.18 : 0.52) * (1 - flash * 0.5); ctx.lineTo(u * 0.22 + Math.cos(i * Math.PI / 7) * r, Math.sin(i * Math.PI / 7) * r); } });
        shape(ctx, '#ffffff', () => ctx.arc(u * 0.16, 0, u * 0.15, 0, Math.PI * 2));
      }
      ctx.restore();
      const smoke = span(t, HIT + 0.1, HIT + 1);
      if (smoke > 0 && smoke < 1) {
        ctx.save();
        ctx.fillStyle = '#d9dde4';
        for (let i = 0; i < 4; i++) {
          ctx.globalAlpha *= 0.75 * (1 - smoke * 0.5);
          ctx.beginPath(); ctx.arc(gx + Math.sin(smoke * 5 + i) * u * 0.08, y - u * (0.25 + smoke * (0.5 + i * 0.22)), u * (0.07 + smoke * 0.1), 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
      }
      burst(ctx, x, y, span(t, HIT, HIT + 0.6), 16, u * 2.4, u * 0.13, ['#ffd75e', '#ffffff', '#ff9b3d'], u * 0.8);
    },

    laser(ctx, s, t) {
      const { u, x, y, dir } = s;
      const enter = easeOut(span(t, 0, 0.4));
      const leave = easeIn(span(t, 1.5, 2.1));
      const above = y - s.top > u * 2.6; // the ship attacks from below when the king is near the top edge
      const v = above ? -1 : 1;
      const sx = x - dir * u * ((1 - enter) * 5 - leave * 6);
      const sy = y + v * u * (2 + 0.08 * Math.sin(t * 14));
      if (t < HIT) { ctx.save(); ctx.translate(x + Math.sin(t * 60) * u * 0.03 * span(t, 0.3, HIT), y); king(ctx, s); ctx.restore(); }
      const beam = span(t, HIT - 0.12, HIT + 0.3);
      if (beam > 0 && beam < 1) {
        const w = u * 0.34 * (1 - beam);
        ctx.fillStyle = '#5dffb0'; ctx.fillRect(x - w, Math.min(sy, y), w * 2, Math.abs(sy - y));
        ctx.fillStyle = '#ffffff'; ctx.fillRect(x - w * 0.4, Math.min(sy, y), w * 0.8, Math.abs(sy - y));
      }
      burst(ctx, x, y, span(t, HIT, HIT + 0.9), 60, u * 3.2, u * 0.2, s.white ? ['#ffffff', '#d8d4cb', '#5dffb0'] : ['#3a3a3a', '#6b6b6b', '#5dffb0'], u * 1.6);
      const art = ['....#....', '...###...', '..#####..', '.#o#o#o#.', '#########', '#.#...#.#'];
      const px = u * 0.13;
      art.forEach((row, r) => [...row].forEach((c, i) => {
        if (c === '.') return;
        ctx.fillStyle = c === 'o' ? '#ffd75e' : r < 3 ? '#8ff0dc' : '#7a66f4';
        ctx.fillRect(sx + (i - 4.5) * px, sy + (above ? r - 5 : 5 - r - 1) * px, px + 0.6, px + 0.6);
      }));
    },

    axe(ctx, s, t) {
      const { u, x, y, dir } = s;
      const split = easeOut(span(t, HIT, HIT + 0.5));
      const drop = easeIn(span(t, HIT + 0.1, HIT + 0.7));
      for (const part of [-1, 1]) {
        ctx.save();
        ctx.translate(x + part * u * 0.34 * split, y + drop * u * 0.14);
        ctx.rotate(part * 0.75 * (0.35 * split + 0.65 * drop));
        king(ctx, s, part);
        ctx.restore();
      }
      const swing = easeIn(span(t, 0.3, HIT));
      const leave = span(t, 1.5, 1.9);
      ctx.save();
      ctx.globalAlpha *= easeOut(span(t, 0, 0.2)) * (1 - leave);
      ctx.translate(x - dir * u * 1.75, y + u * 0.35);
      ctx.scale(dir, 1);
      ctx.rotate(-1.9 + swing * 1.9 - 0.25 * Math.sin(span(t, 0.1, 0.3) * Math.PI));
      const line = u * 0.035;
      shape(ctx, '#8a5a33', () => ctx.rect(-u * 0.3, -u * 0.06, u * 2.25, u * 0.12), line);
      shape(ctx, '#c3cad6', () => { ctx.moveTo(u * 1.55, -u * 0.1); ctx.quadraticCurveTo(u * 1.5, u * 0.3, u * 1.25, u * 0.5); ctx.quadraticCurveTo(u * 1.72, u * 0.68, u * 2.2, u * 0.5); ctx.quadraticCurveTo(u * 1.95, u * 0.3, u * 1.9, -u * 0.1); }, line);
      shape(ctx, '#ffffff', () => { ctx.moveTo(u * 1.25, u * 0.5); ctx.quadraticCurveTo(u * 1.72, u * 0.68, u * 2.2, u * 0.5); ctx.quadraticCurveTo(u * 1.72, u * 0.58, u * 1.25, u * 0.5); });
      ctx.restore();
      burst(ctx, x, y + u * 0.2, span(t, HIT, HIT + 0.6), 18, u * 2.2, u * 0.12, ['#ffd75e', '#c9a06a', '#ffffff'], u);
    },

    void(ctx, s, t) {
      const { u, x, y } = s;
      const cy = y + u * 0.38;
      const open = easeOut(span(t, 0, 0.45)) * (1 - easeIn(span(t, 1.8, 2.2)));
      if (open > 0) {
        ctx.save();
        ctx.translate(x, cy); ctx.scale(1, 0.42);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, u * 1.05 * open + 1);
        g.addColorStop(0, '#000'); g.addColorStop(0.72, '#0b0212'); g.addColorStop(0.86, '#7a1fd1'); g.addColorStop(1, 'rgba(122,31,209,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, u * 1.05 * open + 1, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
      const sink = easeIn(span(t, HIT, HIT + 0.85));
      if (sink < 1) {
        ctx.save(); // everything below the rim of the pit is hidden
        ctx.beginPath(); ctx.rect(x - u * 2, y - u * 3, u * 4, u * 3.42); ctx.clip();
        ctx.translate(x + Math.sin(t * 45) * u * 0.04 * span(t, 0.3, HIT), y + sink * u * 1.15);
        ctx.rotate(Math.sin(t * 9) * 0.22 * sink);
        king(ctx, s);
        ctx.restore();
      }
      const reach = easeOut(span(t, 0.25, HIT)) * (1 - easeIn(span(t, HIT + 0.15, HIT + 0.85)));
      if (reach > 0) {
        ctx.strokeStyle = '#1a0726'; ctx.lineCap = 'round';
        for (const [side, lean] of [[-1, 0.62], [-1, 0.3], [1, 0.62], [1, 0.3]]) {
          const bx = x + side * u * lean, tx = x + side * u * 0.14, ty = cy - u * (lean > 0.5 ? 0.42 : 0.72) * reach;
          ctx.lineWidth = u * 0.12;
          ctx.beginPath(); ctx.moveTo(bx, cy); ctx.quadraticCurveTo(bx + side * u * 0.3, cy - u * 0.6 * reach, tx, ty); ctx.stroke();
          ctx.lineWidth = u * 0.045;
          for (const f of [-0.12, 0, 0.12]) { ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx - side * u * 0.17, ty + f * u); ctx.stroke(); }
        }
      }
    },
  };

  // One frame: the scene plus the closing banner.
  function draw(id, ctx, s, t) {
    ctx.save();
    ctx.globalAlpha = 1 - span(t, LENGTH - 0.35, LENGTH);
    // Lights down on every square but the king's, so the scene stands out from the other pieces.
    ctx.fillStyle = `rgba(8, 9, 12, ${0.62 * span(t, 0, 0.3)})`;
    ctx.beginPath();
    ctx.rect(s.left, s.top, s.width, s.width);
    ctx.rect(s.x - s.u / 2, s.y - s.u / 2, s.u, s.u);
    ctx.fill('evenodd');
    SCENES[id](ctx, s, t);
    const p = span(t, HIT + 0.35, HIT + 0.55);
    if (p > 0) {
      const size = s.width * 0.115 * (1.6 - 0.6 * easeOut(p));
      ctx.globalAlpha *= p;
      ctx.font = `400 ${size}px 'CRS Slab', system-ui, sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
      const by = s.y - s.top > s.width / 2 ? s.top + s.width * 0.27 : s.top + s.width * 0.73;
      ctx.lineWidth = size * 0.2; ctx.strokeStyle = '#15161a'; ctx.strokeText('CHECKMATE', s.left + s.width / 2, by);
      ctx.fillStyle = '#ffd75e'; ctx.fillText('CHECKMATE', s.left + s.width / 2, by);
    }
    ctx.restore();
  }

  return { HIT, LENGTH, ids: Object.keys(SCENES), draw };
});
