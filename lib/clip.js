// "Make a clip": the button under the board and the window that records the video.
// The clip is played on a canvas and recorded by the browser. Nothing is uploaded.
(function (root) {
  const { WIDTH, HEIGHT, TYPES, create } = root.ChessSoundsClipVideo;
  const { THEMES } = root.ChessSoundsConfig;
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
    #window { display: flex; background: #fbf6e6; color: #1c211d; max-width: 94vw; }
    canvas { display: block; height: min(84vh, 780px); aspect-ratio: 9 / 16; background: var(--frame); }
    #side { width: 290px; display: flex; flex-direction: column; }
    #side > * { margin: 0 18px; }
    h2 { font: 400 25px/1.1 'CRS Slab', Georgia, serif; padding: 20px 0 14px; }
    label { border: solid #b9cbd6; border-width: 1px 0; padding: 10px 0 6px; margin-bottom: 18px !important; }
    textarea { display: block; width: 100%; height: 56px; resize: none; border: 0; padding: 4px 0; background: none; color: inherit; font-weight: 700; font-size: 18px; }
    p { padding: 16px 0; }
    #save { margin-top: 14px; }
    progress { appearance: none; height: 12px; border: 0; background: #b9cbd6; }
    progress::-webkit-progress-bar { background: #b9cbd6; }
    progress::-webkit-progress-value { background: var(--dark); }
    #close { margin-top: auto; padding: 16px 0; background: none; text-align: left; text-decoration: underline; text-underline-offset: 3px; }`;
  const HTML = `
    <button id="offer" class="main" hidden>Make a clip</button>
    <div id="back" hidden><div id="window" role="dialog" aria-modal="true" aria-label="Make a clip">
      <canvas width="${WIDTH}" height="${HEIGHT}"></canvas>
      <div id="side">
        <h2>Make a clip</h2>
        <label>Text at the top <textarea id="hook" maxlength="60"></textarea></label>
        <button id="record" class="main">Create video</button>
        <progress id="bar" max="1" value="0" hidden></progress>
        <a id="save" class="main" hidden>Download</a>
        <p id="note" role="status"></p>
        <button id="close">Close</button>
      </div>
    </div></div>`;

  let ui = null;     // elements by id, created on first use
  let job = null;    // the move on offer
  let images = null;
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
    ui.hook.oninput = () => { forget(); still(); };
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

  async function loadImages() {
    if (images) return;
    const entries = await Promise.all(Object.entries(root.ChessSoundsPieces).map(async ([id, svg]) => {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await img.decode();
      return [id, img];
    }));
    images = Object.fromEntries(entries);
  }

  const video = () => create({ ...job, hook: ui.hook.value.replace(/\s+/g, ' ').trim() }, images);
  function still() {
    const v = video();
    if (v) v.draw(ui.canvas.getContext('2d'), v.still);
    return v;
  }
  function forget() {
    if (url) URL.revokeObjectURL(url);
    url = '';
    ui.save.hidden = true;
    ui.save.removeAttribute('href');
    ui.record.textContent = 'Create video';
    ui.note.textContent = '';
  }

  async function open() {
    job.onOpen();
    await loadImages();
    ui.back.hidden = false;
    ui.offer.hidden = true;
    ui.hook.value = TYPES[job.type].hook;
    forget();
    const ok = Boolean(still());
    ui.record.hidden = !ok;
    if (!ok) ui.note.textContent = 'This game does not start from the normal position, so no clip can be made from it.';
    (ok ? ui.record : ui.close).focus();
  }
  function close() {
    if (running) running('');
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

  async function record() {
    const format = FORMATS.find(([type]) => MediaRecorder.isTypeSupported(type));
    if (!format) { ui.note.textContent = 'This browser cannot record video.'; return; }
    forget();
    ui.record.hidden = true;
    ui.hook.disabled = true;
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
      const sounds = { move: await decode(audio, job.sounds.move), finisher: await decode(audio, job.sounds.finisher) };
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
        else if (sounds[cue.sound]) {
          const node = audio.createBufferSource();
          node.buffer = sounds[cue.sound];
          node.connect(mix);
          node.start(start + cue.at);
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
        ui.save.download = `chess-${job.type}.${format[1]}`;
        ui.save.hidden = false;
      }
    } catch (e) {
      problem = 'The video could not be made: ' + e.message;
    }
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange', onHide);
    running = null;
    audio.close();
    ui.bar.hidden = true;
    ui.hook.disabled = false;
    ui.record.hidden = false;
    ui.record.textContent = 'Create again';
    ui.note.textContent = problem === null ? 'Ready. The file stays on your computer.' : problem;
    if (problem === null) ui.save.focus();
  }

  root.ChessSoundsClip = { offer, hide };
})(self);
