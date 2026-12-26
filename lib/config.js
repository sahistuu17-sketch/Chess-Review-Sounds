// Shared by the popup, the content script and the tests: move types, how settings are stored,
// and which sound a move type ends up with. Pure functions only.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ChessSoundsConfig = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const TYPES = {
    brilliant: { label: 'Brilliant', color: '#26c2a3' },
    great: { label: 'Great', color: '#749bbf' },
    tricky: { label: 'Tricky', color: '#7a66f4' },
    best: { label: 'Best', color: '#81b64c' },
    excellent: { label: 'Excellent', color: '#81b64c' },
    good: { label: 'Good', color: '#95b776' },
    book: { label: 'Book', color: '#d5a47d' },
    inaccuracy: { label: 'Inaccuracy', color: '#f7c631' },
    mistake: { label: 'Mistake', color: '#ffa459' },
    miss: { label: 'Miss', color: '#ff7769' },
    blunder: { label: 'Blunder', color: '#fa412d' },
    checkmate: { label: 'Checkmate', color: '#b8a6ff' },
    draw: { label: 'Draw', color: '#9aa5b1' },
    gameover: { label: 'Resign, time', color: '#7b8694' },
    check: { label: 'Check', color: '#fa412d' },
    capture: { label: 'Capture', color: '#ffa459' },
    castle: { label: 'Castling', color: '#749bbf' },
    promote: { label: 'Promotion', color: '#ffd75e' },
  };
  // Board colours of each pack, for the popup and the clips.
  const THEMES = {
    classic: { top: '#26302b', light: '#eeeed2', dark: '#6f9152', text: '#ffffff', accent: '#ffd75e' },
    arcade: { top: '#1b1145', light: '#b9b4ff', dark: '#5a45c9', text: '#ffffff', accent: '#5dffb0' },
    medieval: { top: '#4a2f1b', light: '#f0dcb4', dark: '#a8713f', text: '#fff3d8', accent: '#ffc95c' },
    horror: { top: '#2a0a12', light: '#a9a3ad', dark: '#4b3a4f', text: '#f3e9f0', accent: '#ff4d4d' },
    orchestra: { top: '#4a0f1c', light: '#f3e3cf', dark: '#9c3a45', text: '#fff6ea', accent: '#e9bf62' },
    life: { top: '#123a4a', light: '#f1ead6', dark: '#3f8aa3', text: '#ffffff', accent: '#ffb347' },
  };
  const DEFAULTS = { enabled: true, volume: 0.8, maxSeconds: 4, debug: false, effects: true, pack: 'classic', opponentPack: '', finisher: 'auto', clips: true, plain: true, notes: true };
  // Donation page (Ko-fi). While this is empty the popup shows no support button.
  const SUPPORT_URL = '';
  const REVIEW_URL = 'https://chromewebstore.google.com/detail/chess-review-sounds/pkiahmdfdmiijlkejoceeajbgmmoagbe/reviews';
  const NEW_SINCE_06 = ['tricky', 'check', 'capture', 'castle', 'promote'];
  const KEYS = ['schema', 'settings', 'sounds', 'names', 'trims', 'picks'];

  // Stored state:
  //   sounds/names  the user's own files per type (data URL and file name)
  //   picks         per type: a built-in file, or 'off'. Missing means "use the pack's sound".
  //   trims         per type: { start, length } in seconds
  // Up to 0.6 built-in sounds were copied into `sounds` as "Built-in: <label>" and an empty
  // slot was silent. Schema 2 turns those into picks, so nobody's setup changes on update.
  function load(raw, index) {
    const state = {
      settings: { ...DEFAULTS, ...(raw.settings || {}) },
      sounds: { ...(raw.sounds || {}) },
      names: { ...(raw.names || {}) },
      trims: { ...(raw.trims || {}) },
      picks: { ...(raw.picks || {}) },
    };
    if (!index.packs.some((p) => p.id === state.settings.pack)) state.settings.pack = DEFAULTS.pack;
    if (!index.packs.some((p) => p.id === state.settings.opponentPack)) state.settings.opponentPack = '';
    if (raw.schema !== 2 && Object.keys(state.sounds).length) {
      const classic = index.packs.find((p) => p.id === 'classic').sounds;
      for (const type of Object.keys(TYPES)) {
        if (!state.sounds[type]) {
          if (!NEW_SINCE_06.includes(type)) state.picks[type] = 'off';
          continue;
        }
        const name = state.names[type] || '';
        const match = name.startsWith('Built-in: ') && classic[type].find((s) => 'Built-in: ' + s.label === name);
        if (match) {
          if (match !== classic[type][0]) state.picks[type] = match.file;
          delete state.sounds[type];
          delete state.names[type];
        }
      }
    }
    return state;
  }

  function builtins(index, type) {
    return index.packs.flatMap((p) => (p.sounds[type] || []).map((s) => ({ ...s, pack: p.id, packName: p.name })));
  }

  // What plays for a type: { data, label }, { file, label } or null when it is silent.
  // The opponent's moves can use another pack; own files and per-move choices apply to both sides.
  function resolve(state, index, type, opponent = false) {
    if (state.sounds[type]) return { data: state.sounds[type], label: state.names[type] || 'My sound' };
    const pick = state.picks[type];
    if (pick === 'off') return null;
    const all = builtins(index, type);
    const pack = (opponent && state.settings.opponentPack) || state.settings.pack;
    return all.find((s) => s.file === pick) || all.find((s) => s.pack === pack) || all[0] || null;
  }

  // A new pack replaces built-in choices. The user's own files and muted slots stay.
  function usePack(state, id) {
    state.settings.pack = id;
    for (const type of Object.keys(TYPES)) {
      if (state.sounds[type]) continue;
      if (state.picks[type] !== 'off') delete state.picks[type];
      delete state.trims[type];
    }
  }

  // The checkmate scene: { id, name, file } or null when it is off. 'auto' follows the pack.
  function finisher(state, index) {
    const { finisher: id, pack } = state.settings;
    if (id === 'off') return null;
    return index.finishers.find((f) => f.id === id) || packFinisher(index, pack);
  }
  // The scene that comes with a pack: its own, or the one it names.
  function packFinisher(index, id) {
    const pack = index.packs.find((p) => p.id === id);
    return index.finishers.find((f) => f.pack === id || (pack && f.id === pack.finisher)) || index.finishers[0];
  }

  // Counts good moves in a row by the same player, up to and including this one.
  // `seen` maps "line-ply" keys of the moves visited so far to their type.
  const STRONG = ['brilliant', 'great', 'tricky', 'best', 'excellent'];
  function combo(seen, key) {
    const m = /^(.*-)(\d+)$/.exec(key);
    if (!m) return 0;
    let n = 0;
    for (let ply = Number(m[2]); STRONG.includes(seen.get(m[1] + ply)); ply -= 2) n++;
    return n;
  }

  return { STRONG, THEMES, SUPPORT_URL, REVIEW_URL, finisher, packFinisher, combo, TYPES, DEFAULTS, KEYS, load, builtins, resolve, usePack };
});
