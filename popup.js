const { TYPES, THEMES, DEFAULTS, KEYS, load, builtins, resolve, usePack, SUPPORT_URL, REVIEW_URL } = ChessSoundsConfig;
const MAX_FILE = 3 * 1024 * 1024;
const $ = (id) => document.getElementById(id);

// Every square shows its sign the way the effects draw it on the board: coloured, with a white edge.
const sign = (text) => `<text class="mark" x="48" y="39">${text}</text>`;
const shape = (d) => `<path class="shape" transform="translate(48 26)" d="${d}"/>`;
const SIGNS = {
  brilliant: sign('!!'), great: sign('!'), tricky: sign('!?'), inaccuracy: sign('?!'), mistake: sign('?'), blunder: sign('??'),
  check: sign('+'), capture: sign('\u00d7'), castle: sign('0-0'), promote: sign('=Q'), checkmate: sign('#'), draw: sign('\u00bd'),
  best: shape('M0-15 4.4-5 15-4 7 3 9.5 14 0 8-9.5 14-7 3-15-4-4.4-5Z'),
  excellent: shape('M-20 1-16-4-9 3 2-12 7-8-8 11ZM1 7 5 3 7 5 18-10 23-6 8 12Z'),
  good: shape('M-14 1-9-5-3 1 9-13 15-8-2 12Z'),
  book: shape('M-17-11Q-7-14 0-8 7-14 17-11V10Q7 7 0 12-7 7-17 10ZM-1-5V8H1V-5Z'),
  miss: shape('M-13-9-9-13 0-4 9-13 13-9 4 0 13 9 9 13 0 4-9 13-13 9-4 0Z'),
  gameover: shape('M-12-14H12L6-6 12 2H-7V15H-12Z'),
};
const TOGGLES = {
  effects: { label: 'Effects', art: shape('M0-15 3-6 11-11 7-3 16 0 7 3 11 11 3 6 0 15-3 6-11 11-7 3-16 0-7-3-11-11-3-6Z') },
  clips: { label: 'Clips', art: shape('M-16-11H7V-3L17-9V9L7 3V11H-16Z') },
};
const svg = (inner) => `<svg viewBox="0 0 96 50" aria-hidden="true">${inner}</svg>`;

let index;          // built-in packs from sounds/index.json
let state;          // see lib/config.js
let selected = 'brilliant'; // the move on the scoresheet
let current = null;

const say = (t) => { $('msg').textContent = t; };

async function save() {
  try {
    await chrome.storage.local.set({ schema: 2, ...state });
  } catch (e) {
    say('Could not save: ' + e.message);
  }
}

async function preview(type) {
  if (current) current.pause();
  const sound = resolve(state, index, type);
  if (!sound) { say(TYPES[type].label + ' is silent. Pick a sound below the board.'); return; }
  say('');
  const trim = state.trims[type] || {};
  const length = Number(trim.length) || Number(state.settings.maxSeconds) || 0;
  const audio = new Audio(sound.data || 'sounds/' + sound.file);
  current = audio;
  audio.volume = state.settings.volume;
  audio.currentTime = Number(trim.start) || 0;
  try {
    await audio.play();
    if (length > 0) setTimeout(() => audio.pause(), length * 1000);
  } catch (e) {
    if (audio === current) say('This file cannot be played. Try an MP3 or WAV.');
  }
}

function square(position, art, name, color) {
  const b = document.createElement('button');
  b.className = 'square' + ((position + Math.floor(position / 4)) % 2 ? ' dark' : '');
  b.style.setProperty('--c', color);
  b.innerHTML = svg(art); // constants from this file only
  const text = document.createElement('b');
  text.textContent = name;
  b.append(text);
  return b;
}

function renderBoard() {
  const types = Object.keys(TYPES);
  const squares = types.map((type, i) => {
    const sound = resolve(state, index, type);
    const b = square(i, SIGNS[type], TYPES[type].label, TYPES[type].color);
    b.classList.toggle('off', !sound);
    b.dataset.type = type;
    b.title = sound ? sound.label : 'Silent';
    b.setAttribute('aria-pressed', String(type === selected));
    b.onclick = () => {
      selected = type;
      for (const other of $('board').querySelectorAll('[data-type]')) other.setAttribute('aria-pressed', String(other === b));
      renderSheet();
      b.classList.remove('hit');
      void b.offsetWidth; // restart the animation
      b.classList.add('hit');
      preview(type);
    };
    return b;
  });
  Object.entries(TOGGLES).forEach(([key, toggle], i) => {
    const on = state.settings[key];
    const b = square(types.length + i, toggle.art, `${toggle.label} ${on ? 'on' : 'off'}`, '#1c211d');
    b.classList.toggle('off', !on);
    b.dataset.toggle = key;
    b.setAttribute('role', 'switch');
    b.setAttribute('aria-checked', String(on));
    b.onclick = async () => {
      state.settings[key] = !on;
      await save();
      renderBoard();
      $('board').querySelector(`[data-toggle=${key}]`).focus();
    };
    squares.push(b);
  });
  $('board').replaceChildren(...squares);
}

function renderPacks() {
  const theme = THEMES[state.settings.pack];
  const colors = { frame: theme.top, light: theme.light, dark: theme.dark, accent: theme.accent };
  for (const [name, value] of Object.entries(colors)) document.documentElement.style.setProperty('--' + name, value);
  $('packs').replaceChildren(...index.packs.map((pack) => {
    const b = document.createElement('button');
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(pack.id === state.settings.pack));
    b.dataset.pack = pack.id;
    b.textContent = pack.name;
    b.onclick = async () => {
      usePack(state, pack.id);
      await save();
      render();
      $('packs').querySelector('[aria-checked=true]').focus();
      preview(selected);
    };
    return b;
  }));
}

function renderSheet() {
  const type = selected;
  $('moveName').textContent = TYPES[type].label;
  const select = $('sound');
  select.replaceChildren();
  if (state.sounds[type]) select.append(new Option(state.names[type] || 'My file', 'custom'));
  const own = builtins(index, type).find((s) => s.pack === state.settings.pack);
  select.append(new Option(own.label + ' (from the pack)', ''), new Option('Silent', 'off'));
  for (const pack of index.packs) {
    const group = document.createElement('optgroup');
    group.label = pack.name;
    group.append(...builtins(index, type).filter((s) => s.pack === pack.id).map((s) => new Option(s.label, s.file)));
    select.append(group);
  }
  select.value = state.sounds[type] ? 'custom' : state.picks[type] || '';
  $('finisherRow').hidden = type !== 'checkmate';
  const auto = index.finishers.find((f) => f.pack === state.settings.pack);
  $('finisher').replaceChildren(new Option(auto.name + ' (from the pack)', 'auto'), ...index.finishers.map((f) => new Option(f.name, f.id)), new Option('Only confetti', 'off'));
  $('finisher').value = state.settings.finisher;
  const trim = state.trims[type] || {};
  $('start').value = trim.start || '';
  $('length').value = trim.length || '';
}

function render() {
  const s = state.settings;
  $('enabled').checked = s.enabled;
  $('volume').value = s.volume;
  $('maxSeconds').value = s.maxSeconds;
  $('debug').checked = s.debug;
  $('plain').checked = s.plain;
  $('notes').checked = s.notes;
  $('opponentPack').replaceChildren(new Option('Same pack', ''), ...index.packs.map((p) => new Option(p.name, p.id)));
  $('opponentPack').value = s.opponentPack;
  renderPacks();
  renderBoard();
  renderSheet();
}

function setting(id, key, read, event = 'change') {
  $(id).addEventListener(event, () => { state.settings[key] = read($(id)); save(); });
}
setting('enabled', 'enabled', (el) => el.checked);
setting('opponentPack', 'opponentPack', (el) => el.value);
setting('finisher', 'finisher', (el) => el.value);
setting('plain', 'plain', (el) => el.checked);
setting('notes', 'notes', (el) => el.checked);
setting('debug', 'debug', (el) => el.checked);
setting('volume', 'volume', (el) => Number(el.value), 'input');
setting('maxSeconds', 'maxSeconds', (el) => Math.max(0, Number(el.value) || 0));

// ---- Scoresheet: the sound of the selected move ----
$('upload').onclick = () => $('file').click();
$('sound').onchange = async () => {
  const value = $('sound').value;
  if (value === 'custom') return;
  delete state.sounds[selected];
  delete state.names[selected];
  delete state.trims[selected];
  if (value) state.picks[selected] = value; else delete state.picks[selected];
  await save();
  renderBoard();
  renderSheet();
  say('');
  if (value !== 'off') preview(selected);
};
$('file').onchange = () => {
  const file = $('file').files[0];
  const type = selected;
  $('file').value = '';
  if (!file) return;
  if (file.size > MAX_FILE) { say('That file is over 3 MB. Use a shorter clip.'); return; }
  const reader = new FileReader();
  reader.onload = async () => {
    state.sounds[type] = reader.result;
    state.names[type] = file.name;
    delete state.picks[type];
    delete state.trims[type];
    await save();
    renderBoard();
    renderSheet();
    preview(type);
  };
  reader.readAsDataURL(file);
};
for (const id of ['start', 'length']) {
  $(id).onchange = () => {
    state.trims[selected] = { ...(state.trims[selected] || {}), [id]: Math.max(0, Number($(id).value) || 0) };
    save();
  };
}

// ---- Export / import (version 1 files, from 0.6 and older, hold only sounds) ----
$('export').onclick = () => {
  const pack = {
    format: 'chess-review-sounds-pack', version: 2, pack: state.settings.pack, picks: state.picks, trims: state.trims,
    sounds: Object.fromEntries(Object.entries(state.sounds).map(([k, data]) => [k, { name: state.names[k], data }])),
  };
  const url = URL.createObjectURL(new Blob([JSON.stringify(pack)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url; a.download = 'chess-sounds-pack.json'; a.click();
  URL.revokeObjectURL(url);
  say('Setup exported.');
};
$('import').onclick = () => $('importFile').click();
$('importFile').onchange = async () => {
  const file = $('importFile').files[0];
  $('importFile').value = '';
  if (!file) return;
  try {
    const pack = JSON.parse(await file.text());
    if (pack.format !== 'chess-review-sounds-pack' || !pack.sounds || typeof pack.sounds !== 'object') throw new Error('bad format');
    if (index.packs.some((p) => p.id === pack.pack)) usePack(state, pack.pack);
    for (const type of Object.keys(TYPES)) {
      const own = pack.sounds[type];
      const pick = (pack.picks || {})[type];
      const trim = (pack.trims || {})[type] || own;
      if (own && typeof own.data === 'string' && own.data.startsWith('data:audio/')) {
        state.sounds[type] = own.data;
        state.names[type] = String(own.name || 'imported').slice(0, 60);
        delete state.picks[type];
      } else if (pick === 'off' || builtins(index, type).some((s) => s.file === pick)) {
        delete state.sounds[type];
        delete state.names[type];
        state.picks[type] = pick;
      } else continue;
      state.trims[type] = { start: Number(trim && trim.start) || 0, length: Number(trim && trim.length) || 0 };
    }
    await save();
    render();
    say('Setup imported.');
  } catch (e) {
    say('That file is not a valid sound pack.');
  }
};

$('reset').onclick = async () => {
  const b = $('reset');
  if (!b.classList.contains('sure')) {
    b.classList.add('sure');
    b.textContent = 'Click again to reset';
    setTimeout(() => { b.classList.remove('sure'); b.textContent = 'Reset all'; }, 3000);
    return;
  }
  await chrome.storage.local.clear();
  state = load({ schema: 2, settings: { ...DEFAULTS } }, index);
  await save();
  render();
  say('Everything was reset.');
};

(async () => {
  index = await (await fetch('sounds/index.json')).json();
  state = load(await chrome.storage.local.get(KEYS), index);
  $('review').href = REVIEW_URL;
  $('support').hidden = !SUPPORT_URL;
  if (SUPPORT_URL) $('support').href = SUPPORT_URL;
  render();
})();
