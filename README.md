# Chess Review Sounds

Chromium extension (Chrome, Brave, Edge) that plays your own sounds for each move type
(Brilliant, Great, Tricky, Mistake, Blunder, ...) while you review games on chess.com.
It only runs on analysis/review pages, never during live games.

## Features
- Works right after install: every move type already has a sound
- Six built-in packs, switched with one click: Classic, Arcade, Medieval, Horror, Orchestra, Real life (122 sounds, plus 4 for the finishers)
- Checkmate finishers: the mated king is shot by a revolver, vaporized by a laser ship, split by a battle axe
  or dragged into the void. It follows the pack, or pick one after clicking Checkmate in the popup
- **Make a clip**: a button under the board turns a Brilliant, Great, Tricky or mating move into a
  video with the last moves, a countdown and the reveal, or puts the two or three best moments of the game in one reel.
  Sacrifices and moves that win material count as good moments too; they are found from the moves that were played.
  A Mistake or Blunder becomes a "Can you spot the mistake?" clip with the moves that punished it, and only when the
  other player did punish it. A preview runs in the window before the video is made.
  The moment most worth watching is picked first; the others stay in the list.
  Eleven looks with their own boards and pieces, three pieces of background music that take turns, an optional closing card,
  and a description to paste under the post. In a game that ended in mate it finds the point from which the mate (in 2 to 4) could not be stopped.
  Tall (9:16), square (1:1) or wide (16:9), with the sounds and the checkmate scene mixed in. It is recorded in the browser and downloaded, never uploaded
- **Notes**: a button under the board opens short notes on a finished game: moves you rushed, long thinks that went wrong,
  time trouble and one thing to work on. Worked out in the page from the times chess.com prints next to the moves and from its
  classifications, without an engine. The notes on time need a game with a clock and chess.com's "Show Time Spent On Move" setting;
  other reviewed games get the blunders and missed chances to look at again
- Works without a Game Review too: check, capture, castling and promotion sounds are read from the notation
- Combo counter for three or more good moves in a row by the same player; each one sounds a semitone higher
- Hold an arrow key to run through a game: sounds wait until you stop
- The opponent's moves can use a different pack than yours
- Board effects: confetti for Brilliant, purple smoke for Tricky (!?), a shaking board for Blunder,
  a big finish for Checkmate. They can be switched off and respect "reduce motion" in the system settings
- The popup is a chessboard: click a square to hear that move and change its sound below it: a sound from any pack, your own file (stored locally, nothing is uploaded), or silent
- Game-end sounds that play on the last move of a review: checkmate, draw, and resignation/timeout
- Per-sound start offset and length (trim the drop of a song)
- Volume, on/off, default max length, reset-all button
- Detects moves from the move list and from the badge drawn on the board, so all eleven review types are covered
- Export / import your setup as JSON
- Language-independent detection (reads chess.com's classification CSS variable, not the UI text)

## Install (developer mode)
1. Open `chrome://extensions` (or `brave://extensions`) and enable Developer mode
2. Load unpacked, select this folder
3. Open a game review on chess.com and step through the moves. Click the extension icon to change the pack

## Built-in sounds
The Orchestra and Real life packs are made by `tools/recorded_packs.py` from recordings under CC0 and CC BY licences.
`sounds/credits.html` lists every one and is linked in the popup.
The files of the other packs are synthesized from scratch by `tools/generate_sounds.py` (Classic)
and `tools/generate_packs.py` (Arcade, Medieval, Horror; `tools/move_sounds.py` adds check, capture, castling and promotion)
(oscillators, noise and envelopes only), so they are original and free of third-party copyright.
The fonts in `fonts/` (Alfa Slab One, Zilla Slab) are under the SIL Open Font License; chess.js and the pieces used in clips are listed in `vendor/README.md`.
Regenerate them with the first two scripts (needs numpy, scipy and ffmpeg).

## Where to find more sounds
Pick sounds you are allowed to use. Licenses differ per site and per file, so check the page of each sound.

| Source | Notes |
|---|---|
| [Freesound](https://freesound.org) | Filter by license **Creative Commons 0** for sounds you can freely reuse and share. Needs a free account. |
| [Kenney](https://kenney.nl/assets?q=audio) and [OpenGameArt](https://opengameart.org) | Game sound packs, many CC0. |
| [Pixabay Sound Effects](https://pixabay.com/sound-effects/) | Free to use, no attribution required. Read the license before redistributing files inside a pack. |
| [Mixkit](https://mixkit.co/free-sound-effects/) | Fine for personal use. The license does not allow redistributing the files on their own or inside a tool, so do not bundle them. |
| [MyInstants](https://www.myinstants.com) | Large meme-sound library. Rights are unclear, so keep these for personal use on your own machine. |

### Making your own clips
- **Trim a file you have:** open it in [Audacity](https://www.audacityteam.org), or use ffmpeg:
  `ffmpeg -i video.mp4 -vn -ss 00:00:12 -t 3 clip.mp3` (start at 12 s, keep 3 s).
- **Record what plays on your PC** (personal use): in Audacity set the audio host to *Windows WASAPI*,
  choose your speakers' loopback device as input, press Record while the video plays, then trim and export.
- Keep personal clips out of the repo. The `my-sounds/` folder is already in `.gitignore`.
- Copyrighted clips are fine for your own use, but do not publish them in a pack or in the Chrome Web Store package.

## Tip
If chess.com's own move sounds overlap with yours, turn them off in chess.com's sound settings or mute the tab (right-click the tab, Mute site).

## Game-end sounds
On the last move of a game the extension can play one of three sounds instead of the move sound:
- **Checkmate**: the last move ends with `#`.
- **Draw**: the result reads 1/2-1/2. Stalemate, agreement and repetition look the same on the page, so they share one slot.
- **Resign / timeout**: a decisive result without mate. Resignation, timeout and abandonment look the same on the page, so they share one slot.

If a game-end slot is set to Silent, the normal move sound plays on the last move.

## Troubleshooting
Switch on **Debug logging** in the popup, open the browser console (F12) and filter by `ChessSounds`.
Each move you step onto prints the detected type, for example `Move 0-27 -> blunder (from style)`.

## Privacy
Everything stays on your device. See [PRIVACY.md](PRIVACY.md).

## Disclaimer
Independent project, not affiliated with or endorsed by Chess.com.

## Roadmap
- [x] Built-in sounds and selector
- [x] Icons, license, privacy policy, store listing draft
- [x] Checkmate / draw / resign-or-timeout sounds
- [ ] Tell stalemate, resignation and timeout apart (the review page does not expose the reason)
- [x] Chrome Web Store release


## Development

```bash
npm install
npm test           # unit tests for the detection logic (jsdom, fixtures built from real chess.com DOM)
npm run package    # clean zip for the Chrome Web Store in dist/
```

Structure: `lib/detect.js` holds the pure detection logic, `lib/config.js` the settings and sound choice (both shared with the tests), `lib/effects.js` draws the board effects, `lib/finishers.js` the checkmate scenes, `lib/clip-video.js` and `lib/clip.js` the clips, `lib/looks.js` their boards and pieces, `lib/coach.js` what the notes say and `lib/coach-box.js` their window, `content.js` handles playback, `background.js` opens `welcome.html` after installing, `popup.*` is the settings UI, `tools/` has the sound and icon generators and the packaging script. CI runs the tests and the packaging on every push.
