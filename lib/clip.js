// "Make a clip": the button under the board and the window that records the video.
// The clip is played on a canvas and recorded by the browser. Nothing is uploaded.
(function (root) {
  const { LAYOUTS, TYPES, REEL_HOOKS, create, createReel, appeal, mateIn } = root.ChessSoundsClipVideo;
  const { THEMES, TYPES: TYPE_NAMES } = root.ChessSoundsConfig;
  const { THEMES: LOOKS, pieces, backdrop } = root.ReelThemes;
  // Piece sets whose licence asks for the author's name wherever they are shown.
  const CREDITS = { totoy: 'Kosal Sen, CC BY 4.0', 'kiwen-suwi': 'neverRare, CC BY 4.0', papercut: 'Nikolay Anzarov, CC BY 4.0' };
  // turn: the second in the file that belongs on the key move, or with `chord` on the blow of the mate scene.
  const MUSIC = {
    king: { name: 'Mountain King', file: 'music-mountain-king.mp3', level: 0.45, turn: 7.31, chord: true },
    elise: { name: 'Für Elise', file: 'music-fur-elise.mp3', level: 0.34, turn: 6.26 },
    toccata: { name: 'Toccata', file: 'music-toccata.mp3', level: 0.31, turn: 7.31, chord: true },
  };
  const FORMATS = [
    ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'mp4'], ['video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'mp4'],
    ['video/webm;codecs=vp9,opus', 'webm'], ['video/webm;codecs=vp8,opus', 'webm'],
  ];
  // Same look as the popup: the colours of the pack's board and a paper scoresheet.
  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font: 500 16px/1.35 'CRS Text', Georgia, serif; }
    [hidden] { display: none !important; }
    button, a { cursor: pointer; border: 0; color: #1c211d; font-weight: 700; }
    .main { display: block; background: var(--accent); padding: 11px 18px; text-align: center; text-decoration: none; box-shadow: 0 4px 0 #1c211d; }
    .main:active { transform: translateY(4px); box-shadow: none; }
    :focus-visible { outline: 3px solid #1c211d; outline-offset: 2px; }
    #offer { position: fixed; margin-left: -62px; width: 124px; padding: 6px 0; z-index: 2147482000; box-shadow: 0 3px 0 rgb(0 0 0 / .55); }
    #back { position: fixed; inset: 0; z-index: 2147483100; background: rgb(0 0 0 / .78); display: grid; place-items: center; }
    #window { display: flex; background: var(--frame); color: #1c211d; max-width: 94vw; }
    #screen { align-self: center; }
    canvas { display: block; height: min(80vh, 740px); max-width: calc(94vw - 290px); object-fit: contain; background: var(--frame); }
    #caption { display: flex; justify-content: space-between; gap: 14px; padding: 9px 14px; background: var(--dark); color: #fff; font-weight: 700; }
    #now { font-weight: 700; }
    #pause { color: inherit; white-space: nowrap; }
    #side { background: #fbf6e6; overflow-y: auto; max-height: 94vh; width: 290px; flex: none; display: flex; flex-direction: column; }
    #side > * { margin: 0 18px; }
    h2 { font: 400 25px/1.1 'CRS Slab', Georgia, serif; padding: 20px 0 14px; }
    label { border-top: 1px solid #b9cbd6; padding: 9px 0 5px; }
    label.pick { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    #card { width: 18px; height: 18px; accent-color: var(--dark); cursor: pointer; }
    select { max-width: 190px; border: 0; background: none; color: inherit; font-weight: 700; text-align: right; text-align-last: right; cursor: pointer; padding: 3px 0; }
    option { text-align: left; }
    .link { background: none; text-align: left; text-decoration: underline; text-underline-offset: 3px; }
    #describe { padding: 14px 0 0; }
    #other { padding: 4px 0 12px; margin-bottom: 18px !important; border-bottom: 1px solid #b9cbd6; }
    textarea { display: block; width: 100%; height: 56px; resize: none; border: 0; padding: 4px 0; background: none; color: inherit; font-weight: 700; font-size: 18px; }
    p { padding: 16px 0; }
    #save { margin-top: 14px; }
    progress { appearance: none; height: 12px; border: 0; background: #b9cbd6; }
    progress::-webkit-progress-bar { background: #b9cbd6; }
    progress::-webkit-progress-value { background: var(--dark); }
    #close { margin-top: auto; padding: 16px 0; }`;
  const HTML = `
    <button id="offer" class="main" hidden>Make a clip</button>
    <div id="back" hidden><div id="window" role="dialog" aria-modal="true" aria-label="Make a clip">
      <div id="screen">
        <canvas></canvas>
        <div id="caption"><span id="now"></span><button id="pause" class="link"></button></div>
      </div>
      <div id="side">
        <h2>Make a clip</h2>
        <label class="pick" id="whatRow">Show <select id="what"></select></label>
        <label class="pick">Shape <select id="shape"><option value="tall">tall, 9:16</option><option value="square">square, 1:1</option><option value="wide">wide, 16:9</option></select></label>
        <label class="pick">Board <select id="look"><option value="pack">my sound pack</option></select></label>
        <label class="pick">Music <select id="music"><option value="mix">a new one each time</option><option value="">none</option></select></label>
        <label class="pick">Closing card <input type="checkbox" id="card"></label>
        <label>Text at the top <textarea id="hook" maxlength="60"></textarea></label>
        <button id="other" class="link">Suggest another text</button>
        <button id="record" class="main">Create video</button>
        <progress id="bar" max="1" value="0" hidden></progress>
        <a id="save" class="main" hidden>Save video</a>
        <button id="describe" class="link" hidden>Copy a description for the post</button>
        <p id="note" role="status"></p>
        <button id="close" class="link">Close</button>
      </div>
    </div></div>`;

  let ui = null;     // elements by id, created on first use
  let job = null;    // the move on offer
  const drawn = new Map(); // pieces and backgrounds by look, made on first use
  let look = null;   // the ones on screen
  let running = null; // cancels the recording that is under way
  let url = '';

  function build() {
    const host = document.createElement('div');
    host.id = 'chess-sounds-clip';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style>${HTML}`;
    document.documentElement.append(host);
    ui = Object.fromEntries([...shadow.querySelectorAll('[id]')].map((el) => [el.id, el]));
    ui.host = host;
    ui.canvas = shadow.querySelector('canvas');
    ui.offer.onclick = open;
    ui.close.onclick = close;
    ui.record.onclick = record;
    const add = (select, value, name) => select.append(new Option(name, value));
    for (const [id, { name }] of Object.entries(LOOKS)) add(ui.look, id, name);
    for (const [id, { name }] of Object.entries(MUSIC)) add(ui.music, id, name);
    ui.hook.oninput = () => { forget(); play(); };
    ui.pause.onclick = () => play(!moving);
    ui.shape.onchange = ui.look.onchange = ui.music.onchange = ui.card.onchange = async () => {
      forget();
      remember();
      await paint();
      play();
    };
    ui.save.onclick = save;
    ui.describe.onclick = () => navigator.clipboard.writeText(description())
      .then(() => { ui.note.textContent = 'Copied. Paste it when you post the video.'; }, () => { ui.note.textContent = description(); });
    ui.what.onchange = () => { ui.hook.value = hooks()[0]; forget(); play(); };
    ui.other.onclick = () => {
      const list = hooks();
      ui.hook.value = list[(list.indexOf(ui.hook.value) + 1) % list.length];
      forget();
      play();
    };
    // Typing here must not reach chess.com's own keyboard shortcuts.
    for (const type of ['keydown', 'keyup', 'keypress']) {
      ui.back.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'keydown' && e.key === 'Escape') close(); });
    }
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
  }

  function place() {
    if (!job || ui.offer.hidden) return;
    const r = job.board.getBoundingClientRect();
    ui.offer.style.left = r.left + r.width / 2 + 'px';
    ui.offer.style.top = Math.min(innerHeight - 42, r.bottom + 6) + 'px';
  }

  function offer(next) {
    if (!ui) build();
    if (!ui.back.hidden) return;
    job = next;
    const theme = THEMES[job.pack];
    for (const [name, value] of [['frame', theme.top], ['dark', theme.dark], ['accent', theme.accent]]) ui.host.style.setProperty('--' + name, value);
    ui.offer.hidden = false;
    place();
  }
  function hide() {
    if (ui && ui.back.hidden) ui.offer.hidden = true;
  }

  // The choices are kept for the next clip.
  function remember() {
    chrome.storage.local.set({ clip: { shape: ui.shape.value, look: ui.look.value, music: ui.music.value, card: ui.card.checked } });
  }
  async function recall() {
    const { clip = {} } = await chrome.storage.local.get('clip');
    const { shape = 'tall', look: board = 'pack', music = 'mix', card = true } = clip;
    ui.shape.value = LAYOUTS[shape] ? shape : 'tall';
    ui.look.value = LOOKS[board] ? board : 'pack';
    ui.music.value = MUSIC[music] || music === 'mix' ? music : '';
    ui.card.checked = card;
  }

  // Every clip gets the next piece of music in the list.
  async function nextTrack() {
    const ids = Object.keys(MUSIC);
    const { clipTrack } = await chrome.storage.local.get('clipTrack');
    const id = ids[(ids.indexOf(clipTrack) + 1) % ids.length];
    await chrome.storage.local.set({ clipTrack: id });
    return id;
  }

  // Pieces and background of the chosen look. The piece sets are read only when a look needs them,
  // so chess.com pages do not carry them around.
  async function paint() {
    const id = ui.look.value;
    const shape = ui.shape.value;
    const theme = LOOKS[id] || { ...THEMES[job.pack], texture() {} };
    const kept = async (key, make) => {
      if (!drawn.has(key)) drawn.set(key, await make());
      return drawn.get(key);
    };
    if (!root.ReelSets) root.ReelSets = await (await fetch(chrome.runtime.getURL('vendor/sets.json'))).json();
    const images = await kept(id, () => pieces(theme));
    const { width, height, board } = LAYOUTS[shape];
    const back = await kept([id, id === 'pack' ? job.pack : '', shape].join(), () => backdrop(theme, width, height, board));
    if (ui.look.value === id && ui.shape.value === shape) look = { theme, images, back };
  }

  const reel = () => ui.what.value === 'reel';
  // Mistakes are chosen as "lesson-<ply>".
  const lesson = () => job.lessons.find((m) => ui.what.value === 'lesson-' + m.ply);
  function chosen() {
    if (lesson()) return lesson();
    if (inSeveral()) return { type: 'checkmate', ply: job.moves.length - 1 };
    return ui.what.value === 'move' ? job : job.moments[ui.what.value];
  }
  const inSeveral = () => ui.what.value === 'mate';
  function hooks() {
    if (reel()) return REEL_HOOKS;
    if (lesson()) {
      const mine = lesson().ply % 2 === (job.flipped ? 1 : 0);
      const [first, ...others] = TYPES[lesson().type].hooks;
      return mine && job.lost ? [first, 'Why did I lose the game here?', ...others] : [first, ...others];
    }
    if (!inSeveral()) return TYPES[chosen().type].hooks;
    const n = job.mate;
    const side = job.moves.length % 2 ? 'White' : 'Black';
    return [`Mate in ${n}. Do you see it?`, `${side} mates in ${n}. Find the first move.`, 'There is no way out from here. Why?'];
  }
  const TAGS = { brilliant: '#brilliantmove', great: '#chesspuzzle', tricky: '#chesstrap', sacrifice: '#sacrifice', gain: '#chesstactics', mistake: '#learnchess', blunder: '#learnchess', checkmate: '#checkmate' };
  const NAMES = { sacrifice: 'Sacrifice', gain: 'Wins material' };
  const momentName = ({ ply, type }) => `${(ply >> 1) + 1}${ply % 2 ? '...' : '.'} ${job.moves[ply]} (${NAMES[type] || TYPE_NAMES[type].label})`;
  function description() {
    const { ply, type } = inSeveral() ? { ply: job.moves.length - 2 * job.mate + 1, type: 'checkmate' } : reel() ? { type: '' } : chosen();
    const lines = [ui.hook.value.replace(/\s+/g, ' ').trim()];
    if (lesson()) lines.push('Which move was wrong, and how is it punished? Write it before the countdown ends.');
    else if (type) lines.push(`${ply % 2 ? 'Black' : 'White'} to move. Write your answer before the countdown ends.`);
    if (ui.card.checked) lines.push('Made with Chess Review Sounds, free on the Chrome Web Store.');
    lines.push(['#chess', '#chesstok', type ? TAGS[type] : '#chessgame', inSeveral() ? '#matein' + job.mate : '', '#chesscom'].filter(Boolean).join(' '));
    return lines.filter(Boolean).join('\n');
  }
  // What the clip can be about: the moment most worth watching first, then the move on the board and the rest.
  let best = '';
  function subjects() {
    const side = job.flipped ? 1 : 0;
    job.mate = mateIn(job.moves);
    const list = job.moments.map((m, i) => ({ value: String(i), name: momentName(m), ply: m.ply, score: appeal(m) }));
    if (job.type && !job.moments.some((m) => m.ply === job.ply)) list.push({ value: 'move', name: momentName(job), ply: job.ply, score: appeal(job) });
    const lessons = job.lessons.map((m) => ({ value: 'lesson-' + m.ply, name: momentName(m), ply: m.ply, score: appeal(m, m.ply % 2 === side) }));
    list.push(...lessons.filter((m, i) => i < 2 || m.ply === job.ply));
    if (job.mate > 1) list.push({ value: 'mate', name: `mate in ${job.mate}`, score: appeal({ mate: job.mate }) });
    list.sort((x, y) => y.score - x.score);
    const [top, ...rest] = list;
    best = top.value;
    rest.sort((x, y) => (y.ply === job.ply) - (x.ply === job.ply));
    if (job.moments.length > 1) rest.push({ value: 'reel', name: 'the best moments in one video' });
    const group = (label, items) => {
      const el = document.createElement('optgroup');
      el.label = label;
      el.append(...items.map(({ value, name }) => new Option(name, value)));
      return el;
    };
    ui.what.replaceChildren(group('Best of this game', [top]), ...(rest.length ? [group('More from this game', rest)] : []));
    ui.what.value = best;
    ui.whatRow.hidden = !rest.length;
  }
  function video() {
    const { theme, images, back } = look;
    const clip = { ...job, theme, back, credit: CREDITS[theme.set], card: ui.card.checked, hook: ui.hook.value.replace(/\s+/g, ' ').trim(), shape: ui.shape.value };
    if (reel()) return createReel(clip, images);
    const { ply, type } = chosen();
    const after = lesson() ? lesson().lesson : 0;
    return create({ ...clip, type, lesson: after, moves: job.moves.slice(0, ply + 1 + after), finisher: type === 'checkmate' ? job.finisher : null, mate: inSeveral() ? job.mate : 0 }, images);
  }
  // What the preview or the recording shows at second t: the move, and in a reel which one of them.
  function caption(v, t) {
    return (ui.what.value === best ? 'Best pick: ' : '') + momentAt(v, t);
  }
  function momentAt(v, t) {
    if (inSeveral()) return `mate in ${job.mate}, from move ${((job.moves.length - 2 * job.mate + 1) >> 1) + 1}`;
    if (!v.parts) return momentName(chosen()) + (lesson() ? ', then the answer' : '');
    const i = v.parts.findLastIndex((p) => t >= p.at);
    return `${i + 1} of ${v.parts.length}: ${momentName(v.parts[i])}`;
  }
  // The preview runs in a loop, without sound, until the video is recorded or the window closes.
  let loop = 0;
  let moving = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function play(on = moving) {
    cancelAnimationFrame(loop);
    moving = on;
    const v = still();
    if (!v) return null;
    ui.pause.textContent = on ? 'Pause preview' : 'Play preview';
    if (!on) return v;
    const ctx = ui.canvas.getContext('2d');
    let start = 0;
    let last = -1;
    const step = (now) => {
      start = start || now;
      const t = ((now - start) / 1000) % v.duration;
      if (Math.abs(t - last) > 0.03) { // 30 pictures a second are enough
        last = t;
        v.draw(ctx, t);
        ui.now.textContent = caption(v, t);
      }
      loop = requestAnimationFrame(step);
    };
    loop = requestAnimationFrame(step);
    return v;
  }
  function still() {
    const v = video();
    const { width, height } = LAYOUTS[ui.shape.value];
    if (ui.canvas.width !== width || ui.canvas.height !== height) { ui.canvas.width = width; ui.canvas.height = height; }
    ui.caption.hidden = !v;
    if (v) {
      v.draw(ui.canvas.getContext('2d'), v.still);
      ui.now.textContent = caption(v, v.still);
    }
    return v;
  }
  function forget() {
    if (url) URL.revokeObjectURL(url);
    url = '';
    ui.save.hidden = true;
    ui.describe.hidden = true;
    ui.save.removeAttribute('href');
    ui.record.textContent = 'Create video';
    ui.note.textContent = '';
  }

  async function open() {
    job.onOpen();
    subjects();
    await recall();
    await paint();
    ui.back.hidden = false;
    ui.offer.hidden = true;
    ui.hook.value = hooks()[0];
    forget();
    const ok = Boolean(play());
    ui.record.hidden = !ok;
    if (!ok) ui.note.textContent = 'This game does not start from the normal position, so no clip can be made from it.';
    (ok ? ui.record : ui.close).focus();
  }
  function close() {
    if (running) running('');
    cancelAnimationFrame(loop);
    forget();
    ui.back.hidden = true;
    ui.offer.hidden = false;
    place();
  }

  async function decode(audio, sound) {
    if (!sound) return null;
    const data = atob((await job.load(sound)).split(',')[1]);
    return audio.decodeAudioData(Uint8Array.from(data, (c) => c.charCodeAt(0)).buffer);
  }
  // Part of the file name, so clips in one folder do not replace each other.
  function stamp() {
    const d = new Date();
    return [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()].map((n) => String(n).padStart(2, '0')).join('');
  }
  // The knock of a piece and the tick of the countdown are made on the spot.
  function blip(audio, out, at, freq, length, level) {
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.frequency.setValueAtTime(freq, at);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, at + length);
    gain.gain.setValueAtTime(level, at);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    osc.connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + length);
  }

  // The music sits under the sounds and fades at the end of its part.
  function music(audio, out, buffer, { level, turn, chord }, at, { length, land, hit }) {
    const node = audio.createBufferSource();
    const gain = audio.createGain();
    node.buffer = buffer;
    gain.gain.setValueAtTime(level, at);
    gain.gain.setValueAtTime(level, at + length - 0.4);
    gain.gain.linearRampToValueAtTime(0.001, at + length);
    node.connect(gain).connect(out);
    const target = chord ? hit : land;
    // A long clip slows the music down a little; what is still missing is silence before it.
    node.playbackRate.value = Math.min(1, Math.max(0.8, turn / target));
    const lead = target * node.playbackRate.value - turn;
    node.start(at + Math.max(0, lead / node.playbackRate.value), Math.max(0, -lead));
    node.stop(at + length);
  }

  // Chrome's own "Save as" window opens in the folder used last time. Browsers without it download.
  async function save(event) {
    if (!root.showSaveFilePicker) return;
    event.preventDefault();
    const name = ui.save.download;
    const type = name.endsWith('mp4') ? 'mp4' : 'webm';
    try {
      const file = await root.showSaveFilePicker({ id: 'chess-clips', suggestedName: name, types: [{ accept: { ['video/' + type]: ['.' + type] } }] });
      const out = await file.createWritable();
      await out.write(await (await fetch(url)).blob());
      await out.close();
      ui.note.textContent = `Saved as ${file.name}. The next clip opens in the same folder.`;
    } catch (e) {
      if (e.name !== 'AbortError') ui.note.textContent = 'The video could not be saved: ' + e.message;
    }
  }

  const lock = (on) => { for (const id of ['hook', 'what', 'shape', 'look', 'music', 'card', 'other']) ui[id].disabled = on; };

  async function record() {
    const format = FORMATS.find(([type]) => MediaRecorder.isTypeSupported(type));
    if (!format) { ui.note.textContent = 'This browser cannot record video.'; return; }
    forget();
    cancelAnimationFrame(loop);
    ui.pause.hidden = true;
    ui.record.hidden = true;
    lock(true);
    ui.bar.hidden = false;
    ui.bar.value = 0;
    ui.note.textContent = 'Recording. Keep this tab in front.';
    const clip = video();
    const audio = new AudioContext();
    const ctx = ui.canvas.getContext('2d');
    let recorder = null;
    let frame = 0;
    let problem = null; // null: finished, '' : cancelled, text: went wrong
    const onHide = () => { if (document.hidden) running('The tab was in the background, so the video stopped. Try again.'); };
    try {
      const sounds = { finisher: clip.cues.some((c) => c.sound === 'finisher') ? await decode(audio, job.finisherSound) : null };
      const track = MUSIC[ui.music.value === 'mix' ? await nextTrack() : ui.music.value];
      if (track) sounds.music = await decode(audio, { file: track.file });
      const trims = {};
      for (const type of new Set(clip.cues.map((c) => c.type).filter(Boolean))) {
        const sound = job.sound(type);
        sounds[type] = await decode(audio, sound);
        trims[type] = sound ? sound.trim : {};
      }
      await audio.resume();
      const mix = audio.createGain();
      mix.gain.value = 0.9;
      const tape = audio.createMediaStreamDestination();
      const speakers = audio.createGain();
      speakers.gain.value = job.volume; // the preview follows the volume slider, the file does not
      mix.connect(tape);
      mix.connect(speakers).connect(audio.destination);

      const stream = new MediaStream([...ui.canvas.captureStream(30).getVideoTracks(), ...tape.stream.getAudioTracks()]);
      recorder = new MediaRecorder(stream, { mimeType: format[0], videoBitsPerSecond: 8e6, audioBitsPerSecond: 128e3 });
      const chunks = [];
      recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      const stopped = new Promise((done) => { recorder.onstop = done; });
      const start = audio.currentTime + 0.15;
      for (const cue of clip.cues) {
        if (cue.sound === 'step') blip(audio, mix, start + cue.at, 190, 0.09, 0.7);
        else if (cue.sound === 'tick') blip(audio, mix, start + cue.at, 1100, 0.05, 0.25);
        else if (cue.sound === 'music') { if (sounds.music) music(audio, mix, sounds.music, track, start + cue.at, cue); }
        else if (sounds[cue.type || cue.sound]) {
          const { start: from, length } = trims[cue.type] || {};
          const node = audio.createBufferSource();
          node.buffer = sounds[cue.type || cue.sound];
          node.connect(mix);
          node.start(start + cue.at, Number(from) || 0, Number(length) > 0 ? Number(length) : undefined);
        }
      }
      clip.draw(ctx, 0);
      recorder.start();
      document.addEventListener('visibilitychange', onHide);
      await new Promise((done) => {
        running = (why) => { problem = why; done(); };
        const step = () => {
          const t = audio.currentTime - start; // the sound's clock, so picture and sound stay together
          clip.draw(ctx, Math.max(0, t));
          ui.now.textContent = caption(clip, Math.max(0, t));
          ui.bar.value = Math.max(0, t / clip.duration);
          if (t >= clip.duration) done();
          else frame = requestAnimationFrame(step);
        };
        step();
      });
      cancelAnimationFrame(frame);
      recorder.stop();
      await stopped;
      if (problem === null) {
        url = URL.createObjectURL(new Blob(chunks, { type: format[0].split(';')[0] }));
        ui.save.href = url;
        ui.save.download = `chess-${reel() ? 'highlights' : chosen().type}-${stamp()}.${format[1]}`;
        ui.save.hidden = false;
        ui.describe.hidden = false;
      }
    } catch (e) {
      problem = 'The video could not be made: ' + e.message;
    }
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', onHide);
    running = null;
    audio.close();
    ui.bar.hidden = true;
    lock(false);
    ui.record.hidden = false;
    ui.record.textContent = 'Create again';
    ui.note.textContent = problem === null ? 'Ready. The file stays on your computer.' : problem;
    ui.pause.hidden = false;
    if (!ui.back.hidden) play();
    if (problem === null) ui.save.focus();
  }

  root.ChessSoundsClip = { offer, hide };
})(self);
