// The looks of a video: board, pieces, background, checkmate scene (its sounds are in make.py).
self.ReelThemes = (function () {
  // Small repeatable random numbers, so a texture is the same in every frame and every run.
  const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const wood = (ctx, x, y, s, r) => { ctx.strokeStyle = 'rgba(60,25,5,.13)'; ctx.lineWidth = 2; for (let i = 0; i < 7; i++) { const q = y + r() * s; ctx.beginPath(); ctx.moveTo(x, q); ctx.bezierCurveTo(x + s * 0.3, q + r() * 16 - 8, x + s * 0.7, q + r() * 16 - 8, x + s, q); ctx.stroke(); } };
  const stone = (ctx, x, y, s, r) => {
    for (let i = 0; i < 26; i++) { ctx.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.12)'; ctx.fillRect(x + r() * (s - 8), y + r() * (s - 8), 3 + r() * 6, 3 + r() * 5); }
    ctx.strokeStyle = 'rgba(0,0,0,.22)'; ctx.lineWidth = 3; ctx.strokeRect(x + 1.5, y + 1.5, s - 3, s - 3);
  };
  const leaves = (ctx, x, y, s, r, dark) => { if (!dark) return; ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 3; for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(x, y + s, (s * k) / 4, -Math.PI / 2, 0); ctx.stroke(); ctx.beginPath(); ctx.arc(x + s, y, (s * k) / 4, Math.PI / 2, Math.PI); ctx.stroke(); } };
  const stars = (ctx, x, y, s, r, dark) => { for (let i = 0; i < (dark ? 9 : 4); i++) { ctx.fillStyle = `rgba(255,255,255,${dark ? 0.2 + r() * 0.5 : 0.35})`; const d = 2 + r() * 3; ctx.fillRect(x + r() * (s - 6), y + r() * (s - 6), d, d); } };
  const paper = (ctx, x, y, s, r, dark) => { ctx.fillStyle = 'rgba(0,0,0,.13)'; if (dark) { ctx.fillRect(x, y, s, 7); ctx.fillRect(x, y, 7, s); } ctx.fillStyle = 'rgba(255,255,255,.10)'; for (let i = 0; i < 12; i++) ctx.fillRect(x + r() * (s - 20), y + r() * s, 8 + r() * 12, 1.5); };
  const hatch = (ctx, x, y, s, r, dark) => { // pencil strokes on squared paper
    ctx.strokeStyle = 'rgba(70,120,190,.28)'; ctx.lineWidth = 1.5; for (let k = 0; k <= 4; k++) { ctx.beginPath(); ctx.moveTo(x + (k * s) / 4, y); ctx.lineTo(x + (k * s) / 4, y + s); ctx.moveTo(x, y + (k * s) / 4); ctx.lineTo(x + s, y + (k * s) / 4); ctx.stroke(); }
    if (!dark) return;
    ctx.save(); ctx.beginPath(); ctx.rect(x, y, s, s); ctx.clip(); ctx.strokeStyle = 'rgba(38,64,120,.42)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let k = -s; k < s; k += 14) { ctx.beginPath(); ctx.moveTo(x + k + r() * 6, y + s + r() * 4); ctx.lineTo(x + k + s + r() * 6, y - r() * 4); ctx.stroke(); } ctx.restore();
  };
  const dots = (ctx, x, y, s, r, dark) => { if (!dark) return; ctx.fillStyle = 'rgba(255,255,255,.22)'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(x + ((i + 0.5) * s) / 3, y + ((j + 0.5) * s) / 3, 6, 0, 7); ctx.fill(); } };
  const pixels = (ctx, x, y, s, r, dark) => { const d = s / 16; ctx.fillStyle = dark ? 'rgba(0,0,0,.16)' : 'rgba(255,255,255,.25)'; for (let i = 0; i < 16; i++) for (let j = 0; j < 16; j++) if (i === 0 || j === 15 || r() < 0.05) ctx.fillRect(x + i * d, y + j * d, d + 0.4, d + 0.4); };
  const grid = (ctx, x, y, s) => { ctx.strokeStyle = 'rgba(16,18,31,.8)'; ctx.lineWidth = 2; ctx.strokeRect(x, y, s, s); };
  const blocks = (ctx, x, y, s) => { ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(x, y, s, 7); ctx.fillRect(x, y, 7, s); ctx.fillStyle = 'rgba(0,0,0,.16)'; ctx.fillRect(x, y + s - 7, s, 7); ctx.fillRect(x + s - 7, y, 7, s); };

  // Printed picture: grey made of black dots, as in an old newspaper.
  const halftone = (ctx, x, y, s, r, dark) => { if (!dark) return; ctx.fillStyle = 'rgba(40,36,30,.42)'; const n = 11, d = s / n; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { ctx.beginPath(); ctx.arc(x + (i + 0.5) * d, y + (j + 0.5) * d, d * 0.27, 0, 7); ctx.fill(); } };
  const AXE = { finisher: 'axe' };
  const LASER = { finisher: 'laser' };
  const VOID = { finisher: 'void' };
  const PISTOL = { finisher: 'pistol' };
  const THEMES = {
    medieval: { name: 'Medieval', set: 'chessnut', top: '#4a2f1b', light: '#f0dcb4', dark: '#a8713f', text: '#fff3d8', accent: '#ffc95c', texture: wood, ...AXE },
    castle: { name: 'Castle', set: 'fantasy', top: '#2c3138', light: '#e3e3dc', dark: '#a2a7a9', text: '#f4f1e6', accent: '#f0b63f', texture: stone, ...AXE },
    forest: { name: 'Forest', set: 'celtic', top: '#15301f', light: '#e4e6c3', dark: '#96a660', text: '#f3f6df', accent: '#ffcf4a', texture: leaves, ...AXE },
    space: { name: 'Space', set: 'spatial', top: '#0b1030', light: '#cdd6f7', dark: '#7486d6', text: '#eef2ff', accent: '#7df0d0', texture: stars, back: 'stars', ...LASER },
    toybox: { name: 'Toy box', set: 'rhosgfx', top: '#f2b632', light: '#bfe6e0', dark: '#4aa7a0', text: '#3a1d10', accent: '#d8402c', mark: '#fff27a', shadow: 'rgba(255,255,255,.45)', texture: blocks, ...PISTOL },
    papercut: { name: 'Papercut', set: 'papercut', top: '#233a5e', light: '#f3e3d0', dark: '#e07a5f', text: '#fbeee0', accent: '#f7b267', texture: paper, ...VOID },
    notebook: { name: 'Notebook', set: 'totoy', top: '#f7f3e4', light: '#fdfcf5', dark: '#c4d3ec', text: '#1d2f5e', accent: '#d6322d', mark: '#ffe45c', shadow: 'rgba(0,0,0,.10)', texture: hatch, back: 'squares', ...PISTOL },
    bubblegum: { name: 'Bubblegum', set: 'kiwen-suwi', top: '#7a1f5c', light: '#ffe0ee', dark: '#f27eb2', text: '#fff0f7', accent: '#ffe066', texture: dots, ...VOID },
    arcade: { name: 'Arcade', set: 'pixel', top: '#1b1145', light: '#b9b4ff', dark: '#5a45c9', text: '#ffffff', accent: '#5dffb0', texture: pixels, ...LASER },
    newspaper: { name: 'Newspaper', set: 'chessnut', top: '#ece5d3', light: '#f7f2e4', dark: '#d5cdb9', text: '#211e19', accent: '#b3261e', mark: '#ffd84d', shadow: 'rgba(0,0,0,.10)', texture: halftone, ...PISTOL },
    neon: { name: 'Neon', set: 'neon', top: '#10121f', light: '#77809f', dark: '#4a5272', text: '#ffffff', accent: '#ffe14d', texture: grid, ...VOID },
  };

  // Our own pixel pieces, 16 x 16; '#' body, 'o' shade. The outline is added around them.
  const PIXEL = {
    P: ['......##......', '.....####.....', '.....###o.....', '......##......', '.....####.....', '......##......', '......#o......', '.....###o.....', '....#####o....', '....#####o....'],
    R: ['..##..##..##..', '..##..##..#o..', '..#########o..', '...#######o...', '....#####o....', '....#####o....', '....#####o....', '....#####o....', '...#######o...', '..#########o..', '..#########o..'],
    N: ['.....#..#.....', '....######....', '...###.####...', '..#########o..', '.##########o..', '.###..#####o..', '.....#####oo..', '....#####oo...', '...######o....', '...#######o...', '..#########o..', '..#########o..'],
    B: ['......##......', '......#o......', '.....###o.....', '....##..#o....', '....#..##o....', '....#####o....', '.....###o.....', '....#####o....', '.....###o.....', '....#####o....', '..#########o..', '..#########o..'],
    Q: ['.#....##....#.', '.#...####...#.', '.##..####..##.', '.###.####.##o.', '..#########o..', '..#########o..', '...#######o...', '....#####o....', '...#######o...', '..#########o..', '..#########o..'],
    K: ['......##......', '....######....', '......##......', '..###.##.###..', '.###########o.', '.###########o.', '.###########o.', '..#########o..', '...#######o...', '...#######o...', '..#########o..', '..#########o..'],
  };
  function pixelPiece(id) {
    const c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d');
    const rows = PIXEL[id[1]], top = 15 - rows.length, white = id[0] === 'w', at = [];
    rows.forEach((row, j) => [...row].forEach((v, i) => { if (v !== '.') at.push([i + 1, j + top, v]); }));
    g.fillStyle = white ? '#1a1238' : '#0a0618';
    for (const [x, y] of at) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) g.fillRect(x + dx, y + dy, 1, 1);
    for (const [x, y, v] of at) { g.fillStyle = white ? (v === 'o' ? '#c9b8ff' : '#ffffff') : (v === 'o' ? '#b02a5c' : '#ff5d8f'); g.fillRect(x, y, 1, 1); }
    const big = document.createElement('canvas'); big.width = big.height = 256; const b = big.getContext('2d'); b.imageSmoothingEnabled = false; b.drawImage(c, 0, 0, 256, 256);
    return big;
  }
  // The normal piece, so its shape stays clear, with a coloured light around it.
  function neonPiece(img, white) {
    const c = document.createElement('canvas'); c.width = c.height = 246; const g = c.getContext('2d');
    g.shadowColor = white ? '#4df3ff' : '#ff6fb5'; g.shadowBlur = 14;
    for (let i = 0; i < 3; i++) g.drawImage(img, 10, 10, 226, 226);
    g.shadowBlur = 0; g.drawImage(img, 10, 10, 226, 226);
    return c;
  }
  async function pieces(theme) {
    const ids = [...'KQRBNP'].flatMap((p) => ['w' + p, 'b' + p]);
    if (theme.set === 'pixel') return Object.fromEntries(ids.map((id) => [id, pixelPiece(id)]));
    const svgs = self.ReelSets[theme.set] || self.ChessSoundsPieces;
    return Object.fromEntries(await Promise.all(ids.map(async (id) => {
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgs[id]); await img.decode();
      if (theme.set === 'neon') return [id, neonPiece(img, id[0] === 'w')];
      const c = document.createElement('canvas'); c.width = c.height = 246; c.getContext('2d').drawImage(img, 0, 0, 246, 246);
      return [id, c];
    })));
  }
  // Background and empty board, drawn once per video.
  function backdrop(theme, W, H, B) {
    const c = document.createElement('canvas'); c.width = W; c.height = H; const ctx = c.getContext('2d'), r = rng(77), S = B.width / 8;
    ctx.fillStyle = theme.top; ctx.fillRect(0, 0, W, H);
    if (theme.back === 'stars') for (let i = 0; i < 170; i++) { ctx.fillStyle = `rgba(255,255,255,${0.15 + r() * 0.6})`; const d = 2 + r() * 4; ctx.fillRect(r() * W, r() * H, d, d); }
    if (theme.back === 'squares') { ctx.fillStyle = 'rgba(70,120,190,.22)'; for (let x = 0; x < W; x += 45) ctx.fillRect(x, 0, 2, H); for (let y = 0; y < H; y += 45) ctx.fillRect(0, y, W, 2); }
    for (let i = 0; i < 64; i++) {
      const col = i % 8, row = i >> 3, dark = (col + row) % 2 === 1, x = B.left + col * S, y = B.top + row * S;
      ctx.fillStyle = dark ? theme.dark : theme.light; ctx.fillRect(x, y, S + 0.5, S + 0.5); theme.texture(ctx, x, y, S, r, dark);
    }
    return c;
  }
  return { THEMES, pieces, backdrop };
})();
