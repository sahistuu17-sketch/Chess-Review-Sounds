// The page shown after installing: plays a checkmate with the chosen pack and saves the choice.
const { THEMES, KEYS, load, usePack, finisher, resolve } = ChessSoundsConfig;
const MOVES = ['e4', 'e5', 'Qh5', 'Nc6', 'Bc4', 'Nf6', 'Qxf7#'];
const $ = (id) => document.getElementById(id);
const ctx = $('screen').getContext('2d');
let index;
let state;
let images;
let stop = null;

$('try').href = 'https://www.chess.com/analysis?pgn=' + encodeURIComponent('1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7# 1-0');

const scene = () => finisher(state, index) || index.finishers[0];
const clip = () => ChessSoundsClipVideo.create({ moves: MOVES, type: 'checkmate', pack: state.settings.pack, finisher: scene().id }, images);
// The clip is a tall video; only its board and scoresheet are shown here.
function draw(c, t) {
  ctx.save();
  ctx.translate(-50, -500);
  c.draw(ctx, t);
  ctx.restore();
}

function render() {
  const theme = THEMES[state.settings.pack];
  document.documentElement.style.setProperty('--frame', theme.top);
  document.documentElement.style.setProperty('--accent', theme.accent);
  $('packs').replaceChildren(...index.packs.map((pack) => {
    const b = document.createElement('button');
    b.textContent = pack.name;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(pack.id === state.settings.pack));
    b.onclick = async () => {
      usePack(state, pack.id);
      await chrome.storage.local.set({ schema: 2, ...state });
      render();
      $('packs').querySelector('[aria-checked=true]').focus();
      play();
    };
    return b;
  }));
  const c = clip();
  draw(c, c.still);
}

async function play() {
  if (stop) stop();
  const audio = new AudioContext();
  let live = true;
  stop = () => { live = false; audio.close(); stop = null; };
  const decode = async (sound) => sound && audio.decodeAudioData(await (await fetch(sound.data || 'sounds/' + sound.file)).arrayBuffer());
  const [move, final] = await Promise.all([decode(resolve(state, index, 'checkmate')), decode(scene())]);
  if (!live) return;
  const c = clip();
  const out = audio.createGain();
  out.gain.value = state.settings.volume;
  out.connect(audio.destination);
  // Start right before the mating move: the countdown is for the videos.
  const from = c.cues.find((cue) => cue.sound === 'finisher').at - 1;
  const begin = audio.currentTime + 0.1;
  for (const [buffer, name] of [[final, 'finisher'], [move, 'move']]) {
    if (!buffer) continue;
    const node = audio.createBufferSource();
    node.buffer = buffer;
    node.connect(out);
    node.start(begin + c.cues.find((cue) => cue.sound === name).at - from);
  }
  const step = () => {
    if (!live) return;
    const t = Math.max(0, audio.currentTime - begin) + from;
    draw(c, Math.min(t, c.duration));
    if (t < c.duration + 1.5) requestAnimationFrame(step); // lets the sound ring out
    else stop();
  };
  step();
}
$('play').onclick = play;

(async () => {
  index = await (await fetch('sounds/index.json')).json();
  state = load(await chrome.storage.local.get(KEYS), index);
  images = Object.fromEntries(await Promise.all(Object.entries(ChessSoundsPieces).map(async ([id, svg]) => {
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    return [id, img];
  })));
  await Promise.all(["400 40px 'CRS Slab'", "700 40px 'CRS Text'"].map((f) => document.fonts.load(f)));
  render();
})();
