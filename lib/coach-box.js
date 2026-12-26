// The notes after a game: a small button under the board and the scoresheet it opens.
// What the notes say is decided in lib/coach.js.
(function (root) {
  const { read, timeControl, analyse } = root.ChessSoundsCoach;
  const { THEMES } = root.ChessSoundsConfig;
  const WAIT = 500; // ms between two looks at the page
  // Same look as the popup and the clip window.
  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; font: 500 16px/1.35 'CRS Text', Georgia, serif; }
    [hidden] { display: none !important; }
    button { cursor: pointer; border: 0; color: #1c211d; }
    :focus-visible { outline: 3px solid #1c211d; outline-offset: -3px; }
    #offer { position: fixed; width: 76px; padding: 6px 0; z-index: 2147482000; background: #fbf6e6; font-weight: 700; box-shadow: 0 3px 0 rgb(0 0 0 / .55); }
    #sheet { position: fixed; z-index: 2147482001; max-height: 70vh; overflow-y: auto; background: #fbf6e6; color: #1c211d; border-top: 8px solid var(--dark); box-shadow: 0 4px 18px rgb(0 0 0 / .5); }
    #head { display: flex; justify-content: space-between; align-items: center; padding: 12px 16px 10px; }
    h2 { margin: 0; font: 400 21px/1.1 'CRS Slab', Georgia, serif; }
    #close { background: none; padding: 4px 0; font-weight: 700; text-decoration: underline; text-underline-offset: 3px; }
    .note { display: block; width: 100%; padding: 10px 16px; text-align: left; background: none; border-top: 1px solid #b9cbd6; }
    .note:hover { background: var(--light); }
    .note b { display: block; font-weight: 700; }
    #focus, #empty { margin: 0; padding: 12px 16px 14px; border-top: 1px solid #b9cbd6; }
    #focus { background: var(--accent); font-weight: 700; }`;
  const HTML = `
    <button id="offer" aria-expanded="false" hidden></button>
    <section id="sheet" aria-label="Notes on this game" hidden>
      <div id="head"><h2>Your game</h2><button id="close">Close</button></div>
      <div id="notes"></div>
      <p id="empty"></p>
      <p id="focus"></p>
    </section>`;

  let ui = null;
  let options = null;
  let timer = null;
  let game = '';     // the game the clocks below belong to
  let clocks = [];   // what the clocks showed, newest last
  let last = '';     // the previous look at the clocks
  let control = null;
  let shown = '';

  function build() {
    const host = document.createElement('div');
    host.id = 'chess-sounds-notes';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style>${HTML}`;
    document.documentElement.append(host);
    ui = Object.fromEntries([...shadow.querySelectorAll('[id]')].map((el) => [el.id, el]));
    ui.host = host;
    ui.offer.onclick = () => toggle(ui.sheet.hidden);
    ui.close.onclick = () => { toggle(false); ui.offer.focus(); };
    addEventListener('resize', place);
    addEventListener('scroll', place, true);
  }

  function toggle(open) {
    ui.sheet.hidden = !open;
    ui.offer.setAttribute('aria-expanded', String(open));
    place();
  }

  // The button sits next to "Make a clip". The sheet opens beside the board, never on top of it.
  function place() {
    const board = document.querySelector('wc-chess-board, chess-board');
    if (!ui || ui.offer.hidden || !board) return;
    const r = board.getBoundingClientRect();
    ui.offer.style.left = r.left + r.width / 2 + 70 + 'px';
    ui.offer.style.top = Math.min(innerHeight - 42, r.bottom + 6) + 'px';
    const beside = innerWidth - r.right - 24 >= 240;
    const width = beside ? Math.min(310, innerWidth - r.right - 24) : Math.min(310, innerWidth - 16);
    ui.sheet.style.width = width + 'px';
    ui.sheet.style.left = (beside ? r.right + 16 : innerWidth - width - 8) + 'px';
    ui.sheet.style.top = beside ? '' : r.bottom + 46 + 'px';
    ui.sheet.style.bottom = beside ? Math.max(70, innerHeight - r.bottom + 60) + 'px' : '';
  }

  function hide() {
    if (!ui) return;
    ui.offer.hidden = true;
    ui.sheet.hidden = true;
    shown = '';
  }

  function go(ply) {
    const node = document.querySelectorAll('.main-line-ply')[ply];
    const move = node && node.querySelector('.node-highlight-content');
    if (move) move.click();
  }

  function render({ notes, focus }, { reviewed, times }) {
    const empty = !reviewed ? 'Run a Game Review first. The notes need its marks to find the moves you rushed.'
      : !times ? (notes.length ? '' : 'You had no blunders or missed chances here. ') + 'This page shows no move times, so the notes cannot say where you rushed.'
        : notes.length ? '' : control ? 'No rushed mistakes and no time trouble in this game.' : 'Click any move in the list, so the notes can read the clocks.';
    const key = JSON.stringify([notes, focus, empty, options.pack]);
    if (key === shown) return;
    if (!ui) build();
    const theme = THEMES[options.pack];
    for (const name of ['light', 'dark', 'accent']) ui.host.style.setProperty('--' + name, theme[name]);
    ui.offer.textContent = notes.length ? `Notes (${notes.length})` : 'Notes';
    ui.notes.replaceChildren(...notes.map((note) => {
      const b = document.createElement('button');
      b.className = 'note';
      const title = document.createElement('b');
      title.textContent = note.title;
      b.append(title, note.text);
      b.onclick = () => go(note.ply);
      return b;
    }));
    ui.empty.textContent = empty;
    ui.empty.hidden = !empty;
    ui.focus.textContent = focus;
    ui.focus.hidden = !focus;
    ui.offer.hidden = false;
    shown = key;
  }

  function look() {
    timer = null;
    const found = options.on && /\/analysis|\/review/.test(location.pathname) ? read(document, options.known) : null;
    if (!found) { hide(); return; }
    const id = found.moves.join(' ') + (found.times || []).join();
    if (id !== game) { game = id; clocks = []; last = ''; control = null; hide(); }
    if (!control && found.clocks && found.times) {
      // The clocks change a moment after the move does, so they count once they stay the same.
      const now = JSON.stringify(found.clocks);
      if (now === last && !clocks.some((c) => c.ply === found.clocks.ply)) clocks = [...clocks.slice(-3), found.clocks];
      if (now !== last) { last = now; timer = setTimeout(look, WAIT); }
      control = timeControl(found.times, clocks);
    }
    render(analyse({ ...found, control }), found);
    place();
  }

  // Called on every change of the page.
  function update(next) {
    options = next;
    if (!timer) timer = setTimeout(look, WAIT);
  }

  root.ChessSoundsCoachBox = { update, hide };
})(self);
