// Chess Review Sounds - content script
// Plays a sound (and a short effect on the board) when the selected move in analysis/review has a
// given classification, or a game-end sound on the last move. Detection lives in lib/detect.js,
// settings and sound choice in lib/config.js, the visuals in lib/effects.js.
(() => {
  const { detect, makeKey, notation, plainType, isReviewed, listedType } = ChessSoundsDetect;
  const { TYPES, DEFAULTS, KEYS, STRONG, load, resolve, finisher, combo } = ChessSoundsConfig;

  let index = null;  // built-in packs, from sounds/index.json
  let state = null;  // null until the settings are loaded
  // Logging is off by default; the popup has a "Debug logging" switch for troubleshooting.
  const log = (...a) => { if ((state ? state.settings : DEFAULTS).debug) console.log('[ChessSounds]', ...a); };
  const cache = new Map(); // built-in file -> data URL
  let lastKey = '';
  let timer = null;
  let current = null;
  let turn = 0;
  const seen = new Map(); // move -> type, for combos
  let game = '';

  // Only run on analysis / game review pages, never on live games.
  const isReviewPage = () => /\/analysis|\/review/.test(location.pathname);

  async function loadSettings() {
    if (!index) index = await (await fetch(chrome.runtime.getURL('sounds/index.json'))).json();
    state = load(await chrome.storage.local.get(KEYS), index);
  }

  // The lettering of the effects and the clips. Loaded once, on the first review page.
  let fonts = null;
  const FONTS = [['CRS Slab', 'alfa-slab-one', '400'], ['CRS Text', 'zilla-slab-500', '500'], ['CRS Text', 'zilla-slab-700', '700']];
  function loadFonts() {
    fonts = Promise.all(FONTS.map(async ([family, file, weight]) => {
      const data = await (await fetch(chrome.runtime.getURL(`fonts/${file}.woff2`))).arrayBuffer();
      document.fonts.add(await new FontFace(family, data, { weight }).load());
    })).catch((e) => log('Fonts could not be loaded:', e.message)); // the system font is used instead
  }

  async function source(sound) {
    if (sound.data) return sound.data;
    if (!cache.has(sound.file)) {
      const blob = await (await fetch(chrome.runtime.getURL('sounds/' + sound.file))).blob();
      cache.set(sound.file, await new Promise((done, fail) => {
        const reader = new FileReader();
        reader.onload = () => done(reader.result);
        reader.onerror = () => fail(reader.error);
        reader.readAsDataURL(blob);
      }));
    }
    return cache.get(sound.file);
  }

  // Reads the sounds in use ahead of time, so the first of each kind is not late.
  function preload() {
    if (!state.settings.enabled) return;
    for (const type of Object.keys(TYPES)) {
      const sound = resolve(state, index, type);
      if (sound) source(sound).catch((e) => log('Could not load', type + ':', e.message));
    }
  }

  // `scene` is the checkmate finisher on screen: its own sound starts at once, the pack's follows.
  // `streak`: good moves in a row. From the third one on, each sounds a semitone higher.
  async function play(type, opponent, scene, streak = 0) {
    const mine = ++turn;
    if (current) current.pause();
    const sound = resolve(state, index, type, opponent);
    if (scene) {
      try {
        const audio = new Audio(await source(scene));
        if (mine !== turn) return;
        audio.volume = Math.min(1, Math.max(0, state.settings.volume));
        current = audio;
        await audio.play();
      } catch (e) {
        if (mine === turn) log('Could not play the finisher:', e.message);
      }
      await new Promise((done) => setTimeout(done, 1100));
      if (mine !== turn) return;
    }
    if (!sound) { log('Skipped: sound is off for', type); return; }
    const { settings } = state;
    const trim = state.trims[type] || {};
    const start = Number(trim.start) || 0;
    const length = Number(trim.length) > 0 ? Number(trim.length) : Number(settings.maxSeconds) || 0;
    try {
      const audio = new Audio(await source(sound));
      if (streak >= 3) { audio.preservesPitch = false; audio.playbackRate = 2 ** (Math.min(streak - 2, 7) / 12); }
      if (mine !== turn) return; // another move was selected meanwhile
      audio.volume = Math.min(1, Math.max(0, settings.volume));
      current = audio;
      if (start > 0) {
        await new Promise((done, fail) => {
          audio.addEventListener('loadedmetadata', done, { once: true });
          audio.addEventListener('error', () => fail(new Error('cannot read this audio file')), { once: true });
        });
        if (mine !== turn) return;
        if (start < audio.duration) audio.currentTime = start;
      }
      await audio.play();
      if (length > 0) setTimeout(() => audio.pause(), length * 1000);
    } catch (e) {
      if (mine === turn) log('Could not play', type + ':', e.message);
    }
  }

  // Holding an arrow key runs through the game faster than sounds can play. While moves change that
  // fast nothing starts, and the move where it stops is played.
  const HURRY = 220; // ms
  let lastNode = '';
  let lastChange = 0;
  let hurried = false;
  let waiting = null;
  function noteMove(nodeKey) {
    if (nodeKey === lastNode) return;
    lastNode = nodeKey;
    const now = performance.now();
    hurried = now - lastChange < HURRY;
    lastChange = now;
    clearTimeout(waiting);
    if (hurried) { turn++; if (current) current.pause(); }
  }

  function fire(type, found, from) {
    clearTimeout(waiting);
    if (hurried) waiting = setTimeout(() => start(type, found, from), HURRY);
    else start(type, found, from);
  }

  function start(type, found, from) {
    log('Move', found.nodeKey, '->', type, '(' + from + ')');
    if (!state.settings.enabled) { log('Skipped: extension is switched off in the popup'); return; }
    // The player at the bottom of the board is "you".
    const node = found.sel.closest('[data-node]');
    const board = document.querySelector('wc-chess-board, chess-board');
    const blackMoved = Boolean(node && node.classList.contains('black-move'));
    const opponent = blackMoved !== Boolean(board && board.classList.contains('flipped'));
    let scene = null;
    const streak = combo(seen, found.nodeKey);
    if (state.settings.effects) {
      const final = finisher(state, index);
      const shown = ChessSoundsEffects.run(found.end === 'checkmate' ? 'checkmate' : type, found.sel,
        { combo: streak, finisher: final && final.id });
      if (shown === 'finisher') scene = final;
    }
    play(type, opponent, scene, STRONG.includes(type) ? streak : 0);
  }

  // Shows the "Make a clip" button on good moves, and on every move of a game that has a good moment
  // or a mistake to learn from.
  let moments = { key: '', list: [], lessons: [] };
  function offerClip(found) {
    const type = found.end === 'checkmate' ? 'checkmate' : found.type;
    const plies = [...document.querySelectorAll('.main-line-ply')];
    const ply = plies.indexOf(found.sel.closest('[data-node]'));
    if (!state.settings.clips || ply < 0) { ChessSoundsClip.hide(); return; }
    const moves = plies.map((el) => notation(el.querySelector('.node-highlight-content')));
    const mated = /#/.test(moves[moves.length - 1]);
    const types = plies.map((el, i) => (i === plies.length - 1 && mated ? 'checkmate' : listedType(el) || seen.get(el.getAttribute('data-node'))));
    const result = document.querySelector('.game-result');
    const score = result ? result.textContent.trim() : '';
    const winner = mated ? (moves.length + 1) % 2 : score === '1-0' ? 0 : score === '0-1' ? 1 : null;
    const board = document.querySelector('wc-chess-board, chess-board');
    const flipped = board.classList.contains('flipped');
    const player = flipped ? 1 : 0;
    const key = [moves, types, winner, player].join();
    if (key !== moments.key) {
      const { pickMoments, pickLessons } = ChessSoundsClipVideo;
      moments = { key, list: pickMoments(types, 3, moves, winner), lessons: pickLessons(types, moves, player, Infinity) };
    }
    const own = ChessSoundsClipVideo.GOOD.includes(type);
    if (!own && !moments.list.length && !moments.lessons.length) { ChessSoundsClip.hide(); return; }
    const scene = finisher(state, index);
    ChessSoundsClip.offer({
      type: own ? type : null, ply, moves, moments: moments.list,
      lessons: moments.lessons, lost: winner === 1 - player, flipped, pack: state.settings.pack, volume: state.settings.volume,
      finisher: scene && scene.id, finisherSound: scene,
      sound: (t) => {
        const kind = { sacrifice: 'great', gain: 'best' }[t] || t; // moments that have no sound of their own
        const sound = resolve(state, index, kind);
        const { start, length } = state.trims[kind] || {};
        return sound && { ...sound, trim: { start, length: Number(length) || state.settings.maxSeconds } };
      },
      load: source, board,
      onOpen: () => { turn++; clearTimeout(waiting); if (current) current.pause(); },
    });
  }

  function tick() {
    if (!state) return;
    if (!isReviewPage()) { // chess.com can change pages without loading a new one
      ChessSoundsClip.hide();
      ChessSoundsCoachBox.hide();
      lastKey = '';
      return;
    }
    if (!fonts) { loadFonts(); preload(); }
    if (game !== location.pathname) { game = location.pathname; seen.clear(); }
    ChessSoundsCoachBox.update({ on: state.settings.enabled && state.settings.notes, pack: state.settings.pack, known: (key) => seen.get(key) });
    const found = detect(document);
    if (!found) return;
    // On the last move of the game a game-end sound (unless switched off) replaces the move sound.
    const endSound = found.end && resolve(state, index, found.end);
    const key = makeKey(found, Boolean(endSound));
    if (key === lastKey) return;
    noteMove(found.nodeKey);
    if (found.type) seen.set(found.nodeKey, found.type);
    lastKey = key;
    offerClip(found);
    if (found.unknown) log('Unknown classification name (tell the developer):', found.unknown);
    if (endSound) {
      fire(found.end, found, 'game end');
    } else if (found.type && found.source === 'board') {
      // The board badge can lag a moment behind the selection, so only play it once it
      // has stayed the same for a short while (avoids playing the previous move's badge).
      setTimeout(() => {
        const again = detect(document);
        if (!again || again.nodeKey !== found.nodeKey || again.type !== found.type) {
          log('Ignored a badge that changed right away:', found.nodeKey, found.type);
          return;
        }
        fire(found.type, found, 'from board badge');
      }, 150);
    } else if (found.type) {
      fire(found.type, found, 'from ' + found.source);
    } else {
      const style = found.sel ? (found.sel.getAttribute('style') || '(none)') : '';
      log('Move', found.nodeKey, '-> no classification found', found.source || '', 'style=' + style);
      const plain = plainType(notation(found.sel));
      if (!plain || !state.settings.plain || seen.size || isReviewed(document)) return;
      // A classification can show up a moment later, so wait before settling for the plain sound.
      setTimeout(() => {
        const again = detect(document);
        if (again && again.nodeKey === found.nodeKey && !again.type && !again.unknown && !isReviewed(document)) fire(plain, found, 'from the notation');
      }, 250);
    }
  }

  // Throttle instead of debounce: the first mutation schedules a check, further
  // mutations do not postpone it, so constant page animations cannot starve it.
  const observer = new MutationObserver(() => {
    if (timer) return;
    timer = setTimeout(() => { timer = null; tick(); }, 80);
  });
  loadSettings().then(() => {
    chrome.storage.onChanged.addListener(loadSettings);
    observer.observe(document.body, {
      childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'style'],
    });
    log('loaded on', location.pathname);
    tick();
  });
})();
